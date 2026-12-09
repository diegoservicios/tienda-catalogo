import "server-only";
import { cookies } from "next/headers";
import { timingSafeEqual } from "node:crypto";
import { audit } from "@/lib/auth";
import { exchangeCode, newAuthRequest } from "./client";

const COOKIE = "meli_oauth";

/** Inicia el flujo: guarda state + code_verifier en cookie httpOnly (10 min) y devuelve la URL de ML */
export async function startAuth() {
  const req = newAuthRequest();
  (await cookies()).set(COOKIE, `${req.state}.${req.verifier}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 600,
  });
  return req.url;
}

/** Valida state contra la cookie y canjea el code. Usado por el callback y por "pegar dirección". */
export async function finishAuth(code: string | null, state: string | null, userId: string) {
  const jar = await cookies();
  const saved = jar.get(COOKIE)?.value;
  jar.delete(COOKIE);
  if (!code || !state) throw new Error("La dirección no trae el código de autorización (code/state).");
  if (!saved) throw new Error("La solicitud venció (10 min). Presiona “Conectar” de nuevo.");
  const [savedState, verifier] = saved.split(".");
  const a = Buffer.from(savedState);
  const b = Buffer.from(state);
  if (a.length !== b.length || !timingSafeEqual(a, b)) throw new Error("El código no corresponde a esta solicitud. Presiona “Conectar” de nuevo.");
  const mlUser = await exchangeCode(code, verifier);
  await audit(userId, "integration.connect", "IntegrationAccount", `mercadolibre:${mlUser}`);
  return mlUser;
}
