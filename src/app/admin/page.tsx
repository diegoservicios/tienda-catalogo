import Link from "next/link";
import { db } from "@/lib/db";
import { formatMXN } from "@/lib/format";
import { Card, PageTitle, Stat } from "./ui";

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const [productsActive, productsDraft, levels, ordersByStatus, paid, newMessages, newQuotes] = await Promise.all([
    db.product.count({ where: { status: "ACTIVE" } }),
    db.product.count({ where: { status: "DRAFT" } }),
    db.inventoryLevel.findMany({
      include: { variant: { select: { sku: true, price: true, cost: true, product: { select: { id: true, title: true, status: true } } } } },
    }),
    db.order.groupBy({ by: ["status"], _count: true }),
    db.order.aggregate({ where: { status: { in: ["PAID", "PROCESSING", "PARTIALLY_SHIPPED", "SHIPPED", "DELIVERED", "COMPLETED"] } }, _sum: { total: true }, _count: true }),
    db.contactMessage.count({ where: { status: "NEW" } }),
    db.quoteRequest.count({ where: { status: "NEW" } }),
  ]);

  const active = levels.filter((l) => l.variant.product.status === "ACTIVE");
  const outOfStock = active.filter((l) => l.onHand - l.reserved <= 0);
  const low = active.filter((l) => l.onHand - l.reserved > 0 && l.onHand - l.reserved <= l.lowStockThreshold);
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
      <p className="mt-2 text-xs text-muted">Gráficas de ventas, productos más vendidos y ganancias aparecen cuando entren pedidos reales (Etapa 6: pagos).</p>

      <h2 className="mb-2 mt-8 text-sm font-semibold uppercase tracking-wide text-muted">Catálogo e inventario</h2>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Stat label="Productos activos" value={productsActive} hint={`${productsDraft} en borrador`} />
        <Stat label="Agotados" value={outOfStock.length} tone={outOfStock.length ? "alert" : "default"} />
        <Stat label="Stock bajo" value={low.length} tone={low.length ? "alert" : "default"} />
        <Stat label="Inventario a precio venta" value={formatMXN(stockValue)} />
        <Stat label="Inventario a costo" value={formatMXN(stockCost)} hint={missingCost ? `${missingCost} con existencia sin costo` : undefined} />
      </div>

      <div className="mt-8 grid gap-4 lg:grid-cols-2">
        <Card title="Stock bajo">
          {low.length === 0 ? (
            <p className="text-sm text-muted">Sin alertas.</p>
          ) : (
            <ul className="divide-y divide-line text-sm">
              {low.slice(0, 10).map((l) => (
                <li key={l.id} className="flex justify-between gap-3 py-2">
                  <Link href={`/admin/productos/${l.variant.product.id}`} className="truncate hover:underline">{l.variant.product.title}</Link>
                  <span className="shrink-0 font-semibold text-alert">{l.onHand - l.reserved} pzas</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Pendientes">
          <ul className="space-y-2 text-sm">
            <li><Link href="/admin/cotizaciones" className="hover:underline">{newQuotes} cotizaciones nuevas por responder</Link></li>
            <li><Link href="/admin/mensajes" className="hover:underline">{newMessages} mensajes de contacto sin atender</Link></li>
            <li><Link href="/admin/inventario" className="hover:underline">{outOfStock.length} productos activos sin existencia</Link></li>
            <li><Link href="/admin/configuracion" className="hover:underline">Completar datos de la empresa y políticas</Link></li>
          </ul>
        </Card>
      </div>
    </>
  );
}
