import Link from "next/link";
import { db } from "@/lib/db";
import { formatMXN } from "@/lib/format";
import { RETURN_STATUS_ES } from "@/modules/email/templates";
import { RETURN_REASON_ES } from "@/modules/returns/rules";
import { PageTitle, Pill } from "../ui";
import { RETURN_TONE } from "../pedidos/[id]/ReturnsBox";
import { requireStaff } from "@/lib/auth";

export const metadata = { title: "Devoluciones" };

export default async function DevolucionesPage() {
  await requireStaff();
  const returns = await db.return.findMany({
    orderBy: [{ createdAt: "desc" }],
    take: 200,
    include: { order: { select: { id: true, number: true, email: true } }, items: { include: { orderItem: { select: { titleSnapshot: true, unitPrice: true } } } } },
  });
  const open = returns.filter((r) => ["REQUESTED", "APPROVED", "RECEIVED"].includes(r.status));
  const rest = returns.filter((r) => !open.includes(r));

  const row = (r: (typeof returns)[number]) => (
    <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
      <div className="min-w-0">
        <Link href={`/admin/pedidos/${r.order.id}`} className="font-mono font-semibold text-sky-brand hover:underline">{r.order.number}</Link>
        <span className="ml-2">{r.kind === "WARRANTY" ? "Garantía" : "Devolución"} · {RETURN_REASON_ES[r.reason] ?? r.reason}</span>
        <p className="truncate text-muted">{r.items.map((i) => `${i.quantity} × ${i.orderItem.titleSnapshot}`).join(", ")} · {r.order.email}</p>
      </div>
      <div className="flex items-center gap-2">
        <span className="tabular-nums text-muted">{formatMXN(r.items.reduce((n, i) => n + Number(i.orderItem.unitPrice) * i.quantity, 0))}</span>
        <Pill tone={RETURN_TONE[r.status] ?? "muted"}>{RETURN_STATUS_ES[r.status] ?? r.status}</Pill>
        <span className="text-xs text-muted">{r.createdAt.toLocaleDateString("es-MX", { dateStyle: "medium" })}</span>
      </div>
    </li>
  );

  return (
    <>
      <PageTitle title="Devoluciones y garantías" />
      <p className="mb-4 text-sm text-muted">Los clientes las solicitan desde su pedido. Ábrelas para aprobar, recibir la pieza (regresa al inventario) o registrar el reembolso.</p>
      <section className="rounded-2xl border border-line bg-white p-5">
        <h2 className="font-semibold">Abiertas ({open.length})</h2>
        {open.length ? <ul className="divide-y divide-line">{open.map(row)}</ul> : <p className="mt-2 text-sm text-muted">No hay solicitudes pendientes.</p>}
      </section>
      {rest.length > 0 && (
        <section className="mt-6 rounded-2xl border border-line bg-white p-5">
          <h2 className="font-semibold">Cerradas</h2>
          <ul className="divide-y divide-line">{rest.map(row)}</ul>
        </section>
      )}
    </>
  );
}
