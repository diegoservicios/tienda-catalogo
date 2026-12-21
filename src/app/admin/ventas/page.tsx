import Link from "next/link";
import { FileSpreadsheet } from "lucide-react";
import { formatMXN } from "@/lib/format";
import { buildReport, dayKey, parsePeriod, PAYMENT_TYPE_ES } from "@/modules/reports/aggregate";
import { loadSales } from "@/modules/reports/sales";
import { PageTitle, Pill, Stat } from "../ui";
import { ORDER_STATUS } from "../pedidos/labels";
import { RankChart, TrendChart } from "./SalesCharts";
import { requireStaff } from "@/lib/auth";

export const metadata = { title: "Ventas y reportes" };
export const dynamic = "force-dynamic";

type SP = Promise<{ dias?: string; desde?: string; hasta?: string }>;

export default async function VentasPage({ searchParams }: { searchParams: SP }) {
  await requireStaff();
  const sp = await searchParams;
  const period = parsePeriod(sp);
  const rows = await loadSales(period.from, period.to);
  const r = buildReport(rows, period.from, period.to);
  const t = r.totals;
  const qs = new URLSearchParams(period.dias ? { dias: String(period.dias) } : { desde: dayKey(period.from), hasta: dayKey(period.to) });
  const chip = (active: boolean) => `rounded-lg px-3 py-1.5 text-sm font-medium ${active ? "bg-navy-900 text-white" : "border border-line bg-white hover:bg-surface"}`;

  return (
    <>
      <PageTitle title="Ventas y reportes">
        <a href={`/api/admin/ventas/exportar?${qs}`} className="inline-flex items-center gap-2 rounded-lg bg-brand-500 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-600">
          <FileSpreadsheet className="size-4" aria-hidden /> Descargar Excel
        </a>
      </PageTitle>

      {/* Filtros: una fila, el periodo aplica a todo lo de abajo (gráficas, cifras, tablas y Excel) */}
      <div className="mb-6 flex flex-wrap items-center gap-2">
        {[7, 30, 90, 365].map((d) => (
          <Link key={d} href={`/admin/ventas?dias=${d}`} className={chip(period.dias === d)} aria-current={period.dias === d ? "page" : undefined}>
            {d === 365 ? "12 meses" : `${d} días`}
          </Link>
        ))}
        <form action="/admin/ventas" className="flex flex-wrap items-center gap-2 border-l border-line pl-3 text-sm">
          <label className="sr-only" htmlFor="desde">Desde</label>
          <input id="desde" type="date" name="desde" defaultValue={dayKey(period.from)} className="rounded-lg border border-line px-2 py-1.5" />
          <span className="text-muted">a</span>
          <label className="sr-only" htmlFor="hasta">Hasta</label>
          <input id="hasta" type="date" name="hasta" defaultValue={dayKey(period.to)} className="rounded-lg border border-line px-2 py-1.5" />
          <button className={chip(period.dias == null)}>Ver</button>
        </form>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Ventas" value={formatMXN(t.ventas)} hint={`${t.pedidos} pedido${t.pedidos === 1 ? "" : "s"} · ${t.piezas} pieza${t.piezas === 1 ? "" : "s"}`} tone="brand" />
        <Stat label="Ticket promedio" value={formatMXN(t.ticketPromedio)} />
        <Stat label="Ganancia real" value={formatMXN(t.ganancia)} hint={t.margen != null ? `${t.margen}% de margen${t.estimado ? " · aproximada" : ""}` : undefined} tone={t.ganancia < 0 ? "alert" : "sky"} />
        <Stat label="Comisiones y descuentos" value={formatMXN(t.comisiones + t.descuentos)} hint={`Mercado Pago ${formatMXN(t.comisiones)} · cupones ${formatMXN(t.descuentos)}`} />
      </div>

      <div className="mt-6 space-y-6">
        <TrendChart report={r} />
        <div className="grid gap-6 lg:grid-cols-2">
          <RankChart title="Productos más vendidos" rows={r.topProducts.map((p) => ({ name: p.title, value: p.ventas, detail: `${p.sku} · ${p.piezas} pzas${p.ganancia != null ? ` · ganancia ${formatMXN(p.ganancia)}` : ""}` }))} />
          <RankChart title="Ventas por categoría" rows={r.byCategory.map((c) => ({ name: c.name, value: c.ventas, detail: `${c.piezas} piezas` }))} />
          <RankChart title="Forma de pago" rows={r.byPayment.map((c) => ({ name: c.name, value: c.ventas, detail: `${c.pedidos} pedidos` }))} />
          <RankChart title="Estados de envío" rows={r.byState.map((c) => ({ name: c.name, value: c.ventas, detail: `${c.pedidos} pedidos` }))} />
          <RankChart title="Inventario propio vs. AliExpress" rows={r.byOrigin.map((c) => ({ name: c.name, value: c.ventas, detail: `${c.pedidos} pedidos` }))} />
          <RankChart title="Cupones (descuento dado)" rows={r.coupons.map((c) => ({ name: c.code, value: c.descuento, detail: `${c.pedidos} pedidos` }))} empty="Ningún pedido usó cupón en este periodo." />
        </div>

        {t.estimado && (
          <p className="text-xs text-muted">
            La ganancia es aproximada cuando Mercado Pago no reporta su comisión (se estima 3.49% + $4 + IVA), cuando aún no hay guía o compra al proveedor, o cuando una pieza no tiene costo capturado.
          </p>
        )}

        <section className="rounded-2xl border border-line bg-white p-5">
          <h2 className="font-semibold">Pedidos del periodo ({rows.length})</h2>
          {rows.length === 0 ? (
            <p className="mt-2 text-sm text-muted">Sin ventas pagadas en {period.label.toLowerCase()}.</p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs uppercase tracking-wide text-muted">
                  <tr>
                    <th className="py-2 pr-3">Pedido</th>
                    <th className="py-2 pr-3">Pagado</th>
                    <th className="py-2 pr-3">Cliente</th>
                    <th className="py-2 pr-3">Pago</th>
                    <th className="py-2 pr-3">Estado</th>
                    <th className="py-2 pr-3 text-right">Total</th>
                    <th className="py-2 text-right">Ganancia</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {rows.slice(0, 100).map((o) => (
                    <tr key={o.id}>
                      <td className="py-2 pr-3"><Link href={`/admin/pedidos/${o.id}`} className="font-mono text-sky-brand hover:underline">{o.number}</Link></td>
                      <td className="py-2 pr-3 whitespace-nowrap">{o.paidAt.toLocaleDateString("es-MX", { dateStyle: "medium", timeZone: "America/Mexico_City" })}</td>
                      <td className="max-w-48 truncate py-2 pr-3">{o.customer || o.email}</td>
                      <td className="py-2 pr-3">{PAYMENT_TYPE_ES[o.paymentType] ?? o.paymentType}</td>
                      <td className="py-2 pr-3"><Pill tone={ORDER_STATUS[o.status]?.tone ?? "default"}>{ORDER_STATUS[o.status]?.label ?? o.status}</Pill></td>
                      <td className="py-2 pr-3 text-right tabular-nums">{formatMXN(o.total)}</td>
                      <td className={`py-2 text-right tabular-nums ${o.profit.profit < 0 ? "text-alert" : ""}`}>{formatMXN(o.profit.profit)}{o.profit.estimated ? " *" : ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {rows.length > 100 && <p className="mt-2 text-xs text-muted">Se muestran 100; el Excel trae todos.</p>}
              <p className="mt-2 text-xs text-muted">* ganancia aproximada.</p>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
