import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { CheckCircle2, Clock, XCircle } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatMXN } from "@/lib/format";
import { mpConfigured } from "@/modules/payments/mercadopago";
import { syncOrderPayments } from "@/modules/orders/payments";
import { TRACK_CUSTOMER } from "@/modules/shipping/labels";
import { OrderActions } from "./OrderActions";
import { TrackPurchase } from "@/components/analytics/TrackEvents";
import { RETURN_STATUS_ES } from "@/modules/email/templates";
import { InvoiceBox } from "@/components/InvoiceBox";

export const metadata: Metadata = { title: "Tu pedido", robots: { index: false } };

const PAY_ES: Record<string, string> = { APPROVED: "Aprobado", PENDING: "Pendiente", REJECTED: "Rechazado", CANCELLED: "Cancelado", REFUNDED: "Reembolsado", CHARGED_BACK: "Contracargo" };

export default async function PedidoPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ devolucion?: string }> }) {
  const { id } = await params;
  const { devolucion } = await searchParams;
  const me = await requireUser(`/pedido/${id}`);
  let order = await db.order.findFirst({ where: { id, userId: me.id }, select: { id: true, status: true } });
  if (!order) notFound();

  // Al volver de Mercado Pago se consulta el estado real (no se confía en los parámetros de la URL)
  if (order.status === "PENDING_PAYMENT" && mpConfigured()) await syncOrderPayments(order.id).catch(() => null);

  const o = await db.order.findUniqueOrThrow({
    where: { id },
    include: {
      items: true,
      payments: { orderBy: { createdAt: "desc" } },
      returns: { orderBy: { createdAt: "desc" } },
      invoice: true,
      fulfillments: { include: { shipments: { where: { trackingNumber: { not: null }, status: { not: "CANCELLED" } }, include: { carrier: true, events: { orderBy: { occurredAt: "desc" }, take: 5 } } } } },
    },
  });
  const tracked = o.fulfillments.flatMap((f) => f.shipments);
  order = o;
  const lastPay = o.payments[0];
  const paid = ["PAID", "PROCESSING", "PARTIALLY_SHIPPED", "SHIPPED", "DELIVERED", "COMPLETED"].includes(o.status);
  const pending = o.status === "PENDING_PAYMENT";
  const canPay = pending && !o.stockReleasedAt && lastPay?.status !== "PENDING";

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      {paid && (
        <TrackPurchase
          orderNumber={o.number}
          value={Number(o.total)}
          items={o.items.map((i) => ({ sku: i.skuSnapshot, title: i.titleSnapshot, price: Number(i.unitPrice), quantity: i.quantity }))}
        />
      )}
      <div className="rounded-2xl border border-line p-6 text-center">
        {paid ? <CheckCircle2 className="mx-auto size-14 text-brand-600" /> : pending ? <Clock className="mx-auto size-14 text-sky-brand" /> : <XCircle className="mx-auto size-14 text-alert" />}
        <h1 className="mt-3 font-display text-3xl font-bold uppercase">
          {paid ? "¡Gracias por tu compra!" : pending ? (lastPay?.status === "PENDING" ? "Esperando tu pago" : "Pedido pendiente de pago") : o.status === "REFUNDED" ? "Pedido reembolsado" : "Pedido cancelado"}
        </h1>
        <p className="mt-1 font-mono text-sm">Pedido {o.number}</p>
        <p className="mt-3 text-sm text-muted">
          {paid && "Recibimos tu pago. Te avisaremos cuando enviemos tu paquete."}
          {pending && lastPay?.status === "PENDING" && "Tu pago (OXXO o transferencia) está en proceso. En cuanto Mercado Pago lo confirme, preparamos tu pedido."}
          {pending && lastPay?.status !== "PENDING" && (lastPay?.status === "REJECTED" ? "El pago fue rechazado. Puedes intentar con otro medio." : "Aún no registramos tu pago.")}
          {pending && o.reservedUntil && ` Tu mercancía está apartada hasta el ${o.reservedUntil.toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" })}.`}
          {o.status === "CANCELLED" && (o.notes ?? "")}
        </p>
        {pending && <OrderActions orderId={o.id} canPay={canPay} />}
      </div>

      {devolucion && <p role="status" className="mt-6 rounded-xl bg-brand-50 p-4 text-sm text-brand-700">Recibimos tu solicitud. Te escribimos por correo con los siguientes pasos.</p>}
      {o.returns.length > 0 && (
        <section className="mt-6 rounded-2xl border border-line p-5 text-sm">
          <h2 className="font-semibold">Devoluciones y garantías</h2>
          {o.returns.map((r) => (
            <div key={r.id} className="mt-2">
              <p>{r.kind === "WARRANTY" ? "Garantía" : "Devolución"} del {r.createdAt.toLocaleDateString("es-MX", { dateStyle: "medium" })}: <strong>{RETURN_STATUS_ES[r.status] ?? r.status}</strong></p>
              {r.adminNote && <p className="text-muted">{r.adminNote}</p>}
            </div>
          ))}
        </section>
      )}
      {paid && <InvoiceBox orderId={o.id} email={o.email} invoice={o.invoice} />}
      {["SHIPPED", "DELIVERED", "COMPLETED"].includes(o.status) && (
        <p className="mt-4 text-center text-sm">
          ¿Algún problema con tu pieza? <Link href={`/pedido/${o.id}/devolucion`} className="font-semibold text-sky-brand underline">Solicitar devolución o garantía</Link>
        </p>
      )}

      {tracked.length > 0 && (
        <section className="mt-6 rounded-2xl border border-line p-5">
          <h2 className="font-semibold">Rastreo</h2>
          {tracked.map((s) => (
            <div key={s.id} className="mt-3 text-sm">
              <p>
                <strong>{s.carrier?.name ?? s.service ?? "Paquetería"}</strong> · Guía <span className="font-mono">{s.trackingNumber}</span> ·{" "}
                {TRACK_CUSTOMER[s.status] ?? "En camino"}
              </p>
              {s.events.length > 0 && (
                <ol className="mt-2 space-y-1 border-l-2 border-line pl-3 text-muted">
                  {s.events.map((e) => (
                    <li key={e.id}>{e.occurredAt.toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" })} · {e.description}{e.location && ` (${e.location})`}</li>
                  ))}
                </ol>
              )}
            </div>
          ))}
        </section>
      )}

      <section className="mt-6 rounded-2xl border border-line p-5">
        <h2 className="font-semibold">Resumen</h2>
        <ul className="mt-2 divide-y divide-line text-sm">
          {o.items.map((i) => (
            <li key={i.id} className="flex justify-between py-2"><span>{i.quantity} × {i.titleSnapshot} <span className="text-muted">({i.skuSnapshot})</span></span><span className="tabular-nums">{formatMXN(Number(i.unitPrice) * i.quantity)}</span></li>
          ))}
        </ul>
        <dl className="mt-2 space-y-1 border-t border-line pt-2 text-sm">
          {Number(o.discount) > 0 && <div className="flex justify-between text-brand-700"><dt>Descuento</dt><dd className="tabular-nums">−{formatMXN(Number(o.discount))}</dd></div>}
          <div className="flex justify-between"><dt>Envío ({o.shippingMethod === "pickup" ? "recoger en tienda" : "a domicilio"})</dt><dd className="tabular-nums">{Number(o.shippingTotal) ? formatMXN(Number(o.shippingTotal)) : "Gratis"}</dd></div>
          <div className="flex justify-between font-bold"><dt>Total</dt><dd className="tabular-nums">{formatMXN(Number(o.total))}</dd></div>
          {lastPay && <div className="flex justify-between text-muted"><dt>Pago</dt><dd>{PAY_ES[lastPay.status]} · {lastPay.method}</dd></div>}
        </dl>
      </section>
      <p className="mt-6 text-center text-sm"><Link href="/cuenta/pedidos" className="text-sky-brand underline">Ver todos mis pedidos</Link></p>
    </div>
  );
}
