"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { audit, overRateLimit, requireAdmin } from "@/lib/auth";
import type { FormState } from "@/components/forms";
import { EMAIL_RE, normalizeEmail } from "@/modules/sales/rules";
import { sendCampaign, sendCampaignTest } from "./send";

/** Suscripción al boletín desde el pie de página */
export async function subscribeAction(_: FormState, fd: FormData): Promise<FormState> {
  if (fd.get("website")) return { ok: "¡Listo! Te avisaremos de ofertas y novedades." }; // campo trampa para bots
  if (await overRateLimit("newsletter", 10, 60)) return { error: "Demasiados intentos desde tu conexión. Inténtalo en una hora." };
  const email = normalizeEmail(String(fd.get("email") ?? ""));
  if (!EMAIL_RE.test(email) || email.length > 254) return { error: "Escribe un correo válido." };
  if (fd.get("consent") !== "on") return { error: "Acepta recibir correos para suscribirte." };
  const found = await db.subscriber.findUnique({ where: { email } });
  if (found) {
    if (found.unsubscribedAt) await db.subscriber.update({ where: { id: found.id }, data: { unsubscribedAt: null } });
  } else {
    await db.subscriber.create({ data: { email, token: randomBytes(24).toString("base64url"), source: "footer" } });
  }
  return { ok: "¡Listo! Te avisaremos de ofertas y novedades." };
}

/** Baja del boletín con el enlace del correo (sin iniciar sesión) */
export async function unsubscribeAction(_: FormState, fd: FormData): Promise<FormState> {
  const token = String(fd.get("token") ?? "");
  const s = token ? await db.subscriber.findUnique({ where: { token } }) : null;
  if (!s) return { error: "El enlace no es válido o ya expiró." };
  if (!s.unsubscribedAt) await db.subscriber.update({ where: { id: s.id }, data: { unsubscribedAt: new Date() } });
  return { ok: "Listo, ya no te mandaremos promociones." };
}

function readCampaign(fd: FormData) {
  const subject = String(fd.get("subject") ?? "").trim().slice(0, 150);
  const body = String(fd.get("body") ?? "").trim().slice(0, 5000);
  const ctaLabel = String(fd.get("ctaLabel") ?? "").trim().slice(0, 40) || null;
  const ctaUrl = String(fd.get("ctaUrl") ?? "").trim() || null;
  if (subject.length < 3) return { error: "Escribe el asunto." } as const;
  if (body.length < 10) return { error: "Escribe el mensaje." } as const;
  if (ctaUrl && !/^https:\/\//.test(ctaUrl)) return { error: "El enlace del botón debe empezar con https://" } as const;
  if (!!ctaLabel !== !!ctaUrl) return { error: "Para el botón escribe el texto y el enlace (o deja los dos vacíos)." } as const;
  return { subject, body, ctaLabel, ctaUrl } as const;
}

export async function sendCampaignAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireAdmin();
  const c = readCampaign(fd);
  if ("error" in c) return { error: c.error };
  // El texto se guarda como borrador: el formulario se limpia tras enviar y la página lo vuelve a llenar
  const draft = await db.campaign.findFirst({ where: { sentAt: null }, orderBy: { createdAt: "desc" } });
  const saved = draft ? await db.campaign.update({ where: { id: draft.id }, data: c }) : await db.campaign.create({ data: { ...c, createdBy: me.id } });
  revalidatePath("/admin/boletin");
  if (fd.get("mode") !== "all") {
    const ok = await sendCampaignTest(c, me.email);
    return ok ? { ok: `Prueba enviada a ${me.email}. Si se ve bien, elige “A todos los suscriptores” y envía.` } : { error: "No se pudo mandar la prueba. Revisa la configuración de correos (Resend)." };
  }
  if (fd.get("confirm") !== "on") return { error: "Marca la casilla para confirmar el envío." };
  const r = await sendCampaign(saved.id);
  await audit(me.id, "newsletter.send", "Campaign", saved.id, undefined, { recipients: r.sent, failed: r.failed });
  revalidatePath("/admin/boletin");
  if (r.error) return { error: r.error };
  return { ok: `Boletín enviado a ${r.sent} suscriptor(es)${r.failed ? ` · ${r.failed} fallaron (puedes reintentar desde el historial)` : ""}.` };
}

export async function resendCampaignAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireAdmin();
  const id = String(fd.get("id") ?? "");
  const r = await sendCampaign(id);
  await audit(me.id, "newsletter.retry", "Campaign", id, undefined, { recipients: r.sent, failed: r.failed });
  revalidatePath("/admin/boletin");
  if (r.error) return { error: r.error };
  return { ok: r.sent ? `Se mandó a ${r.sent} suscriptor(es) más.` : "Ya les había llegado a todos." };
}
