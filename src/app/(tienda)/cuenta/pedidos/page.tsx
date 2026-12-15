import Link from "next/link";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatMXN } from "@/lib/format";

export const metadata: Metadata = { title: "Mis pedidos" };

const ORDER_ES: Record<string, string> = {
  PENDING_PAYMENT: "Pendiente de pago", PAID: "Pagado", PROCESSING: "En preparación", PARTIALLY_SHIPPED: "Enviado parcialmente",
  SHIPPED: "Enviado", DELIVERED: "Entregado", COMPLETED: "Completado", CANCELLED: "Cancelado", REFUNDED: "Reembolsado", RETURN_REQUESTED: "Devolución solicitada",
};

export default async function MisPedidos() {
  const me = await requireUser("/cuenta/pedidos");
  const orders = await db.order.findMany({
    where: { userId: me.id },
    include: {
      items: { include: { review: { select: { id: true } }, variant: { select: { product: { select: { slug: true } } } } } },
      payments: { orderBy: { createdAt: "desc" }, take: 1 },
      fulfillments: { include: { shipments: { include: { carrier: true } } } },
    },
    orderBy: { createdAt: "desc" },
  });

  if (orders.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-line p-10 text-center">
        <p className="font-semibold">Aún no tienes pedidos.</p>
        <Link href="/productos" className="mt-4 inline-block rounded-lg bg-brand-500 px-5 py-2.5 font-semibold text-white hover:bg-brand-600">Ver productos</Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {orders.map((o) => (
        <article key={o.id} className="rounded-2xl border border-line p-5">
          <header className="flex flex-wrap justify-between gap-2">
            <div>
              <Link href={`/pedido/${o.id}`} className="font-mono font-semibold text-sky-brand hover:underline">{o.number}</Link>
              <p className="text-sm text-muted">{o.createdAt.toLocaleDateString("es-MX", { dateStyle: "long" })} · {ORDER_ES[o.status] ?? o.status}</p>
            </div>
            <p className="text-lg font-bold tabular-nums">{formatMXN(Number(o.total))}</p>
          </header>
          <ul className="mt-3 text-sm">
            {o.items.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center justify-between gap-2">
                <span>{i.quantity} × {i.titleSnapshot}</span>
                {(o.status === "DELIVERED" || o.status === "COMPLETED") &&
                  (i.review ? (
                    <span className="text-xs text-muted">Ya la reseñaste</span>
                  ) : (
                    <Link href={`/producto/${i.variant.product.slug}/resena`} className="text-xs font-semibold text-sky-brand hover:underline">★ Dejar reseña</Link>
                  ))}
              </li>
            ))}
          </ul>
          {o.status !== "PENDING_PAYMENT" && o.status !== "CANCELLED" && o.fulfillments.length > 0 && (
            <div className="mt-4 space-y-2">
              {o.fulfillments.map((f, idx) => (
                <div key={f.id} className="rounded-lg bg-surface p-3 text-sm">
                  <p className="font-semibold">Paquete {idx + 1} · {f.origin === "ALIEXPRESS" ? "Importado" : "Desde Villahermosa"}</p>
                  {f.shipments.map((s) => (
                    <p key={s.id} className="text-muted">{s.carrier?.name ?? s.service ?? "Paquetería"} · Guía {s.trackingNumber ?? "por asignar"}</p>
                  ))}
                  {f.shipments.length === 0 && <p className="text-muted">En preparación</p>}
                </div>
              ))}
            </div>
          )}
        </article>
      ))}
    </div>
  );
}
