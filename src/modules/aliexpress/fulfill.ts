import "server-only";
import { sendOrderEmailsSafe } from "@/modules/email/notify";
import { db } from "@/lib/db";
import { getAliExpressSettings } from "@/lib/settings";
import { aeConfig, getAccount } from "./client";
import { getOrder, getProduct, getTracking, placeOrder } from "./api";
import { aeShippingCharge, type AeShipCharge } from "./shipping";

export const aeConnected = async () => !!aeConfig() && (await getAccount())?.status === "CONNECTED";

/**
 * Antes de cobrar: confirma con AliExpress que hay existencia y que el costo no se disparó.
 * Si AliExpress no está conectado se usa la última existencia guardada.
 */
export async function checkAliExpressLines(lines: { variantId: string; title: string; qty: number }[]) {
  if (!lines.length) return;
  const listings = await db.externalListing.findMany({
    where: { channel: "ALIEXPRESS", variantId: { in: lines.map((l) => l.variantId) } },
    include: { variant: { include: { supplierOffers: true } } },
  });
  const live = await aeConnected();
  const cache = new Map<string, Awaited<ReturnType<typeof getProduct>> | null>();
  for (const l of lines) {
    const li = listings.find((x) => x.variantId === l.variantId);
    if (!li) throw new Error(`“${l.title}” no está disponible por ahora.`);
    let stock = li.lastStock ?? 0;
    if (live) {
      if (!cache.has(li.externalId)) cache.set(li.externalId, await getProduct(li.externalId).catch(() => null));
      const p = cache.get(li.externalId);
      const s = p?.skus.find((x) => x.skuId === li.externalVariantId);
      if (p) {
        stock = s && p.status === "onSelling" ? s.stock : 0;
        const offer = li.variant.supplierOffers[0];
        if (s && offer && s.price > Number(offer.cost) * (1 + Number(offer.maxCostIncreasePercent) / 100)) {
          throw new Error(`El precio del proveedor de “${l.title}” cambió. Escríbenos y te confirmamos el precio.`);
        }
        await db.externalListing.update({ where: { id: li.id }, data: { lastStock: stock, lastSyncedAt: new Date() } });
      }
    }
    if (stock < l.qty) throw new Error(`“${l.title}” solo tiene ${stock} disponible(s) con el proveedor.`);
  }
}

/** Envío internacional de las líneas de AliExpress (tarifa guardada del proveedor + recargo de envío). */
export async function aeShippingFor(lines: { variantId: string; qty: number }[]): Promise<AeShipCharge> {
  if (!lines.length) return { price: 0, minDays: null, maxDays: null };
  const [offers, settings] = await Promise.all([
    db.supplierOffer.findMany({ where: { variantId: { in: lines.map((l) => l.variantId) } } }),
    getAliExpressSettings(),
  ]);
  return aeShippingCharge(
    lines.map((l) => {
      const o = offers.find((x) => x.variantId === l.variantId);
      return {
        qty: l.qty,
        shippingCost: o ? Number(o.shippingCost) : 0,
        estDaysMin: o?.estDaysMin ?? null,
        estDaysMax: o?.estDaysMax ?? null,
        shippingSeparate: o?.shippingSeparate ?? false,
      };
    }),
    settings.shippingMarkupPercent,
  );
}

// ───────────── Surtir pedidos ─────────────

async function supplierId() {
  const s = await db.supplier.findFirst({ where: { type: "ALIEXPRESS" } });
  return (s ?? (await db.supplier.create({ data: { type: "ALIEXPRESS", name: "AliExpress" } }))).id;
}

/**
 * Crea el pedido en AliExpress para un paquete pagado. Lo dispara una persona desde el panel (nunca solo).
 * El pedido queda SIN pagar en AliExpress: el dueño lo paga en su cuenta (app o web).
 */
export async function placeSupplierOrder(fulfillmentId: string, userId: string) {
  const f = await db.fulfillmentOrder.findUniqueOrThrow({ where: { id: fulfillmentId }, include: { order: true, items: true, supplierOrder: true } });
  if (f.origin !== "ALIEXPRESS") throw new Error("Este paquete no es de AliExpress.");
  if (!["PAID", "PROCESSING", "PARTIALLY_SHIPPED"].includes(f.order.status)) throw new Error("El pedido del cliente aún no está pagado.");
  if (f.supplierOrder?.externalOrderId) throw new Error("Este paquete ya tiene pedido en AliExpress.");
  if (!(await aeConnected())) throw new Error("AliExpress no está conectado.");
  const a = f.order.shippingAddress as Record<string, string | null | boolean>;
  if (a.pickup) throw new Error("El cliente eligió recoger en tienda: haz este pedido a mano en AliExpress con la dirección de tu tienda y registra el número abajo.");

  const listings = await db.externalListing.findMany({ where: { channel: "ALIEXPRESS", variantId: { in: f.items.map((i) => i.variantId) } } });
  const items = f.items.map((i) => {
    const l = listings.find((x) => x.variantId === i.variantId);
    if (!l) throw new Error(`Sin enlace a AliExpress para ${i.skuSnapshot}.`);
    const raw = (l.raw ?? {}) as { skuAttr?: string; logistics?: string };
    return { productId: l.externalId, skuAttr: raw.skuAttr ?? "", quantity: i.quantity, logistics: raw.logistics };
  });

  // Candado: una sola fila por paquete (fulfillmentOrderId es único) evita pedidos dobles por doble clic
  const sid = await supplierId();
  const claimed = f.supplierOrder
    ? await db.supplierOrder.updateMany({ where: { id: f.supplierOrder.id, status: { in: ["ERROR"] } }, data: { status: "PLACING", attempts: { increment: 1 } } })
    : await db.supplierOrder.create({ data: { fulfillmentOrderId: f.id, supplierId: sid, status: "PLACING", attempts: 1 } }).then(() => ({ count: 1 })).catch(() => ({ count: 0 }));
  if (!claimed.count) throw new Error("Ya se está creando el pedido en AliExpress.");

  try {
    const ids = await placeOrder({
      outOrderId: f.id,
      address: {
        fullName: String(a.recipient ?? ""),
        phone: String(a.phone ?? ""),
        street: `${a.street ?? ""} ${a.extNumber ?? ""}${a.intNumber ? ` int. ${a.intNumber}` : ""}`.trim(),
        street2: [a.neighborhood, a.references].filter(Boolean).join(" · ").slice(0, 120),
        city: String(a.city ?? ""),
        state: String(a.state ?? ""),
        zip: String(a.postalCode ?? ""),
      },
      items,
      memo: `Pedido ${f.order.number}`,
    });
    const cost = f.items.reduce((n, i) => n + Number(i.unitCost ?? 0) * i.quantity, 0);
    await db.supplierOrder.update({
      where: { fulfillmentOrderId: f.id },
      data: { externalOrderId: ids.join(","), status: "PLACED_UNPAID", needsManualAction: true, costTotal: cost || null, lastError: null },
    });
    await db.fulfillmentOrder.update({ where: { id: f.id }, data: { status: "AWAITING_SUPPLIER" } });
    if (f.order.status === "PAID") await db.order.update({ where: { id: f.orderId }, data: { status: "PROCESSING" } });
    await db.auditLog.create({ data: { userId, action: "aliexpress.order.create", entity: "FulfillmentOrder", entityId: f.id, after: { ids } } });
    return ids;
  } catch (e) {
    await db.supplierOrder.update({ where: { fulfillmentOrderId: f.id }, data: { status: "ERROR", lastError: (e as Error).message.slice(0, 500), needsManualAction: true } });
    await db.fulfillmentOrder.update({ where: { id: f.id }, data: { status: "NEEDS_MANUAL_ACTION" } });
    throw e;
  }
}

/** Si hiciste el pedido a mano en AliExpress, registra aquí su número para seguir el rastreo */
export async function linkManualOrder(fulfillmentId: string, aeOrderId: string, userId: string) {
  const id = aeOrderId.replace(/\D/g, "");
  if (id.length < 8) throw new Error("Número de pedido de AliExpress no válido.");
  const sid = await supplierId();
  await db.supplierOrder.upsert({
    where: { fulfillmentOrderId: fulfillmentId },
    update: { externalOrderId: id, status: "PLACED_MANUAL", needsManualAction: false, lastError: null },
    create: { fulfillmentOrderId: fulfillmentId, supplierId: sid, externalOrderId: id, status: "PLACED_MANUAL" },
  });
  await db.fulfillmentOrder.update({ where: { id: fulfillmentId }, data: { status: "AWAITING_SUPPLIER" } });
  await db.auditLog.create({ data: { userId, action: "aliexpress.order.link", entity: "FulfillmentOrder", entityId: fulfillmentId, after: { id } } });
}

/** Consulta estado y rastreo en AliExpress; registra guías y marca enviado */
export async function refreshSupplierOrder(fulfillmentId: string) {
  const so = await db.supplierOrder.findUniqueOrThrow({ where: { fulfillmentOrderId: fulfillmentId }, include: { fulfillment: true } });
  if (!so.externalOrderId) throw new Error("Sin pedido de AliExpress.");
  let shipped = false;
  const statuses: string[] = [];
  for (const id of so.externalOrderId.split(",")) {
    const o = await getOrder(id);
    statuses.push(o.orderStatus);
    const tracks = await getTracking(id).catch(() => []);
    const all = tracks.length ? tracks : o.tracking.map((t) => ({ number: t.number, carrier: t.service, events: [] as { at: Date; description: string }[] }));
    for (const t of all) {
      shipped = true;
      const existing = await db.shipment.findFirst({ where: { fulfillmentOrderId: fulfillmentId, trackingNumber: t.number } });
      const s = existing ?? (await db.shipment.create({ data: { fulfillmentOrderId: fulfillmentId, provider: "aliexpress", service: t.carrier || null, trackingNumber: t.number, status: "SHIPPED" } }));
      for (const ev of t.events) {
        await db.trackingEvent.upsert({
          where: { shipmentId_status_occurredAt: { shipmentId: s.id, status: ev.description.slice(0, 120), occurredAt: ev.at } },
          update: {},
          create: { shipmentId: s.id, status: ev.description.slice(0, 120), description: ev.description, occurredAt: ev.at },
        });
      }
    }
  }
  // PLACE_ORDER_SUCCESS = creado pero sin pagar; IN_CANCEL = cancelándose
  const unpaid = statuses.some((s) => s === "PLACE_ORDER_SUCCESS" || s === "IN_CANCEL");
  await db.supplierOrder.update({
    where: { id: so.id },
    data: { status: statuses.join(",").slice(0, 120) || so.status, needsManualAction: unpaid },
  });
  if (shipped && so.fulfillment.status !== "SHIPPED" && so.fulfillment.status !== "DELIVERED") {
    await db.fulfillmentOrder.update({ where: { id: fulfillmentId }, data: { status: "SHIPPED" } });
    const pending = await db.fulfillmentOrder.count({ where: { orderId: so.fulfillment.orderId, status: { notIn: ["SHIPPED", "DELIVERED", "CANCELLED"] } } });
    await db.order.update({ where: { id: so.fulfillment.orderId }, data: { status: pending ? "PARTIALLY_SHIPPED" : "SHIPPED" } });
    await sendOrderEmailsSafe(so.fulfillment.orderId);
  }
  return { statuses, shipped };
}
