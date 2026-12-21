import { db } from "@/lib/db";
import { formatMXN } from "@/lib/format";
import { ActionForm, Submit } from "@/components/forms";
import { inputCls } from "@/components/input-class";
import { couponLabel } from "@/modules/coupons/rules";
import { createCouponAction, deleteCouponAction, toggleCouponAction } from "@/modules/coupons/actions";
import { Card, PageTitle, Pill } from "../ui";
import { requireStaff } from "@/lib/auth";

export const metadata = { title: "Cupones" };

const PAID = ["PAID", "PROCESSING", "PARTIALLY_SHIPPED", "SHIPPED", "DELIVERED", "COMPLETED"] as const;
const fmtDate = (d: Date | null) => (d ? d.toLocaleDateString("es-MX", { dateStyle: "medium", timeZone: "America/Mexico_City" }) : null);

export default async function CuponesPage() {
  await requireStaff();
  const [coupons, usage] = await Promise.all([
    db.coupon.findMany({ orderBy: [{ isActive: "desc" }, { createdAt: "desc" }] }),
    db.order.groupBy({ by: ["couponId"], where: { couponId: { not: null }, status: { in: [...PAID] } }, _sum: { discount: true, total: true }, _count: true }),
  ]);
  const now = new Date();

  return (
    <>
      <PageTitle title="Cupones" />
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-3">
          {coupons.length === 0 && <p className="rounded-2xl border border-dashed border-line bg-white p-8 text-center text-sm text-muted">Aún no tienes cupones. Crea el primero a la derecha (por ejemplo BIENVENIDO con 10 % para la primera compra).</p>}
          {coupons.map((c) => {
            const u = usage.find((x) => x.couponId === c.id);
            const expired = c.endsAt && c.endsAt < now;
            const exhausted = c.usageLimit != null && c.usedCount >= c.usageLimit;
            const state = !c.isActive ? { t: "Pausado", tone: "muted" as const } : expired ? { t: "Vencido", tone: "alert" as const } : exhausted ? { t: "Agotado", tone: "alert" as const } : { t: "Activo", tone: "brand" as const };
            return (
              <article key={c.id} className="rounded-2xl border border-line bg-white p-4">
                <header className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="flex items-center gap-2">
                      <span className="font-mono text-lg font-bold">{c.code}</span>
                      <Pill tone={state.tone}>{state.t}</Pill>
                      <span className="font-semibold text-brand-700">{couponLabel({ type: c.type, value: Number(c.value) })} de descuento</span>
                    </p>
                    {c.description && <p className="text-sm text-muted">{c.description}</p>}
                    <p className="mt-1 text-xs text-muted">
                      {[
                        c.firstOrderOnly && "Solo primera compra",
                        c.minSubtotal != null && `Compra mínima ${formatMXN(Number(c.minSubtotal))}`,
                        c.startsAt && `Desde ${fmtDate(c.startsAt)}`,
                        c.endsAt && `Hasta ${fmtDate(c.endsAt)}`,
                        `Usos ${c.usedCount}${c.usageLimit != null ? ` de ${c.usageLimit}` : ""}`,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <form action={toggleCouponAction}>
                      <input type="hidden" name="id" value={c.id} />
                      <button className="rounded-lg border border-line px-3 py-1.5 text-sm font-medium hover:bg-surface">{c.isActive ? "Pausar" : "Activar"}</button>
                    </form>
                    {!u && (
                      <form action={deleteCouponAction}>
                        <input type="hidden" name="id" value={c.id} />
                        <button className="rounded-lg border border-line px-3 py-1.5 text-sm font-medium text-alert hover:bg-alert-50">Borrar</button>
                      </form>
                    )}
                  </div>
                </header>
                {u && (
                  <p className="mt-2 rounded-lg bg-surface px-3 py-2 text-sm">
                    {u._count} pedido{u._count === 1 ? "" : "s"} pagado{u._count === 1 ? "" : "s"} · ventas {formatMXN(Number(u._sum.total ?? 0))} · descuentos dados {formatMXN(Number(u._sum.discount ?? 0))}
                  </p>
                )}
              </article>
            );
          })}
        </div>

        <Card title="Nuevo cupón" className="h-fit">
          <ActionForm action={createCouponAction}>
            <label className="block text-sm font-medium">Código
              <input name="code" required maxLength={30} placeholder="BIENVENIDO" className={`${inputCls} font-mono uppercase`} />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-sm font-medium">Tipo
                <select name="type" className={inputCls} defaultValue="PERCENT">
                  <option value="PERCENT">Porcentaje (%)</option>
                  <option value="FIXED">Monto fijo ($)</option>
                </select>
              </label>
              <label className="block text-sm font-medium">Valor
                <input name="value" type="number" step="0.01" min="0.01" required placeholder="10" className={inputCls} />
              </label>
            </div>
            <label className="block text-sm font-medium">Nota interna (opcional)
              <input name="description" maxLength={200} placeholder="Para clientes de WhatsApp" className={inputCls} />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-sm font-medium">Compra mínima ($)
                <input name="minSubtotal" type="number" step="0.01" min="0" className={inputCls} />
              </label>
              <label className="block text-sm font-medium">Usos máximos
                <input name="usageLimit" type="number" min="1" step="1" className={inputCls} />
              </label>
              <label className="block text-sm font-medium">Desde
                <input name="startsAt" type="date" className={inputCls} />
              </label>
              <label className="block text-sm font-medium">Hasta
                <input name="endsAt" type="date" className={inputCls} />
              </label>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="firstOrderOnly" className="accent-brand-500" /> Solo para la primera compra del cliente
            </label>
            <p className="text-xs text-muted">El descuento se aplica a los productos, no al envío. El uso se cuenta cuando el pedido se paga.</p>
            <Submit className="w-full">Crear cupón</Submit>
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
