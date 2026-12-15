import "server-only";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { getShipping } from "@/lib/settings";
import { createPreference, mpConfigured, searchPayments, getPayment, type MpPayment } from "@/modules/payments/mercadopago";
import { aeShippingFor, checkAliExpressLines } from "@/modules/aliexpress/fulfill";
import { resolveQuotedRate, serviceLabel } from "@/modules/shipping/service";
import type { Prisma, PaymentStatus } from "@/generated/prisma/client";

/**
 * Pedidos: el servidor es la única fuente de precios y existencias.
 * Flujo: crear pedido → apartar stock (reserved) → pagar en Mercado Pago →
 *   aprobado: descontar definitivamente (SALE_WEB)  ·  vencido/cancelado: liberar apartado.
 */

export class CheckoutError extends Error {}

type Tx = Prisma.TransactionClient;
const round2 = (n: number) => Math.round(n * 100) / 100;

function orderNumber() {
  const d = new Date();
  const ymd = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  return `SE-${ymd}-${randomBytes(3).toString("hex").toUpperCase()}`;
}

export interface CheckoutInput {
  userId: string;
  email: string;
  name: string;
  lines: { sku: string; qty: number }[];
  addressId: string | null;
  shippingMethod: "flat" | "pickup" | "skydropx";
  quoteId?: string | null; // cotización de Skydropx guardada en el servidor
  rateId?: string | null;
  idempotencyKey: string;
}

export async function quoteShipping(method: "flat" | "pickup", subtotal: number) {
  const s = await getShipping();
  if (method === "pickup") {
    if (!s.pickupEnabled) throw new CheckoutError("Recoger en tienda no está disponible.");
    return 0;
  }
  if (s.flatRate == null) throw new CheckoutError("El envío aún no está configurado. Contáctanos para completar tu compra.");
  if (s.freeOver != null && subtotal >= s.freeOver) return 0;
  return s.flatRate;
}

/** Crea el pedido, aparta existencias y genera el cobro en Mercado Pago. Devuelve la URL de pago. */
export async function createOrder(input: CheckoutInput) {
  if (!mpConfigured()) throw new CheckoutError("Los pagos en línea aún no están activos. Intenta más tarde.");

  // Reintento del mismo checkout (doble clic, recarga): se devuelve el mismo pedido
  const dup = await db.order.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
  if (dup) {
    if (dup.userId !== input.userId) throw new CheckoutError("Solicitud inválida.");
    return { orderId: dup.id, preferenceId: dup.preferenceId };
  }

  await releaseExpiredReservations();

  // Consolidar líneas por SKU
  const qtyBySku = new Map<string, number>();
  for (const l of input.lines) qtyBySku.set(l.sku, (qtyBySku.get(l.sku) ?? 0) + l.qty);
  if (!qtyBySku.size) throw new CheckoutError("Tu carrito está vacío.");

  const variants = await db.variant.findMany({
    where: { sku: { in: [...qtyBySku.keys()] }, isActive: true, product: { status: "ACTIVE" } },
    include: { product: true, inventory: true },
  });
  const missing = [...qtyBySku.keys()].filter((s) => !variants.some((v) => v.sku === s));
  if (missing.length) throw new CheckoutError(`Ya no está disponible: ${missing.join(", ")}. Quítalo del carrito.`);

  let address: Prisma.InputJsonValue = { pickup: true };
  if (input.shippingMethod !== "pickup") {
    const a = input.addressId ? await db.address.findFirst({ where: { id: input.addressId, userId: input.userId } }) : null;
    if (!a) throw new CheckoutError("Elige una dirección de envío.");
    address = {
      recipient: a.recipient, phone: a.phone, street: a.street, extNumber: a.extNumber, intNumber: a.intNumber,
      neighborhood: a.neighborhood, postalCode: a.postalCode, city: a.city, state: a.state, references: a.references,
    };
  }

  const lines = variants.map((v) => ({ v, qty: qtyBySku.get(v.sku)!, price: Number(v.price) }));

  // Productos de AliExpress: se confirma existencia y costo con el proveedor antes de cobrar
  try {
    await checkAliExpressLines(lines.filter((l) => l.v.product.origin === "ALIEXPRESS").map((l) => ({ variantId: l.v.id, title: l.v.product.title, qty: l.qty })));
  } catch (e) {
    throw new CheckoutError((e as Error).message);
  }
  const subtotal = round2(lines.reduce((n, l) => n + l.price * l.qty, 0));
  const ownLines = lines.filter((l) => l.v.product.origin !== "ALIEXPRESS");
  let quoted: Awaited<ReturnType<typeof resolveQuotedRate>> | null = null;
  let ownShipping: number;
  if (input.shippingMethod === "pickup") ownShipping = await quoteShipping("pickup", subtotal);
  else if (!ownLines.length) ownShipping = 0; // sólo AliExpress: no hay paquete propio
  else if (input.shippingMethod === "skydropx") {
    try {
      quoted = await resolveQuotedRate({ userId: input.userId, addressId: input.addressId!, quoteId: input.quoteId, rateId: input.rateId, lines: input.lines });
    } catch (e) {
      throw new CheckoutError((e as Error).message);
    }
    ownShipping = quoted.price;
  } else ownShipping = await quoteShipping("flat", ownLines.reduce((n, l) => n + l.price * l.qty, 0));
  // AliExpress se cobra aparte (también si el cliente recoge en tienda: el proveedor lo envía a la tienda)
  const aeShipping = (await aeShippingFor(lines.filter((l) => l.v.product.origin === "ALIEXPRESS").map((l) => ({ variantId: l.v.id, qty: l.qty })))).price;
  const shipping = round2(ownShipping + aeShipping);
  const total = round2(subtotal + shipping);
  const tax = round2(total - total / 1.16); // IVA incluido en precios
  const s = await getShipping();
  const reservedUntil = new Date(Date.now() + s.reservationMinutes * 60_000);
  const location = await db.location.findFirstOrThrow();

  const order = await db.$transaction(async (tx) => {
    // Apartar existencias de forma atómica: falla si otro cliente ganó la última pieza
    for (const l of lines) {
      if (l.v.product.origin === "ALIEXPRESS") continue; // sin inventario propio: validado arriba con el proveedor
      const lvl = l.v.inventory[0];
      const ok = lvl
        ? await tx.$executeRaw`UPDATE "InventoryLevel" SET "reserved" = "reserved" + ${l.qty}, "updatedAt" = now() WHERE "id" = ${lvl.id} AND "onHand" - "reserved" >= ${l.qty}`
        : 0;
      if (!ok) {
        const avail = lvl ? Math.max(0, lvl.onHand - lvl.reserved) : 0;
        throw new CheckoutError(`“${l.v.product.title}” solo tiene ${avail} disponible(s). Ajusta la cantidad.`);
      }
    }

    const o = await tx.order.create({
      data: {
        number: orderNumber(),
        userId: input.userId,
        email: input.email,
        subtotal, tax, shippingTotal: shipping, total,
        shippingAddress: address,
        shippingMethod: input.shippingMethod,
        idempotencyKey: input.idempotencyKey,
        reservedUntil,
      },
    });
    // Un surtido por origen (almacén / proveedor)
    const origins = [...new Set(lines.map((l) => (l.v.product.origin === "ALIEXPRESS" ? "ALIEXPRESS" : "OWN") as "OWN" | "ALIEXPRESS"))];
    for (const origin of origins) {
      const f = await tx.fulfillmentOrder.create({ data: { orderId: o.id, origin, locationId: origin === "OWN" ? location.id : null, shippingCharge: origin === "OWN" ? ownShipping : aeShipping } });
      await tx.orderItem.createMany({
        data: lines
          .filter((l) => (l.v.product.origin === "ALIEXPRESS" ? "ALIEXPRESS" : "OWN") === origin)
          .map((l) => ({
            orderId: o.id,
            fulfillmentOrderId: f.id,
            variantId: l.v.id,
            titleSnapshot: l.v.title ? `${l.v.product.title} – ${l.v.title}` : l.v.product.title,
            skuSnapshot: l.v.sku,
            origin: l.v.product.origin,
            unitPrice: l.price,
            unitCost: l.v.cost,
            quantity: l.qty,
          })),
      });
      // El servicio de paquetería que eligió y pagó el cliente (la guía se genera desde el panel)
      if (origin === "OWN" && quoted) {
        const carrier = await tx.carrier.upsert({ where: { code: quoted.carrierCode.toLowerCase() }, update: {}, create: { code: quoted.carrierCode.toLowerCase(), name: quoted.carrier } });
        await tx.shipment.create({
          data: {
            fulfillmentOrderId: f.id, provider: "skydropx", status: "QUOTED", carrierId: carrier.id,
            quoteId: quoted.quotationId, rateId: quoted.id, cost: quoted.cost, price: quoted.price,
            service: serviceLabel(quoted), etaDaysMax: quoted.days,
          },
        });
      }
    }
    return o;
  });

  try {
    const pref = await createPreference({
      orderId: order.id,
      orderNumber: order.number,
      email: input.email,
      name: input.name,
      items: lines.map((l) => ({ sku: l.v.sku, title: l.v.title ? `${l.v.product.title} – ${l.v.title}` : l.v.product.title, quantity: l.qty, unitPrice: l.price })),
      shipping,
      expiresAt: reservedUntil,
    });
    await db.order.update({ where: { id: order.id }, data: { preferenceId: pref.id } });
    return { orderId: order.id, preferenceId: pref.id };
  } catch (e) {
    // Sin cobro no hay pedido: se libera lo apartado
    await releaseOrderStock(order.id, "No se pudo generar el cobro");
    throw new CheckoutError(`No se pudo iniciar el pago: ${(e as Error).message}`);
  }
}

/** Regenera el cobro de un pedido pendiente cuyo enlace de pago venció pero aún tiene stock apartado */
export async function renewPreference(orderId: string, userId: string) {
  const o = await db.order.findFirst({ where: { id: orderId, userId, status: "PENDING_PAYMENT", stockReleasedAt: null }, include: { items: true } });
  if (!o) throw new CheckoutError("Este pedido ya no se puede pagar.");
  const s = await getShipping();
  const reservedUntil = new Date(Date.now() + s.reservationMinutes * 60_000);
  const pref = await createPreference({
    orderId: o.id, orderNumber: o.number, email: o.email,
    items: o.items.map((i) => ({ sku: i.skuSnapshot, title: i.titleSnapshot, quantity: i.quantity, unitPrice: Number(i.unitPrice) })),
    shipping: Number(o.shippingTotal),
    expiresAt: reservedUntil,
  });
  await db.order.update({ where: { id: o.id }, data: { preferenceId: pref.id, reservedUntil } });
  return pref.id;
}

// ───────────── Existencias ─────────────

async function releaseInTx(tx: Tx, orderId: string) {
  const claimed = await tx.order.updateMany({ where: { id: orderId, stockReleasedAt: null, stockCommittedAt: null }, data: { stockReleasedAt: new Date() } });
  if (!claimed.count) return false;
  const items = await tx.orderItem.findMany({ where: { orderId, origin: { not: "ALIEXPRESS" } } });
  for (const i of items) {
    await tx.$executeRaw`UPDATE "InventoryLevel" SET "reserved" = GREATEST(0, "reserved" - ${i.quantity}), "updatedAt" = now() WHERE "variantId" = ${i.variantId}`;
  }
  return true;
}

export async function releaseOrderStock(orderId: string, note: string) {
  await db.$transaction(async (tx) => {
    if (await releaseInTx(tx, orderId)) {
      await tx.order.update({ where: { id: orderId }, data: { status: "CANCELLED", notes: note } });
      await tx.fulfillmentOrder.updateMany({ where: { orderId }, data: { status: "CANCELLED" } });
    }
  });
}

/** Pago aprobado: convierte el apartado en venta (una sola vez gracias a stockCommittedAt + índice único del movimiento) */
async function commitStock(orderId: string) {
  return db.$transaction(async (tx) => {
    const o = await tx.order.findUniqueOrThrow({ where: { id: orderId }, include: { items: true } });
    const claimed = await tx.order.updateMany({ where: { id: orderId, stockCommittedAt: null }, data: { stockCommittedAt: new Date() } });
    if (!claimed.count) return { shortage: [] as string[] };
    const wasReleased = !!o.stockReleasedAt;
    const shortage: string[] = [];
    for (const i of o.items) {
      if (i.origin === "ALIEXPRESS") continue;
      const n = wasReleased
        ? await tx.$executeRaw`UPDATE "InventoryLevel" SET "onHand" = "onHand" - ${i.quantity}, "updatedAt" = now() WHERE "variantId" = ${i.variantId} AND "onHand" - "reserved" >= ${i.quantity}`
        : await tx.$executeRaw`UPDATE "InventoryLevel" SET "onHand" = "onHand" - ${i.quantity}, "reserved" = GREATEST(0, "reserved" - ${i.quantity}), "updatedAt" = now() WHERE "variantId" = ${i.variantId}`;
      if (!n) { shortage.push(i.skuSnapshot); continue; }
      await tx.inventoryMovement.create({
        data: { variantId: i.variantId, type: "SALE_WEB", quantity: -i.quantity, refType: "order", refId: o.id, note: `Pedido ${o.number}` },
      });
    }
    return { shortage };
  });
}

/** Libera apartados vencidos (antes revisa si llegó un pago). Se llama al crear pedidos, en el panel y por cron. */
export async function releaseExpiredReservations() {
  const expired = await db.order.findMany({
    where: { status: "PENDING_PAYMENT", reservedUntil: { lt: new Date() }, stockReleasedAt: null, stockCommittedAt: null },
    select: { id: true },
    take: 25,
  });
  for (const o of expired) {
    if (mpConfigured()) {
      try {
        const state = await syncOrderPayments(o.id);
        if (state === "approved" || state === "pending") continue;
      } catch {
        // si Mercado Pago no responde, se intenta en la siguiente pasada
        continue;
      }
    }
    await releaseOrderStock(o.id, "El pago no se recibió a tiempo; se liberó la mercancía apartada.");
  }
  return expired.length;
}

// ───────────── Pagos ─────────────

const MAP: Record<string, PaymentStatus> = {
  approved: "APPROVED", authorized: "PENDING", pending: "PENDING", in_process: "PENDING", in_mediation: "PENDING",
  rejected: "REJECTED", cancelled: "CANCELLED", refunded: "REFUNDED", charged_back: "CHARGED_BACK",
};

/** Registra un pago consultado A Mercado Pago (nunca datos del navegador) y actualiza el pedido */
export async function applyPayment(p: MpPayment): Promise<"approved" | "pending" | "failed" | "ignored"> {
  if (!p.external_reference) return "ignored";
  const order = await db.order.findUnique({ where: { id: p.external_reference } });
  if (!order) return "ignored";
  const status = MAP[p.status] ?? "PENDING";
  const amountOk = p.currency_id === "MXN" && p.transaction_amount + 0.01 >= Number(order.total);

  await db.payment.upsert({
    where: { providerPaymentId: String(p.id) },
    update: { status, amount: p.transaction_amount, method: p.payment_method_id ?? p.payment_type_id, raw: p as unknown as Prisma.InputJsonValue },
    create: { orderId: order.id, provider: "mercadopago", providerPaymentId: String(p.id), status, amount: p.transaction_amount, method: p.payment_method_id ?? p.payment_type_id, raw: p as unknown as Prisma.InputJsonValue },
  });

  if (status === "APPROVED") {
    if (!amountOk) {
      await db.order.update({ where: { id: order.id }, data: { notes: `Pago ${p.id} aprobado por ${p.transaction_amount} ${p.currency_id}, no coincide con el total. Revisar.` } });
      return "pending";
    }
    if (order.status === "PENDING_PAYMENT" || order.status === "CANCELLED") {
      const { shortage } = await commitStock(order.id);
      await db.order.update({
        where: { id: order.id },
        data: {
          status: "PAID",
          paidAt: p.date_approved ? new Date(p.date_approved) : new Date(),
          notes: shortage.length ? `⚠ Pagado después de vencer el apartado y sin existencia de: ${shortage.join(", ")}. Contactar al cliente o reembolsar.` : order.notes,
        },
      });
      await db.fulfillmentOrder.updateMany({ where: { orderId: order.id, status: "CANCELLED" }, data: { status: "PENDING" } });
    }
    return "approved";
  }

  if (status === "PENDING") {
    // OXXO / transferencia: se mantiene apartado hasta que venza la ficha
    if (p.date_of_expiration && order.status === "PENDING_PAYMENT") {
      const exp = new Date(p.date_of_expiration);
      if (!order.reservedUntil || exp > order.reservedUntil) await db.order.update({ where: { id: order.id }, data: { reservedUntil: exp } });
    }
    return "pending";
  }

  if ((status === "REFUNDED" || status === "CHARGED_BACK") && order.status !== "REFUNDED") {
    await db.order.update({ where: { id: order.id }, data: { status: "REFUNDED", notes: `Pago ${p.id}: ${p.status}. Decide si la mercancía regresa a inventario.` } });
  }
  return "failed";
}

/** Consulta a Mercado Pago todos los pagos del pedido. Devuelve el mejor estado. */
export async function syncOrderPayments(orderId: string) {
  const payments = await searchPayments(orderId);
  let best: "approved" | "pending" | "failed" | "none" = "none";
  for (const p of payments.reverse()) {
    const r = await applyPayment(p);
    if (r === "approved") best = "approved";
    else if (r === "pending" && best !== "approved") best = "pending";
    else if (r === "failed" && best === "none") best = "failed";
  }
  return best;
}

export async function syncPaymentById(paymentId: string) {
  return applyPayment(await getPayment(paymentId));
}
