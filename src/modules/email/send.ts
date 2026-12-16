import "server-only";
import { db } from "@/lib/db";
import type { Email } from "./templates";

/**
 * Envío de correos con Resend (resend.com, API REST, sin librería).
 * Variables: RESEND_API_KEY y EMAIL_FROM ("Servicios Especializados <ventas@tu-dominio.mx>").
 * Sin ellas no se manda nada (la tienda sigue funcionando igual).
 *
 * Cada correo se registra en EmailLog con (tipo, referencia) único: el mismo aviso nunca sale dos veces.
 * Si el envío falla se borra el registro para que el siguiente barrido (cron) lo reintente.
 */

export const emailConfigured = () => !!process.env.RESEND_API_KEY?.trim() && !!process.env.EMAIL_FROM?.trim();

async function deliver(to: string, e: Email) {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY!.trim()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.EMAIL_FROM!.trim(), to: [to], subject: e.subject, html: e.html, text: e.text }),
    cache: "no-store",
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Resend ${res.status}: ${body.slice(0, 300)}`);
  }
}

/** Manda un correo una sola vez por (kind, refId). Devuelve true si se envió ahora. */
export async function sendOnce(kind: string, refId: string, to: string | null | undefined, build: () => Email | Promise<Email>): Promise<boolean> {
  if (!emailConfigured() || !to) return false;
  try {
    await db.emailLog.create({ data: { kind, refId, to } });
  } catch {
    return false; // ya se había mandado (índice único)
  }
  try {
    await deliver(to, await build());
    return true;
  } catch (e) {
    console.error("[email]", kind, refId, (e as Error).message);
    await db.emailLog.deleteMany({ where: { kind, refId } }).catch(() => null);
    return false;
  }
}
