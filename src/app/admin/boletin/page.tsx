import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { ActionForm, Submit } from "@/components/forms";
import { inputCls } from "@/components/input-class";
import { emailConfigured } from "@/modules/email/send";
import { resendCampaignAction, sendCampaignAction } from "@/modules/newsletter/actions";
import { Card, PageTitle } from "../ui";

export const metadata = { title: "Boletín" };
// El envío se hace por partes de hasta ~50 s (límite de Resend y de la función)
export const maxDuration = 60;

export default async function BoletinPage() {
  await requireAdmin();
  const [active, total, campaigns, recent, draft] = await Promise.all([
    db.subscriber.count({ where: { unsubscribedAt: null } }),
    db.subscriber.count(),
    db.campaign.findMany({ where: { sentAt: { not: null } }, orderBy: { createdAt: "desc" }, take: 20 }),
    db.subscriber.findMany({ where: { unsubscribedAt: null }, orderBy: { createdAt: "desc" }, take: 10, select: { email: true, createdAt: true } }),
    db.campaign.findFirst({ where: { sentAt: null }, orderBy: { createdAt: "desc" } }),
  ]);

  const fields = (
    <>
      <label className="block text-sm font-medium">Asunto
        <input name="subject" required maxLength={150} defaultValue={draft?.subject ?? ""} placeholder="Ofertas de fin de año en refacciones" className={inputCls} />
      </label>
      <label className="block text-sm font-medium">Mensaje (separa párrafos con una línea en blanco)
        <textarea name="body" required rows={8} maxLength={5000} defaultValue={draft?.body ?? ""} className={inputCls} />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium">Texto del botón (opcional)
          <input name="ctaLabel" maxLength={40} defaultValue={draft?.ctaLabel ?? ""} placeholder="Ver ofertas" className={inputCls} />
        </label>
        <label className="block text-sm font-medium">Enlace del botón (opcional)
          <input name="ctaUrl" type="url" defaultValue={draft?.ctaUrl ?? ""} placeholder="https://…/productos" className={inputCls} />
        </label>
      </div>
    </>
  );

  return (
    <>
      <PageTitle title="Boletín" />
      <p className="-mt-4 mb-6 max-w-3xl text-sm text-muted">
        Los clientes se suscriben desde el pie de página de la tienda. Cada correo lleva un enlace para darse de baja.
        {!emailConfigured() && <strong className="text-alert"> Falta configurar los correos (RESEND_API_KEY y EMAIL_FROM) para poder enviar.</strong>}
      </p>

      <div className="mb-6 grid gap-4 sm:grid-cols-2">
        <Card title="Suscriptores activos"><p className="text-3xl font-bold tabular-nums">{active}</p><p className="text-sm text-muted">{total - active} se dieron de baja</p></Card>
        <Card title="Últimos suscritos">
          <ul className="text-sm">{recent.map((s) => <li key={s.email} className="flex justify-between gap-2"><span className="truncate">{s.email}</span><span className="text-muted">{s.createdAt.toLocaleDateString("es-MX", { dateStyle: "short" })}</span></li>)}</ul>
          {recent.length === 0 && <p className="text-sm text-muted">Todavía nadie.</p>}
        </Card>
      </div>

      <Card title="Mandar un boletín" className="mb-6">
        <ActionForm action={sendCampaignAction}>
          {fields}
          <fieldset className="space-y-1 text-sm">
            <legend className="font-medium">¿A quién?</legend>
            <label className="flex items-center gap-2"><input type="radio" name="mode" value="test" defaultChecked className="accent-brand-500" /> Sólo una prueba a mi correo</label>
            <label className="flex items-center gap-2"><input type="radio" name="mode" value="all" className="accent-brand-500" /> A todos los suscriptores ({active})</label>
          </fieldset>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="confirm" className="accent-brand-500" /> Confirmo el envío a todos (sólo si elegiste “a todos”)</label>
          <Submit>Enviar</Submit>
        </ActionForm>
      </Card>

      <Card title="Historial">
        {campaigns.length === 0 && <p className="text-sm text-muted">Aún no has mandado boletines.</p>}
        <ul className="divide-y divide-line">
          {campaigns.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
              <span className="font-medium">{c.subject}</span>
              <span className="flex items-center gap-3 text-muted">
                {c.recipients} enviados · {(c.sentAt ?? c.createdAt).toLocaleDateString("es-MX", { dateStyle: "medium" })}
                {c.recipients < active && (
                  <ActionForm action={resendCampaignAction} className="inline">
                    <input type="hidden" name="id" value={c.id} />
                    <Submit className="!px-2 !py-1 text-xs">Mandar a quien falta</Submit>
                  </ActionForm>
                )}
              </span>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
