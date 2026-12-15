import "server-only";
import { createHmac, randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { decrypt, encrypt } from "@/lib/crypto";

/**
 * Cliente de AliExpress Open Platform (Dropshipping API oficial).
 * Docs: openservice.aliexpress.com → "Signature algorithm", "HTTP request sample".
 * - APIs de negocio: POST https://api-sg.aliexpress.com/sync  (se firma `method` como parámetro)
 * - APIs de sistema: POST https://api-sg.aliexpress.com/rest{path}  (se antepone el path a la cadena firmada)
 * - Firma: HMAC-SHA256(secret) de los parámetros ordenados (clave+valor, sin vacíos) → hex en mayúsculas
 * Las credenciales y tokens solo existen en el servidor; los tokens se guardan cifrados.
 */

const GATEWAY = "https://api-sg.aliexpress.com";
const AUTHORIZE = "https://api-sg.aliexpress.com/oauth/authorize";
const PROVIDER = "aliexpress";

export function aeConfig() {
  // trim: al pegar en Vercel a veces se cuela un salto de línea y AliExpress no reconoce la app
  const appKey = process.env.ALIEXPRESS_APP_KEY?.trim();
  const appSecret = process.env.ALIEXPRESS_APP_SECRET?.trim();
  const redirectUri = process.env.ALIEXPRESS_REDIRECT_URI?.trim();
  if (!appKey || !appSecret || !redirectUri) return null;
  return { appKey, appSecret, redirectUri };
}

/** Firma oficial. `apiPath` solo para APIs de sistema (p. ej. "/auth/token/create"). */
export function signParams(params: Record<string, string>, secret: string, apiPath = "") {
  const base =
    apiPath +
    Object.keys(params)
      .filter((k) => k !== "sign" && params[k] !== undefined && params[k] !== null && params[k] !== "")
      .sort()
      .map((k) => `${k}${params[k]}`)
      .join("");
  return createHmac("sha256", secret).update(base, "utf8").digest("hex").toUpperCase();
}

export class AliExpressError extends Error {
  constructor(message: string, public code?: string) {
    super(message);
  }
}

async function post(url: string, params: Record<string, string>) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded;charset=utf-8" },
    body: new URLSearchParams(params),
    cache: "no-store",
  });
  const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (!json) throw new AliExpressError(`AliExpress respondió ${res.status} sin datos`);
  const err = json.error_response as { code?: string; msg?: string; sub_msg?: string } | undefined;
  if (err) throw new AliExpressError(`AliExpress: ${err.sub_msg ?? err.msg ?? err.code}`, err.code);
  if (json.code && json.code !== "0" && json.code !== 0) {
    throw new AliExpressError(`AliExpress: ${(json.message as string) ?? (json.msg as string) ?? json.code}`, String(json.code));
  }
  return json;
}

// ───────────── OAuth ─────────────

export function authorizeUrl(state: string) {
  const cfg = aeConfig();
  if (!cfg) throw new Error("Faltan ALIEXPRESS_APP_KEY, ALIEXPRESS_APP_SECRET o ALIEXPRESS_REDIRECT_URI");
  const u = new URL(AUTHORIZE);
  u.search = new URLSearchParams({ response_type: "code", force_auth: "true", redirect_uri: cfg.redirectUri, client_id: cfg.appKey, state }).toString();
  return u.toString();
}

export const newState = () => randomBytes(24).toString("base64url");

interface TokenResponse {
  access_token: string;
  refresh_token?: string;
  expires_in?: string | number; // segundos
  refresh_expires_in?: string | number;
  user_id?: string;
  seller_id?: string;
  account?: string;
  user_nick?: string;
}

async function systemCall(path: string, extra: Record<string, string>) {
  const cfg = aeConfig();
  if (!cfg) throw new Error("Faltan credenciales de AliExpress");
  const params: Record<string, string> = { app_key: cfg.appKey, timestamp: String(Date.now()), sign_method: "sha256", ...extra };
  params.sign = signParams(params, cfg.appSecret, path);
  return (await post(`${GATEWAY}/rest${path}`, params)) as unknown as TokenResponse;
}

async function saveTokens(t: TokenResponse) {
  if (!t.access_token) throw new AliExpressError("AliExpress no devolvió token");
  const accountId = String(t.user_id ?? t.seller_id ?? t.account ?? "cuenta");
  const data = {
    accessTokenEnc: encrypt(t.access_token),
    refreshTokenEnc: t.refresh_token ? encrypt(t.refresh_token) : null,
    expiresAt: new Date(Date.now() + (Number(t.expires_in ?? 3600) - 300) * 1000),
    status: "CONNECTED",
  };
  await db.integrationAccount.deleteMany({ where: { provider: PROVIDER, externalAccountId: { not: accountId } } });
  await db.integrationAccount.upsert({
    where: { provider_externalAccountId: { provider: PROVIDER, externalAccountId: accountId } },
    update: data,
    create: { provider: PROVIDER, externalAccountId: accountId, ...data },
  });
  return { accountId, nick: t.user_nick ?? t.account };
}

/** El código de autorización vence a los 3 minutos y es de un solo uso */
export async function exchangeCode(code: string) {
  return saveTokens(await systemCall("/auth/token/create", { code }));
}

export const getAccount = () => db.integrationAccount.findFirst({ where: { provider: PROVIDER } });
export const disconnect = () => db.integrationAccount.deleteMany({ where: { provider: PROVIDER } });

let refreshing: Promise<string> | null = null;

export async function accessToken(): Promise<string> {
  const acc = await getAccount();
  if (!acc?.accessTokenEnc) throw new AliExpressError("AliExpress no está conectado");
  if (acc.expiresAt && acc.expiresAt > new Date()) return decrypt(acc.accessTokenEnc);
  if (!acc.refreshTokenEnc) throw new AliExpressError("La autorización de AliExpress venció. Vuelve a conectar.");
  refreshing ??= (async () => {
    try {
      const t = await systemCall("/auth/token/refresh", { refresh_token: decrypt(acc.refreshTokenEnc!) });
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
 * Llama una API de negocio (aliexpress.ds.*). Los objetos se envían como JSON.
 * Devuelve el contenido de `<method>_response` (o el cuerpo si ya viene simplificado).
 */
export async function aeCall<T = Record<string, unknown>>(method: string, params: Record<string, unknown>): Promise<T> {
  const cfg = aeConfig();
  if (!cfg) throw new AliExpressError("Faltan credenciales de AliExpress");
  const p: Record<string, string> = {
    method,
    app_key: cfg.appKey,
    timestamp: String(Date.now()),
    sign_method: "sha256",
    access_token: await accessToken(),
  };
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null) continue;
    p[k] = typeof v === "object" ? JSON.stringify(v) : String(v);
  }
  p.sign = signParams(p, cfg.appSecret);
  const json = await post(`${GATEWAY}/sync`, p);
  const key = `${method.replace(/\./g, "_")}_response`;
  return ((json[key] as T) ?? (json as T));
}
