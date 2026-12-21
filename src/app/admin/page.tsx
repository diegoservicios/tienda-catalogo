import Link from "next/link";
import { db } from "@/lib/db";
import { formatMXN } from "@/lib/format";
import { Card, PageTitle, Pill, Stat } from "./ui";
import { LOW_MARGIN_PERCENT, lowMargins } from "@/modules/admin/margins";
import { buildReport, parsePeriod } from "@/modules/reports/aggregate";
import { loadSales } from "@/modules/reports/sales";
import { TrendChart } from "./ventas/SalesCharts";
import { requireStaff } from "@/lib/auth";

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await requireStaff();
  const { error } = await searchParams;
  const period = parsePeriod({ dias: "30" });
  const [sales30, alerts, openReturns] = await Promise.all([
    loadSales(period.from, period.to),
    db.stockAlert.groupBy({ by: ["variantId"], where: { notifiedAt: null }, _count: true, orderBy: { _count: { variantId: "desc" } }, take: 8 }),
    db.return.count({ where: { status: { in: ["REQUESTED", "APPROVED", "RECEIVED"] } } }),
  ]);
  const report30 = buildReport(sales30, period.from, period.to);
  const alertVariants = await db.variant.findMany({ where: { id: { in: alerts.map((a) => a.variantId) } }, select: { id: true, sku: true, product: { select: { id: true, title: true } } } });
  const [productsActive, productsDraft, levels, ordersByStatus, paid, newMessages, newQuotes, priced] = await Promise.all([
    db.product.count({ where: { status: "ACTIVE" } }),
    db.product.count({ where: { status: "DRAFT" } }),
    db.inventoryLevel.findMany({
      include: { variant: { select: { sku: true, price: true, cost: true, product: { select: { id: true, title: true, status: true } } } } },
    }),
    db.order.groupBy({ by: ["status"], _count: true }),
    db.order.aggregate({ where: { status: { in: ["PAID", "PROCESSING", "PARTIALLY_SHIPPED", "SHIPPED", "DELIVERED", "COMPLETED"] } }, _sum: { total: true }, _count: true }),
    db.contactMessage.count({ where: { status: "NEW" } }),
    db.quoteRequest.count({ where: { status: "NEW" } }),
    db.variant.findMany({
      where: { isActive: true, product: { status: "ACTIVE" } },
      select: {
        sku: true,
        price: true,
        cost: true,
        product: { select: { id: true, title: true, origin: true } },
        supplierOffers: { select: { cost: true, shippingCost: true, shippingSeparate: true }, take: 1 },
      },
    }),
  ]);
  // Importados: costo y envío del proveedor; propios: costo capturado en el producto
  const low = lowMargins(
    priced.map((v) => {
      const offer = v.supplierOffers[0];
      const imported = v.product.origin === "ALIEXPRESS";
      return {
        productId: v.product.id,
        title: v.product.title,
        sku: v.sku,
        price: Number(v.price),
        imported,
        cost: imported && offer ? Number(offer.cost) : v.cost != null ? Number(v.cost) : null,
        supplierShipping: imported && offer ? Number(offer.shippingCost) : 0,
        shippingSeparate: offer?.shippingSeparate ?? true,
      };
    }),
  );

  const active = levels.filter((l) => l.variant.product.status === "ACTIVE");
  const outOfStock = active.filter((l) => l.onHand - l.reserved <= 0);
  const lowStock = active.filter((l) => l.onHand - l.reserved > 0 && l.onHand - l.reserved <= l.lowStockThreshold);
  const stockValue = active.reduce((n, l) => n + l.onHand * Number(l.variant.price), 0);
  const stockCost = active.reduce((n, l) => n + l.onHand * Number(l.variant.cost ?? 0), 0);
  const missingCost = active.filter((l) => l.onHand > 0 && l.variant.cost == null).length;
  const count = (s: string) => ordersByStatus.find((o) => o.status === s)?._count ?? 0;

  return (
    <>
      <PageTitle title="Dashboard" />
      {error === "permiso" && <p className="mb-4 rounded-lg bg-alert-50 px-4 py-2 text-sm text-alert">Esa sección requiere rol de administrador.</p>}

      <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted">Ventas</h2>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Stat label="Ventas totales" value={formatMXN(Number(paid._sum.total ?? 0))} hint={`${paid._count} pedidos pagados`} tone="brand" />
        <Stat label="Pendientes de pago" value={count("PENDING_PAYMENT")} />
        <Stat label="Por procesar" value={count("PAID") + count("PROCESSING")} tone="sky" />
        <Stat label="Enviados" value={count("SHIPPED") + count("PARTIALLY_SHIPPED")} />
        <Stat label="Entregados" value={count("DELIVERED") + count("COMPLETED")} />
      </div>
      <div className="mt-4"><TrendChart report={report30} /></div>
      <p className="mt-2 text-sm">
        <Link href="/admin/ventas" className="font-semibold text-sky-brand hover:underline">Ver todos los reportes y descargar Excel →</Link>
      </p>

      <h2 className="mb-2 mt-8 text-sm font-semibold uppercase tracking-wide text-muted">Catálogo e inventario</h2>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Stat label="Productos activos" value={productsActive} hint={`${productsDraft} en borrador`} />
        <Stat label="Agotados" value={outOfStock.length} tone={outOfStock.length ? "alert" : "default"} />
        <Stat label="Stock bajo" value={lowStock.length} tone={lowStock.length ? "alert" : "default"} />
        <Stat label="Inventario a precio venta" value={formatMXN(stockValue)} />
        <Stat label="Inventario a costo" value={formatMXN(stockCost)} hint={missingCost ? `${missingCost} con existencia sin costo` : undefined} />
      </div>

      <div className="mt-8 grid gap-4 lg:grid-cols-2">
        <Card title="Stock bajo">
          {lowStock.length === 0 ? (
            <p className="text-sm text-muted">Sin alertas.</p>
          ) : (
            <ul className="divide-y divide-line text-sm">
              {lowStock.slice(0, 10).map((l) => (
                <li key={l.id} className="flex justify-between gap-3 py-2">
                  <Link href={`/admin/productos/${l.variant.product.id}`} className="truncate hover:underline">{l.variant.product.title}</Link>
                  <span className="shrink-0 font-semibold text-alert">{l.onHand - l.reserved} pzas</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title={`Ganancia baja (menos de ${LOW_MARGIN_PERCENT}%)`} className="lg:col-span-2">
          {low.length === 0 ? (
            <p className="text-sm text-muted">Sin alertas. Se revisan los productos que tienen costo capturado (los de AliExpress toman el costo del proveedor).</p>
          ) : (
            <>
              <p className="mb-2 text-xs text-muted">Precio de venta menos costo{" "}(y envío del proveedor cuando va incluido). Aún no resta la comisión de Mercado Pago ni el envío al cliente.</p>
              <ul className="divide-y divide-line text-sm">
                {low.slice(0, 12).map((m) => (
                  <li key={m.sku} className="flex items-center justify-between gap-3 py-2">
                    <Link href={`/admin/productos/${m.productId}`} className="min-w-0 truncate hover:underline">
                      {m.title} <span className="font-mono text-xs text-muted">{m.sku}</span>
                    </Link>
                    <span className="flex shrink-0 items-center gap-2">
                      {m.imported && <Pill tone="sky">AliExpress</Pill>}
                      <span className="tabular-nums text-muted">{formatMXN(m.price)}</span>
                      <Pill tone={m.profit < 0 ? "alert" : "default"}>
                        {m.profit < 0 ? `Pierdes ${formatMXN(-m.profit)}` : `${formatMXN(m.profit)} · ${m.percent}%`}
                      </Pill>
                    </span>
                  </li>
                ))}
              </ul>
              {low.length > 12 && <p className="mt-2 text-xs text-muted">y {low.length - 12} más.</p>}
            </>
          )}
        </Card>
        <Card title="Clientes esperando existencia">
          {alerts.length === 0 ? (
            <p className="text-sm text-muted">Nadie está esperando una pieza agotada.</p>
          ) : (
            <>
              <ul className="divide-y divide-line text-sm">
                {alerts.map((a) => {
                  const v = alertVariants.find((x) => x.id === a.variantId);
                  return v ? (
                    <li key={a.variantId} className="flex justify-between gap-3 py-2">
                      <Link href={`/admin/productos/${v.product.id}`} className="truncate hover:underline">{v.product.title} <span className="font-mono text-xs text-muted">{v.sku}</span></Link>
                      <span className="shrink-0 font-semibold text-sky-brand">{a._count} cliente{a._count === 1 ? "" : "s"}</span>
                    </li>
                  ) : null;
                })}
              </ul>
              <p className="mt-2 text-xs text-muted">Al resurtir, les llega un correo automático.</p>
            </>
          )}
        </Card>
        <Card title="Pendientes">
          <ul className="space-y-2 text-sm">
            <li><Link href="/admin/cotizaciones" className="hover:underline">{newQuotes} cotizaciones nuevas por responder</Link></li>
            <li><Link href="/admin/devoluciones" className="hover:underline">{openReturns} devoluciones o garantías abiertas</Link></li>
            <li><Link href="/admin/mensajes" className="hover:underline">{newMessages} mensajes de contacto sin atender</Link></li>
            <li><Link href="/admin/inventario" className="hover:underline">{outOfStock.length} productos activos sin existencia</Link></li>
            <li><Link href="/admin/configuracion" className="hover:underline">Completar datos de la empresa y políticas</Link></li>
          </ul>
        </Card>
      </div>
    </>
  );
}
