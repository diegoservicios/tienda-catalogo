import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { formatMXN } from "@/lib/format";
import { mpConfigured } from "@/modules/payments/mercadopago";
import { adminCancelUnpaidAction, adminSetStatusAction, adminSyncPaymentAction, adminTrackingAction } from "@/modules/orders/actions";
import { Card, PageTitle, Pill } from "../../ui";
import { ORDER_STATUS } from "../labels";
import { aeConnected } from "@/modules/aliexpress/fulfill";
import { AliExpressBox } from "./AliExpressBox";
import { SkydropxBox } from "./SkydropxBox";
import { getSkydropxSettings } from "@/lib/settings";
import * as sky from "@/modules/shipping/skydropx";
import { getCompany } from "@/lib/settings";
import { siteUrl } from "@/lib/site";
import { customerMessage, firstName } from "@/modules/orders/notify";
import { customerWhatsapp, whatsappUrl } from "@/modules/quotes/message";
import { loadSaleRow } from "@/modules/reports/sales";
import { ReturnsBox } from "./ReturnsBox";
import { requireStaff } from "@/lib/auth";

const PAY_TONE: Record<string, "brand" | "sky" | "alert" | "muted"> = { APPROVED: "brand", PENDING: "sky", REJECTED: "alert", CANCELLED: "muted", REFUNDED: "alert", CHARGED_BACK: "alert" };
const btn = "rounded-lg border border-line bg-white px-3 py-1.5 text-sm font-semibold hover:bg-surface";

export default async function PedidoAdmin({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();
  const { id } = await params;
  const o = await db.order.findUnique({
    where: { id },
    include: {
      user: { select: { name: true, email: true } },
      items: true,
      payments: { orderBy: { createdAt: "desc" } },
      fulfillments: {
        include: { items: true, shipments: { orderBy: { createdAt: "asc" }, include: { events: { orderBy: { occurredAt: "desc" } } } }, location: true, supplierOrder: true },
      },
      returns: { include: { items: { include: { orderItem: true } } }, orderBy: { createdAt: "desc" } },
    },
  });
  if (!o) notFound();
  const skyOn = sky.skyConfigured() && !!(await getSkydropxSettings()).origin;
  const paidLike = ["PAID", "PROCESSING", "PARTIALLY_SHIPPED"].includes(o.status);
  const aeOn = o.fulfillments.some((f) => f.origin === "ALIEXPRESS") && (await aeConnected());
  const addr = o.shippingAddress as Record<string, string | null | boolean>;
  const st = ORDER_STATUS[o.status];
  const next = ({ PAID: ["PROCESSING"], PROCESSING: [], SHIPPED: ["DELIVERED"], PARTIALLY_SHIPPED: [], DELIVERED: ["COMPLETED"] } as Record<string, string[]>)[o.status] ?? [];
  const company = await getCompany();
  const phone = typeof addr.phone === "string" ? addr.phone : null;
  const tracking = o.fulfillments.flatMap((f) => f.shipments).find((s) => s.trackingNumber && s.status !== "CANCELLED");
  const waText = customerMessage({
    number: o.number,
    status: o.status,
    firstName: firstName(typeof addr.recipient === "string" ? addr.recipient : o.user?.name),
    link: `${siteUrl()}/pedido/${o.id}`,
    tracking: tracking?.trackingNumber ? { number: tracking.trackingNumber, carrier: tracking.service } : null,
    storeName: company.name,
    imported: o.fulfillments.some((f) => f.origin === "ALIEXPRESS"),
  });
  const sale = await loadSaleRow(o.id);
  const pr = sale?.profit;

  return (
    <>
      <Link href="/admin/pedidos" className="text-sm text-muted hover:underline">← Pedidos</Link>
      <PageTitle title={`Pedido ${o.number}`}>
        <Pill tone={st.tone}>{st.label}</Pill>
      </PageTitle>
      {o.notes && <p className="mb-4 rounded-lg bg-alert-50 px-4 py-2 text-sm text-alert">{o.notes}</p>}

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          {o.fulfillments.map((f, idx) => (
            <Card key={f.id} title={`Paquete ${idx + 1} · ${f.origin === "ALIEXPRESS" ? "AliExpress" : f.location?.name ?? "Almacén"} · ${f.status}`}>
              <table className="w-full text-sm">
                <tbody className="divide-y divide-line">
                  {f.items.map((i) => (
                    <tr key={i.id}>
                      <td className="py-2">{i.quantity} ×</td>
                      <td className="py-2">{i.titleSnapshot}<span className="block font-mono text-xs text-muted">{i.skuSnapshot}</span></td>
                      <td className="py-2 text-right tabular-nums">{formatMXN(Number(i.unitPrice) * i.quantity)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {f.shipments.filter((s) => s.provider !== "skydropx" && s.trackingNumber).map((s) => (
                <p key={s.id} className="mt-2 rounded bg-surface px-3 py-1.5 text-sm">Guía: <strong>{s.trackingNumber}</strong> {s.service && `· ${s.service}`}</p>
              ))}
              {f.origin !== "ALIEXPRESS" && o.shippingMethod !== "pickup" && o.status !== "PENDING_PAYMENT" && o.status !== "CANCELLED" && (
                <SkydropxBox fulfillmentId={f.id} paid={paidLike} configured={skyOn} shipments={f.shipments} />
              )}
              {f.origin === "ALIEXPRESS" && f.status !== "SHIPPED" && f.status !== "DELIVERED" && (
                <AliExpressBox
                  fulfillmentId={f.id}
                  paid={["PAID", "PROCESSING", "PARTIALLY_SHIPPED"].includes(o.status)}
                  connected={aeOn}
                  estimatedCost={f.items.reduce((n, i) => n + Number(i.unitCost ?? 0) * i.quantity, 0)}
                  supplierOrder={f.supplierOrder}
                />
              )}
              {f.origin !== "ALIEXPRESS" && ["PAID", "PROCESSING", "PARTIALLY_SHIPPED"].includes(o.status) && f.status !== "SHIPPED" && o.shippingMethod !== "pickup" && (
                <form action={adminTrackingAction} className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="w-full text-xs text-muted">¿Lo enviaste por fuera de Skydropx? Registra la guía a mano:</span>
                  <input type="hidden" name="fulfillmentId" value={f.id} />
                  <input name="carrier" placeholder="Paquetería (ej. Estafeta)" className="rounded-lg border border-line px-3 py-1.5 text-sm" />
                  <input name="tracking" required placeholder="Número de guía" className="rounded-lg border border-line px-3 py-1.5 text-sm" />
                  <button className={btn}>Marcar enviado</button>
                </form>
              )}
            </Card>
          ))}

          <Card title="Pagos (Mercado Pago)">
            {o.payments.length ? (
              <table className="w-full text-sm">
                <thead className="text-left text-xs uppercase text-muted"><tr><th className="py-1">ID</th><th>Estado</th><th>Medio</th><th className="text-right">Monto</th><th className="text-right">Fecha</th></tr></thead>
                <tbody className="divide-y divide-line">
                  {o.payments.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2 font-mono text-xs">{p.providerPaymentId}</td>
                      <td><Pill tone={PAY_TONE[p.status]}>{p.status}</Pill></td>
                      <td>{p.method}</td>
                      <td className="text-right tabular-nums">{formatMXN(Number(p.amount))}</td>
                      <td className="text-right text-muted">{p.updatedAt.toLocaleString("es-MX", { dateStyle: "short", timeStyle: "short" })}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="text-sm text-muted">Sin pagos registrados.</p>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              {mpConfigured() && <form action={adminSyncPaymentAction}><input type="hidden" name="orderId" value={o.id} /><button className={btn}>Consultar en Mercado Pago</button></form>}
              {o.status === "PENDING_PAYMENT" && (
                <form action={adminCancelUnpaidAction}><input type="hidden" name="orderId" value={o.id} /><button className={`${btn} text-alert`}>Cancelar y liberar mercancía</button></form>
              )}
            </div>
            <p className="mt-2 text-xs text-muted">Los reembolsos se hacen desde tu cuenta de Mercado Pago; aquí se reflejan al consultar.</p>
          </Card>
        </div>

        <div className="space-y-6">
          <Card title="Resumen">
            <dl className="space-y-1 text-sm">
              <div className="flex justify-between"><dt>Subtotal</dt><dd className="tabular-nums">{formatMXN(Number(o.subtotal))}</dd></div>
              {Number(o.discount) > 0 && <div className="flex justify-between text-brand-700"><dt>Descuento{sale?.coupon ? ` (cupón ${sale.coupon})` : ""}</dt><dd className="tabular-nums">−{formatMXN(Number(o.discount))}</dd></div>}
              <div className="flex justify-between"><dt>Envío</dt><dd className="tabular-nums">{formatMXN(Number(o.shippingTotal))}</dd></div>
              <div className="flex justify-between font-bold"><dt>Total</dt><dd className="tabular-nums">{formatMXN(Number(o.total))}</dd></div>
              <div className="flex justify-between text-muted"><dt>IVA incluido</dt><dd className="tabular-nums">{formatMXN(Number(o.tax))}</dd></div>
            </dl>
            {pr && (
              <dl className="mt-3 space-y-1 rounded-xl bg-surface p-3 text-sm">
                <p className="mb-1 font-semibold">Ganancia real{pr.estimated ? " (aproximada)" : ""}</p>
                <div className="flex justify-between text-muted"><dt>Comisión Mercado Pago{pr.feeEstimated ? " (estimada)" : ""}</dt><dd className="tabular-nums">−{formatMXN(pr.fee)}</dd></div>
                <div className="flex justify-between text-muted"><dt>Costo de las piezas</dt><dd className="tabular-nums">−{formatMXN(pr.productCost)}</dd></div>
                <div className="flex justify-between text-muted"><dt>Envío que pagas</dt><dd className="tabular-nums">−{formatMXN(pr.shippingCost)}</dd></div>
                {pr.refunds > 0 && <div className="flex justify-between text-alert"><dt>Reembolsos</dt><dd className="tabular-nums">−{formatMXN(pr.refunds)}</dd></div>}
                <div className={`flex justify-between border-t border-line pt-1 font-bold ${pr.profit < 0 ? "text-alert" : "text-brand-700"}`}>
                  <dt>Te queda</dt>
                  <dd className="tabular-nums">{formatMXN(pr.profit)}{pr.margin != null && ` · ${pr.margin}%`}</dd>
                </div>
                {pr.missingCost > 0 && <p className="text-xs text-alert">{pr.missingCost} pieza(s) sin costo capturado: la ganancia sale más alta de lo real.</p>}
              </dl>
            )}
            <p className="mt-3 text-xs text-muted">
              Creado {o.createdAt.toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" })}
              {o.paidAt && ` · Pagado ${o.paidAt.toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" })}`}
              {o.status === "PENDING_PAYMENT" && o.reservedUntil && ` · Apartado hasta ${o.reservedUntil.toLocaleString("es-MX", { dateStyle: "short", timeStyle: "short" })}`}
            </p>
            {next.length > 0 && (
              <form action={adminSetStatusAction} className="mt-3 flex gap-2">
                <input type="hidden" name="orderId" value={o.id} />
                {next.map((s) => <button key={s} name="status" value={s} className={btn}>Marcar: {ORDER_STATUS[s].label}</button>)}
              </form>
            )}
            {o.shippingMethod === "pickup" && ["PAID", "PROCESSING"].includes(o.status) && (
              <form action={adminSetStatusAction} className="mt-2"><input type="hidden" name="orderId" value={o.id} /><button name="status" value="DELIVERED" className={btn}>Entregado en tienda</button></form>
            )}
          </Card>
          <Card title="Cliente">
            <p className="text-sm font-semibold">{o.user?.name ?? "—"}</p>
            <p className="text-sm">{o.email}</p>
            {phone && waText ? (
              <a
                href={whatsappUrl(customerWhatsapp(phone), waText)}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex items-center gap-2 rounded-lg bg-[#25D366] px-3 py-2 text-sm font-semibold text-white hover:brightness-95"
              >
                Avisar por WhatsApp
              </a>
            ) : null}
            {phone && waText && <p className="mt-1 text-xs text-muted">Abre WhatsApp con el mensaje de “{ORDER_STATUS[o.status]?.label ?? o.status}” ya escrito; revísalo y envíalo.</p>}
          </Card>
          <Card title={o.shippingMethod === "pickup" ? "Recoge en tienda" : "Enviar a"}>
            {addr.pickup ? (
              <p className="text-sm">El cliente recogerá en tienda.</p>
            ) : (
              <address className="text-sm not-italic">
                {addr.recipient}<br />
                {addr.street} {addr.extNumber}{addr.intNumber ? ` int. ${addr.intNumber}` : ""}<br />
                {addr.neighborhood}, C.P. {addr.postalCode}<br />
                {addr.city}, {addr.state}<br />
                Tel. {addr.phone}
                {addr.references && <><br /><span className="text-muted">{addr.references}</span></>}
              </address>
            )}
          </Card>
          <ReturnsBox returns={o.returns} />
        </div>
      </div>
    </>
  );
}
