import Link from "next/link";
import { db } from "@/lib/db";
import { Card, PageTitle, Pill } from "../ui";
import { requireStaff } from "@/lib/auth";

export const metadata = { title: "Inventario" };

export default async function InventarioPage() {
  await requireStaff();
  const [levels, movements] = await Promise.all([
    db.inventoryLevel.findMany({
      where: { variant: { product: { status: { in: ["ACTIVE", "DRAFT"] } } } },
      include: { variant: { select: { sku: true, product: { select: { id: true, title: true, status: true } } } } },
    }),
    db.inventoryMovement.findMany({
      orderBy: { createdAt: "desc" },
      take: 25,
      include: { variant: { select: { sku: true, product: { select: { id: true, title: true } } } } },
    }),
  ]);
  const avail = (l: (typeof levels)[number]) => l.onHand - l.reserved;
  const alerts = levels
    .filter((l) => avail(l) <= l.lowStockThreshold)
    .sort((a, b) => avail(a) - avail(b));

  return (
    <>
      <PageTitle title="Inventario" />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title={`Agotados y stock bajo (${alerts.length})`}>
          <ul className="max-h-[32rem] divide-y divide-line overflow-y-auto text-sm">
            {alerts.map((l) => (
              <li key={l.id} className="flex items-center justify-between gap-3 py-2">
                <Link href={`/admin/productos/${l.variant.product.id}`} className="min-w-0 truncate hover:underline">
                  <span className="mr-2 font-mono text-xs text-muted">{l.variant.sku}</span>{l.variant.product.title}
                </Link>
                {avail(l) <= 0 ? <Pill tone="alert">Agotado</Pill> : <Pill tone="sky">{avail(l)} pzas</Pill>}
              </li>
            ))}
            {alerts.length === 0 && <li className="py-2 text-muted">Sin alertas.</li>}
          </ul>
        </Card>
        <Card title="Últimos movimientos">
          <ul className="max-h-[32rem] divide-y divide-line overflow-y-auto text-sm">
            {movements.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-3 py-2">
                <Link href={`/admin/productos/${m.variant.product.id}`} className="min-w-0 truncate hover:underline">{m.variant.product.title}</Link>
                <span className={`shrink-0 font-semibold tabular-nums ${m.quantity < 0 ? "text-alert" : "text-brand-700"}`}>
                  {m.quantity > 0 ? `+${m.quantity}` : m.quantity}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
      <p className="mt-4 text-sm text-muted">Los ajustes se hacen desde la ficha de cada producto. Cada cambio queda registrado con usuario y fecha.</p>
    </>
  );
}
