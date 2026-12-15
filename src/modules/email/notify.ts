import "server-only";
import { db } from "@/lib/db";
import { getCompany } from "@/lib/settings";
import { siteUrl } from "@/lib/site";
import { firstName } from "@/modules/orders/notify";
import { emailConfigured, sendOnce } from "./send";
import {
  backInStockEmail,
  lowStockEmail,
  orderDeliveredEmail,
  orderPaidEmail,
  orderShippedEmail,
  paymentReminderEmail,
  returnUpdateEmail,
  type OrderEmailData,
} from "./templates";

/** Correos automáticos a clientes y al dueño. Todos son idempotentes (ver sendOnce). */

const RECENT_MS = 3 * 24 * 3600_000; // no se mandan avisos de pedidos viejos (p. ej. al activar los correos)
const REMINDER_AFTER_MS = 20 * 60_000; // recordatorio de pago a los 20 minutos

async function orderData(orderId: string) {
  const o = await db.order.findUnique({
    where: { id: orderId },
    include: { items: true, fulfillments: { include: { shipments: { include: { carrier: true } } } } },
  });
  if (!o) return null;
  const company = await getCompany();
  const addr = o.shippingAddress as { recipient?: string } | null;
  const data: OrderEmailData = {
    store: company.name,
    number: o.number,
    firstName: firstName(addr?.recipient),
    link: `${siteUrl()}/pedido/${o.id}`,
    items: o.items.map((i) => ({ title: i.titleSnapshot, qty: i.quantity, price: Number(i.unitPrice) })),
    subtotal: Number(o.subtotal),
    discount: Number(o.discount),
    shipping: Number(o.shippingTotal),
    total: Number(o.total),
    imported: o.items.some((i) => i.origin === "ALIEXPRESS"),
    tracking: o.fulfillments.flatMap((f) => f.shipments.filter((s) => s.trackingNumber && s.status !== "CANCELLED").map((s) => ({ number: s.trackingNumber!, carrier: s.carrier?.name ?? s.service }))),
  };
  return { o, data };
}

/** Revisa el estado del pedido y manda el aviso que corresponda (pago recibido, enviado, entregado) */
export async function sendOrderEmails(orderId: string) {
  if (!emailConfigured()) return;
  const r = await orderData(orderId);
  if (!r) return;
  const { o, data } = r;
  const recent = (d: Date | null) => !!d && Date.now() - d.getTime() < RECENT_MS;
  const paidStates = ["PAID", "PROCESSING", "PARTIALLY_SHIPPED", "SHIPPED", "DELIVERED", "COMPLETED"];

  if (paidStates.includes(o.status) && recent(o.paidAt)) {
    await sendOnce("order-paid", o.id, o.email, () => orderPaidEmail(data));
  }
  if (!recent(o.updatedAt)) return;
  if (o.status === "PARTIALLY_SHIPPED") await sendOnce("order-shipped-partial", o.id, o.email, () => orderShippedEmail(data, true));
  if (o.status === "SHIPPED") await sendOnce("order-shipped", o.id, o.email, () => orderShippedEmail(data));
  if (o.status === "DELIVERED" || o.status === "COMPLETED") {
    await sendOnce("order-delivered", o.id, o.email, () => orderDeliveredEmail(data, `${siteUrl()}/cuenta/pedidos`));
  }
}

/** Igual que sendOrderEmails pero sin romper el flujo que lo llama si algo falla */
export const sendOrderEmailsSafe = (orderId: string) => sendOrderEmails(orderId).catch((e) => console.error("[email] pedido", orderId, e));

/** Recordatorio a quien dejó su pedido sin pagar (una vez, mientras la mercancía sigue apartada) */
export async function sendPaymentReminders(limit = 20) {
  if (!emailConfigured()) return 0;
  const now = Date.now();
  const orders = await db.order.findMany({
    where: {
      status: "PENDING_PAYMENT",
      stockReleasedAt: null,
      createdAt: { lt: new Date(now - REMINDER_AFTER_MS), gt: new Date(now - RECENT_MS) },
      reservedUntil: { gt: new Date(now) },
    },
    select: { id: true, email: true, reservedUntil: true },
    take: limit,
  });
  let sent = 0;
  for (const o of orders) {
    const r = await orderData(o.id);
    if (r && (await sendOnce("payment-reminder", o.id, o.email, () => paymentReminderEmail(r.data, o.reservedUntil)))) sent++;
  }
  return sent;
}

/** "Avísame cuando haya existencia": manda el aviso a quien lo pidió para piezas que ya tienen existencia */
export async function notifyBackInStock(limit = 50) {
  const alerts = await db.stockAlert.findMany({
    where: { notifiedAt: null, variant: { isActive: true, product: { status: "ACTIVE" } } },
    include: {
      variant: {
        include: {
          inventory: true,
          listings: { where: { channel: "ALIEXPRESS" }, select: { lastStock: true } },
          product: { select: { title: true, slug: true, origin: true } },
        },
      },
    },
    take: limit,
    orderBy: { createdAt: "asc" },
  });
  if (!alerts.length || !emailConfigured()) return 0;
  const company = await getCompany();
  let sent = 0;
  for (const a of alerts) {
    const v = a.variant;
    const available = v.product.origin === "ALIEXPRESS" ? (v.listings[0]?.lastStock ?? 0) : v.inventory.reduce((n, l) => n + Math.max(0, l.onHand - l.reserved), 0);
    if (available <= 0) continue;
    const title = v.title ? `${v.product.title} – ${v.title}` : v.product.title;
    const ok = await sendOnce("back-in-stock", a.id, a.email, () =>
      backInStockEmail({ store: company.name, title, url: `${siteUrl()}/producto/${v.product.slug}`, price: Number(v.price) }),
    );
    if (ok) {
      sent++;
      await db.stockAlert.update({ where: { id: a.id }, data: { notifiedAt: new Date() } });
    }
  }
  return sent;
}

export const notifyBackInStockSafe = () => notifyBackInStock().catch((e) => console.error("[email] existencia", e));

/** Correo para el dueño: ADMIN_ALERT_EMAIL o el correo de la empresa capturado en Configuración */
export async function adminEmail() {
  return process.env.ADMIN_ALERT_EMAIL?.trim() || (await getCompany()).email || null;
}

/** Tras una venta: avisa al dueño qué piezas quedaron en existencia baja (una vez al día por pieza) */
export async function notifyLowStock(orderId: string) {
  if (!emailConfigured()) return;
  const to = await adminEmail();
  if (!to) return;
  const items = await db.orderItem.findMany({
    where: { orderId, origin: { not: "ALIEXPRESS" } },
    select: { variantId: true, skuSnapshot: true, titleSnapshot: true, variant: { select: { inventory: true } } },
  });
  const low = items
    .map((i) => {
      const lvl = i.variant.inventory[0];
      return lvl ? { variantId: i.variantId, title: i.titleSnapshot, sku: i.skuSnapshot, available: lvl.onHand - lvl.reserved, threshold: lvl.lowStockThreshold } : null;
    })
    .filter((x): x is NonNullable<typeof x> => !!x && x.available <= x.threshold);
  if (!low.length) return;
  const day = new Date().toISOString().slice(0, 10);
  const company = await getCompany();
  await sendOnce("low-stock", `${orderId}:${day}`, to, () => lowStockEmail({ store: company.name, rows: low, url: `${siteUrl()}/admin/inventario` }));
}

export async function sendReturnUpdate(returnId: string) {
  if (!emailConfigured()) return;
  const r = await db.return.findUnique({ where: { id: returnId }, include: { order: { select: { id: true, number: true, email: true } } } });
  if (!r) return;
  const company = await getCompany();
  await sendOnce(`return-${r.status.toLowerCase()}`, r.id, r.order.email, () =>
    returnUpdateEmail({ store: company.name, number: r.order.number, status: r.status, note: r.adminNote, link: `${siteUrl()}/pedido/${r.order.id}`, kind: r.kind }),
  );
}

/** Barrido periódico (cron): reintenta avisos pendientes de pedidos recientes, recordatorios y existencias */
export async function sendPendingEmails() {
  if (!emailConfigured()) return { configured: false };
  const since = new Date(Date.now() - RECENT_MS);
  const orders = await db.order.findMany({
    where: { updatedAt: { gt: since }, status: { in: ["PAID", "PROCESSING", "PARTIALLY_SHIPPED", "SHIPPED", "DELIVERED", "COMPLETED"] } },
    select: { id: true },
    take: 50,
    orderBy: { updatedAt: "desc" },
  });
  for (const o of orders) await sendOrderEmailsSafe(o.id);
  const reminders = await sendPaymentReminders();
  const restock = await notifyBackInStock();
  return { configured: true, pedidos: orders.length, recordatorios: reminders, existencia: restock };
}
