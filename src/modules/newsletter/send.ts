import "server-only";
import { db } from "@/lib/db";
import { getCompany } from "@/lib/settings";
import { siteUrl } from "@/lib/site";
import { emailConfigured, sendOnce } from "@/modules/email/send";
import { campaignEmail } from "@/modules/email/templates";

interface CampaignContent { subject: string; body: string; ctaLabel: string | null; ctaUrl: string | null }

const build = async (c: CampaignContent, token: string) =>
  campaignEmail({
    store: (await getCompany()).name,
    subject: c.subject,
    body: c.body,
    cta: c.ctaLabel && c.ctaUrl ? { label: c.ctaLabel, url: c.ctaUrl } : null,
    unsubscribeUrl: `${siteUrl()}/boletin/baja?t=${encodeURIComponent(token)}`,
  });

export async function sendCampaignTest(c: CampaignContent, to: string) {
  if (!emailConfigured()) return false;
  return sendOnce("campaign-test", `${Date.now()}`, to, () => build(c, "prueba"));
}

/**
 * Manda la campaña a los suscriptores activos. Cada envío queda en EmailLog (campaign:<id>, suscriptor):
 * si se corta (límite de tiempo, error de Resend), al reintentar sólo se manda a quien falta.
 * Se manda de a poco para respetar el límite de Resend (≈2 por segundo) y el tiempo máximo de la función.
 */
export async function sendCampaign(campaignId: string, budgetMs = 50_000): Promise<{ sent: number; failed: number; error?: string }> {
  if (!emailConfigured()) return { sent: 0, failed: 0, error: "Configura los correos (RESEND_API_KEY y EMAIL_FROM) para mandar el boletín." };
  const c = await db.campaign.findUnique({ where: { id: campaignId } });
  if (!c) return { sent: 0, failed: 0, error: "Campaña no encontrada." };
  const kind = `campaign:${c.id}`;
  const done = new Set((await db.emailLog.findMany({ where: { kind }, select: { refId: true } })).map((l) => l.refId));
  const subs = (await db.subscriber.findMany({ where: { unsubscribedAt: null }, orderBy: { createdAt: "asc" } })).filter((s) => !done.has(s.id));
  const start = Date.now();
  let sent = 0;
  let failed = 0;
  for (const s of subs) {
    if (Date.now() - start > budgetMs) break;
    const ok = await sendOnce(kind, s.id, s.email, () => build(c, s.token));
    if (ok) sent++;
    else failed++;
    await new Promise((r) => setTimeout(r, 550));
  }
  const total = await db.emailLog.count({ where: { kind } });
  await db.campaign.update({ where: { id: c.id }, data: { recipients: total, sentAt: c.sentAt ?? new Date() } });
  const pending = subs.length - sent - failed;
  return { sent, failed: failed + pending };
}
