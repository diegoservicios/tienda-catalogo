import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { decrypt, encrypt } from "@/lib/crypto";

/**
 * Cliente de la API oficial de Mercado Libre (solo lectura de publicaciones).
 * Docs: developers.mercadolibre.com.mx/es_ar/autenticacion-y-autorizacion
 * - Authorization Code (server side) + PKCE S256
 * - access_token dura 6 h; refresh_token es de un solo uso y se reemplaza en cada renovación
 * - Tokens cifrados (AES-256-GCM) en IntegrationAccount; nunca llegan al navegador
 */

const API = "https://api.mercadolibre.com";
const AUTH = "https://auth.mercadolibre.com.mx/authorization";
const PROVIDER = "mercadolibre";

export function meliConfig() {
  const clientId = process.env.MELI_CLIENT_ID;
  const clientSecret = process.env.MELI_CLIENT_SECRET;
  const redirectUri = process.env.MELI_REDIRECT_URI;
  if (!clientId || !clientSecret || !redirectUri) return null;
  return { clientId, clientSecret, redirectUri };
}

const b64url = (b: Buffer) => b.toString("base64url");

/** state + code_verifier para el inicio del flujo; se guardan en una cookie httpOnly */
export function newAuthRequest() {
  const cfg = meliConfig();
  if (!cfg) throw new Error("Faltan MELI_CLIENT_ID, MELI_CLIENT_SECRET o MELI_REDIRECT_URI");
  const state = b64url(randomBytes(24));
  const verifier = b64url(randomBytes(48));
  const challenge = b64url(createHash("sha256").update(verifier).digest());
  const url = new URL(AUTH);
  url.search = new URLSearchParams({
    response_type: "code",
    client_id: cfg.clientId,
    redirect_uri: cfg.redirectUri,
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
  }).toString();
  return { url: url.toString(), state, verifier };
}

interface TokenResponse {
  access_token: string;
  /** Solo llega si la app de ML tiene el permiso offline_access */
  refresh_token?: string;
  expires_in: number;
  user_id: number;
  error?: string;
  message?: string;
  error_description?: string;
}

async function tokenRequest(body: Record<string, string>): Promise<TokenResponse> {
  const res = await fetch(`${API}/oauth/token`, {
    method: "POST",
    headers: { accept: "application/json", "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(body),
    cache: "no-store",
  });
  const json = (await res.json()) as TokenResponse;
  if (!res.ok || !json.access_token) {
    throw new Error(`Mercado Libre rechazó la autorización: ${json.error_description ?? json.message ?? json.error ?? res.status}`);
  }
  return json;
}

async function saveTokens(t: TokenResponse) {
  const data = {
    accessTokenEnc: encrypt(t.access_token),
    refreshTokenEnc: t.refresh_token ? encrypt(t.refresh_token) : null,
    expiresAt: new Date(Date.now() + (t.expires_in - 300) * 1000),
    status: "CONNECTED",
  };
  // Una sola cuenta de ML por tienda: se reemplaza cualquier conexión anterior
  await db.integrationAccount.deleteMany({ where: { provider: PROVIDER, externalAccountId: { not: String(t.user_id) } } });
  await db.integrationAccount.upsert({
    where: { provider_externalAccountId: { provider: PROVIDER, externalAccountId: String(t.user_id) } },
    update: data,
    create: { provider: PROVIDER, externalAccountId: String(t.user_id), ...data },
  });
}

export async function exchangeCode(code: string, verifier: string) {
  const cfg = meliConfig();
  if (!cfg) throw new Error("Faltan credenciales de Mercado Libre");
  const t = await tokenRequest({
    grant_type: "authorization_code",
    client_id: cfg.clientId,
    client_secret: cfg.clientSecret,
    code,
    redirect_uri: cfg.redirectUri,
    code_verifier: verifier,
  });
  await saveTokens(t);
  return t.user_id;
}

export async function getAccount() {
  return db.integrationAccount.findFirst({ where: { provider: PROVIDER } });
}

export async function disconnect() {
  await db.integrationAccount.deleteMany({ where: { provider: PROVIDER } });
}

let refreshing: Promise<string> | null = null;

/** Token vigente; renueva si está por vencer (evitando renovar dos veces a la vez) */
export async function accessToken(): Promise<string> {
  const acc = await getAccount();
  if (!acc?.accessTokenEnc) throw new Error("Mercado Libre no está conectado");
  if (acc.expiresAt && acc.expiresAt > new Date()) return decrypt(acc.accessTokenEnc);
  if (!acc.refreshTokenEnc) {
    // Sin offline_access ML no entrega refresh_token: el acceso dura 6 h y hay que volver a conectar
    await db.integrationAccount.update({ where: { id: acc.id }, data: { status: "EXPIRED" } });
    throw new Error(
      "La autorización de Mercado Libre venció (dura 6 horas). Vuelve a conectar. Para que se renueve sola, activa el permiso offline_access en tu aplicación de Mercado Libre.",
    );
  }
  refreshing ??= (async () => {
    const cfg = meliConfig();
    if (!cfg) throw new Error("Faltan credenciales de Mercado Libre");
    try {
      const t = await tokenRequest({
        grant_type: "refresh_token",
        client_id: cfg.clientId,
        client_secret: cfg.clientSecret,
        refresh_token: decrypt(acc.refreshTokenEnc!),
      });
      await saveTokens(t);
      return t.access_token;
    } catch (e) {
      await db.integrationAccount.update({ where: { id: acc.id }, data: { status: "EXPIRED" } });
      throw e;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

/**
 * Consulta de hasta 20 publicaciones a la vez con /items/bulk (reemplazo oficial de /items?ids=,
 * retirado el 25/10/2026). En bulk el campo `code` se llama `status_code`, `id` viene en la raíz
 * y los campos a elegir llevan el prefijo `body.`. Devuelve solo las publicaciones que respondieron 200.
 */
export async function meliItemsBulk<T extends { id: string }>(ids: string[], opts: { attributes?: string[]; includeAllAttributes?: boolean } = {}): Promise<T[]> {
  const out: T[] = [];
  for (let i = 0; i < ids.length; i += 20) {
    const q = new URLSearchParams({ ids: ids.slice(i, i + 20).join(",") });
    if (opts.attributes?.length) q.set("attributes", opts.attributes.map((a) => `body.${a}`).join(","));
    if (opts.includeAllAttributes) q.set("include_attributes", "all");
    const res = await meliGet<{ id?: string; status_code?: number; code?: number; body?: T }[]>(`/items/bulk?${q.toString().replace(/%2C/g, ",")}`);
    for (const r of res) {
      if ((r.status_code ?? r.code) === 200 && r.body?.id) out.push(r.body);
    }
  }
  return out;
}

/** GET autenticado con reintento simple ante 429 */
export async function meliGet<T>(path: string, attempt = 0): Promise<T> {
  const res = await fetch(`${API}${path}`, { headers: { Authorization: `Bearer ${await accessToken()}` }, cache: "no-store" });
  if (res.status === 429 && attempt < 3) {
    await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
    return meliGet<T>(path, attempt + 1);
  }
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Mercado Libre ${res.status} en ${path.split("?")[0]}: ${body.slice(0, 200)}`);
  }
  return (await res.json()) as T;
}
