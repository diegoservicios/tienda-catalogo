import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { ActionForm, Submit } from "@/components/forms";
import { inputCls } from "@/components/input-class";
import { requestReturnAction } from "@/modules/returns/actions";
import { canRequestReturn, OPEN_RETURN, RETURN_REASON_ES, RETURN_REASONS, RETURN_WINDOW_DAYS } from "@/modules/returns/rules";

export const metadata: Metadata = { title: "Devolución o garantía", robots: { index: false } };

export default async function DevolucionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireUser(`/pedido/${id}/devolucion`);
  const o = await db.order.findFirst({
    where: { id, userId: me.id },
    include: { items: { include: { returnItems: { include: { ret: { select: { status: true } } } } } }, returns: { select: { status: true } } },
  });
  if (!o) notFound();
  const check = canRequestReturn({ status: o.status, paidAt: o.paidAt, openReturns: o.returns.filter((r) => OPEN_RETURN.includes(r.status)).length });

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <Link href={`/pedido/${o.id}`} className="text-sm text-muted hover:underline">← Pedido {o.number}</Link>
      <h1 className="mt-2 font-display text-4xl font-bold uppercase">Devolución o garantía</h1>
      <p className="mt-2 text-sm text-muted">
        Cuéntanos qué pasó. Revisamos tu solicitud y te respondemos por correo con los siguientes pasos (cómo enviarnos la pieza o el cambio).
        Plazo: {RETURN_WINDOW_DAYS} días desde tu compra. Revisa la <Link href="/politicas/politica-de-devoluciones" className="text-sky-brand underline">política de devoluciones</Link>.
      </p>

      {!check.ok ? (
        <p className="mt-6 rounded-xl bg-alert-50 p-4 text-sm text-alert">{check.error}</p>
      ) : (
        <ActionForm action={requestReturnAction} className="mt-6 space-y-5 rounded-2xl border border-line p-5">
          <input type="hidden" name="orderId" value={o.id} />
          <fieldset>
            <legend className="text-sm font-semibold">¿Qué necesitas?</legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              <label className="flex gap-2 rounded-lg border border-line p-3 text-sm">
                <input type="radio" name="kind" value="RETURN" defaultChecked className="accent-brand-500" />
                <span><strong>Devolución</strong><span className="block text-muted">Regresar la pieza y recibir mi dinero.</span></span>
              </label>
              <label className="flex gap-2 rounded-lg border border-line p-3 text-sm">
                <input type="radio" name="kind" value="WARRANTY" className="accent-brand-500" />
                <span><strong>Garantía</strong><span className="block text-muted">La pieza falló y quiero un cambio.</span></span>
              </label>
            </div>
          </fieldset>

          <fieldset>
            <legend className="text-sm font-semibold">Piezas</legend>
            <ul className="mt-2 divide-y divide-line text-sm">
              {o.items.map((i) => {
                const left = i.quantity - i.returnItems.filter((r) => r.ret.status !== "REJECTED").reduce((n, r) => n + r.quantity, 0);
                return (
                  <li key={i.id} className="flex items-center justify-between gap-3 py-2">
                    <label htmlFor={`qty_${i.id}`} className="min-w-0">{i.titleSnapshot} <span className="text-muted">({i.skuSnapshot})</span></label>
                    <select id={`qty_${i.id}`} name={`qty_${i.id}`} defaultValue={o.items.length === 1 ? String(Math.min(1, left)) : "0"} disabled={left <= 0} className="rounded-lg border border-line px-2 py-1">
                      {Array.from({ length: left + 1 }, (_, n) => <option key={n} value={n}>{n}</option>)}
                    </select>
                  </li>
                );
              })}
            </ul>
          </fieldset>

          <label className="block text-sm font-semibold">Motivo
            <select name="reason" required defaultValue="" className={inputCls}>
              <option value="" disabled>Elige un motivo</option>
              {RETURN_REASONS.map((r) => <option key={r} value={r}>{RETURN_REASON_ES[r]}</option>)}
            </select>
          </label>
          <label className="block text-sm font-semibold">Detalles (opcional)
            <textarea name="details" rows={4} maxLength={1500} placeholder="Modelo de tu aparato, qué pasó, si la pieza se instaló…" className={inputCls} />
          </label>
          <Submit className="w-full">Enviar solicitud</Submit>
        </ActionForm>
      )}
    </div>
  );
}
