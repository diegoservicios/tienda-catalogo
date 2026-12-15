import Link from "next/link";
import { db } from "@/lib/db";
import { formatMXN } from "@/lib/format";
import { PageTitle, Pill } from "../ui";
import type { OrderStatus } from "@/generated/prisma/client";
import { releaseExpiredReservations } from "@/modules/orders/payments";
import { ORDER_STATUS } from "./labels";

export const metadata = { title: "Pedidos" };

const TABS: { key: string; label: string; statuses?: OrderStatus[] }[] = [
  { key: "todos", label: "Todos" },
  { key: "nuevos", label: "Pendientes de pago", statuses: ["PENDING_PAYMENT"] },
  { key: "procesar", label: "Por procesar", statuses: ["PAID", "PROCESSING"] },
  { key: "enviados", label: "Enviados", statuses: ["PARTIALLY_SHIPPED", "SHIPPED"] },
  { key: "entregados", label: "Entregados", statuses: ["DELIVERED", "COMPLETED"] },
  { key: "cancelados", label: "Cancelados", statuses: ["CANCELLED", "REFUNDED"] },
  { key: "devoluciones", label: "Devoluciones", statuses: ["RETURN_REQUESTED"] },
];

export default async function PedidosPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab = "todos" } = await searchParams;
  await releaseExpiredReservations().catch(() => 0);
  const current = TABS.find((t) => t.key === tab) ?? TABS[0];
  const orders = await db.order.findMany({
    where: current.statuses ? { status: { in: current.statuses } } : {},
    include: { fulfillments: { select: { origin: true, status: true } } },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return (
    <>
      <PageTitle title="Pedidos" />
      <nav className="mb-4 flex flex-wrap gap-1 text-sm">
        {TABS.map((t) => (
          <Link key={t.key} href={`/admin/pedidos?tab=${t.key}`} className={`rounded-lg px-3 py-1.5 font-medium ${t.key === current.key ? "bg-brand-500 text-white" : "bg-white hover:bg-brand-50"}`}>
            {t.label}
          </Link>
        ))}
      </nav>
      <div className="overflow-x-auto rounded-2xl border border-line bg-white">
        <table className="w-full text-sm">
          <thead className="bg-surface text-left text-xs uppercase tracking-wide text-muted">
            <tr><th className="px-4 py-3">Pedido</th><th className="px-4 py-3">Fecha</th><th className="px-4 py-3">Cliente</th><th className="px-4 py-3">Surtidos</th><th className="px-4 py-3">Estado</th><th className="px-4 py-3 text-right">Total</th></tr>
          </thead>
          <tbody className="divide-y divide-line">
            {orders.map((o) => (
              <tr key={o.id}>
                <td className="px-4 py-2.5 font-mono"><Link href={`/admin/pedidos/${o.id}`} className="text-sky-brand hover:underline">{o.number}</Link></td>
                <td className="px-4 py-2.5 text-muted">{o.createdAt.toLocaleDateString("es-MX")}</td>
                <td className="px-4 py-2.5">{o.email}</td>
                <td className="px-4 py-2.5">{o.fulfillments.map((f) => f.origin === "ALIEXPRESS" ? "AliExpress" : "Almacén").join(" + ") || "—"}</td>
                <td className="px-4 py-2.5"><Pill tone={ORDER_STATUS[o.status]?.tone}>{ORDER_STATUS[o.status]?.label ?? o.status}</Pill></td>
                <td className="px-4 py-2.5 text-right font-semibold tabular-nums">{formatMXN(Number(o.total))}</td>
              </tr>
            ))}
            {orders.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-12 text-center text-muted">No hay pedidos en esta vista.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
