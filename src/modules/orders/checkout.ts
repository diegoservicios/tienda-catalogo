import "server-only";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { getShipping } from "@/lib/settings";
import { createPreference, mpConfigured } from "@/modules/payments/mercadopago";
import { aeShippingFor, checkAliExpressLines } from "@/modules/aliexpress/fulfill";
import { resolveQuotedRate, serviceLabel } from "@/modules/shipping/quote";
import { releaseOrderStock } from "./stock";
import { releaseExpiredReservations } from "./payments";
import { resolveCoupon } from "@/modules/coupons/service";
import { expireOffersSafe } from "@/modules/sales/offers";
import type { Prisma } from "@/generated/prisma/client";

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

interface CheckoutInput {
  userId: string;
  email: string;
  name: string;
  lines: { sku: string; qty: number }[];
  addressId: string | null;
  shippingMethod: "flat" | "pickup" | "skydropx";
  quoteId?: string | null; // cotización de Skydropx guardada en el servidor
  rateId?: string | null;
  idempotencyKey: string;
  couponCode?: string | null;
}

async function quoteShipping(method: "flat" | "pickup", subtotal: number) {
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
  await expireOffersSafe(); // una oferta vencida ya no se cobra con descuento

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
  // Cupón: solo descuenta productos (nunca el envío); se vuelve a validar aquí aunque el navegador ya lo haya mostrado
  let discount = 0;
  let couponId: string | null = null;
  if (input.couponCode?.trim()) {
    const c = await resolveCoupon(input.couponCode, input.userId, subtotal);
    if (!c.ok) throw new CheckoutError(`Cupón: ${c.error}`);
    discount = c.discount;
    couponId = c.couponId ?? null;
  }
  const total = round2(subtotal - discount + shipping);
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
        subtotal, discount, couponId, tax, shippingTotal: shipping, total,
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
      discount,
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
    discount: Number(o.discount),
    expiresAt: reservedUntil,
  });
  await db.order.update({ where: { id: o.id }, data: { preferenceId: pref.id, reservedUntil } });
  return pref.id;
}
