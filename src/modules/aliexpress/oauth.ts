import "server-only";
import { timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { audit } from "@/lib/auth";
import { authorizeUrl, exchangeCode, newState } from "./client";

const COOKIE = "ae_oauth";

export async function startAeAuth() {
  const state = newState();
  (await cookies()).set(COOKIE, state, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", maxAge: 600, path: "/" });
  return authorizeUrl(state);
}

/** Termina la conexión. El código de AliExpress vence a los 3 minutos y es de un solo uso. */
export async function finishAeAuth(code: string | null, state: string | null, userId: string) {
  const jar = await cookies();
  const expected = jar.get(COOKIE)?.value;
  jar.delete(COOKIE);
  if (!code) throw new Error("La dirección no trae el código de autorización (?code=).");
  if (!expected) throw new Error("La solicitud venció. Vuelve a presionar “Conectar con AliExpress”.");
  if (state) {
    const a = Buffer.from(state), b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) throw new Error("La autorización no coincide con esta sesión. Vuelve a intentarlo.");
  }
  const r = await exchangeCode(code);
  await audit(userId, "integration.connect", "IntegrationAccount", "aliexpress", undefined, { account: r.nick ?? r.accountId });
}
