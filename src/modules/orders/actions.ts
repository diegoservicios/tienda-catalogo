"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit, getCurrentUser, requireStaff } from "@/lib/auth";
import { checkoutUrl } from "@/modules/payments/mercadopago";
import { CheckoutError, createOrder, renewPreference } from "./checkout";
import { releaseOrderStock } from "./stock";
import { syncOrderPayments } from "./payments";
import { resolveCoupon } from "@/modules/coupons/service";
import { sendOrderEmailsSafe } from "@/modules/email/notify";
import type { OrderStatus } from "@/generated/prisma/client";

const checkoutSchema = z.object({
  lines: z.array(z.object({ sku: z.string().min(1).max(60), qty: z.number().int().min(1).max(99) })).min(1).max(50),
  addressId: z.string().nullable(),
  shippingMethod: z.enum(["flat", "pickup", "skydropx"]),
  quoteId: z.string().max(40).nullish(),
  rateId: z.string().max(80).nullish(),
  idempotencyKey: z.string().uuid(),
  couponCode: z.string().trim().max(40).nullish(),
});

export async function checkoutAction(input: z.infer<typeof checkoutSchema>): Promise<{ url?: string; preferenceId?: string; orderId?: string; error?: string }> {
  const me = await getCurrentUser();
  if (!me) return { error: "Inicia sesión para continuar." };
  const parsed = checkoutSchema.safeParse(input);
  if (!parsed.success) return { error: "Datos del carrito inválidos. Recarga la página." };
  try {
    const r = await createOrder({ ...parsed.data, userId: me.id, email: me.email, name: me.name ?? "" });
    if (!r.preferenceId) return { orderId: r.orderId, error: "El pedido existe pero no tiene cobro. Revísalo en Mis pedidos." };
    return { url: checkoutUrl(r.preferenceId), preferenceId: r.preferenceId, orderId: r.orderId };
  } catch (e) {
    if (e instanceof CheckoutError) return { error: e.message };
    console.error(e);
    return { error: "No pudimos crear tu pedido. Intenta de nuevo." };
  }
}

/** Vista previa del cupón en el checkout: el subtotal se recalcula con los precios del servidor */
export async function checkCouponAction(input: { code: string; lines: { sku: string; qty: number }[] }): Promise<{ discount?: number; code?: string; error?: string }> {
  const me = await getCurrentUser();
  if (!me) return { error: "Inicia sesión para usar un cupón." };
  const parsed = z.object({ code: z.string().trim().min(1).max(40), lines: checkoutSchema.shape.lines }).safeParse(input);
  if (!parsed.success) return { error: "Escribe un cupón válido." };
  const variants = await db.variant.findMany({ where: { sku: { in: parsed.data.lines.map((l) => l.sku) }, isActive: true }, select: { sku: true, price: true } });
  const subtotal = parsed.data.lines.reduce((n, l) => n + Number(variants.find((v) => v.sku === l.sku)?.price ?? 0) * l.qty, 0);
  const r = await resolveCoupon(parsed.data.code, me.id, Math.round(subtotal * 100) / 100);
  return r.ok ? { discount: r.discount, code: r.code } : { error: r.error };
}

/** Cliente: "Ya pagué / verificar" y "Pagar ahora" en la página del pedido */
export async function verifyMyPaymentAction(orderId: string) {
  const me = await getCurrentUser();
  const o = me ? await db.order.findFirst({ where: { id: orderId, userId: me.id }, select: { id: true } }) : null;
  if (!o) return;
  await syncOrderPayments(o.id).catch(() => null);
  revalidatePath(`/pedido/${o.id}`);
}

export async function payAgainAction(orderId: string): Promise<{ url?: string; preferenceId?: string; error?: string }> {
  const me = await getCurrentUser();
  if (!me) return { error: "Inicia sesión." };
  try {
    const o = await db.order.findFirst({ where: { id: orderId, userId: me.id } });
    if (!o) return { error: "Pedido no encontrado." };
    const fresh = o.reservedUntil && o.reservedUntil > new Date() && o.preferenceId;
    const pref = fresh ? o.preferenceId! : await renewPreference(o.id, me.id);
    return { url: checkoutUrl(pref), preferenceId: pref };
  } catch (e) {
    return { error: e instanceof CheckoutError ? e.message : "No se pudo generar el enlace de pago." };
  }
}

// ───────────── Panel ─────────────

export async function adminSyncPaymentAction(fd: FormData) {
  const me = await requireStaff();
  const id = String(fd.get("orderId"));
  const r = await syncOrderPayments(id);
  await audit(me.id, "order.sync_payment", "Order", id, undefined, { result: r });
  revalidatePath(`/admin/pedidos/${id}`);
}

const NEXT: Partial<Record<OrderStatus, OrderStatus[]>> = {
  PAID: ["PROCESSING", "SHIPPED", "DELIVERED"],
  PROCESSING: ["SHIPPED", "DELIVERED"],
  PARTIALLY_SHIPPED: ["SHIPPED", "DELIVERED"],
  SHIPPED: ["DELIVERED"],
  DELIVERED: ["COMPLETED"],
};

export async function adminSetStatusAction(fd: FormData) {
  const me = await requireStaff();
  const id = String(fd.get("orderId"));
  const to = String(fd.get("status")) as OrderStatus;
  const o = await db.order.findUniqueOrThrow({ where: { id } });
  if (!NEXT[o.status]?.includes(to)) return;
  await db.order.update({ where: { id }, data: { status: to } });
  if (to === "SHIPPED" || to === "DELIVERED") {
    await db.fulfillmentOrder.updateMany({ where: { orderId: id, status: { notIn: ["CANCELLED"] } }, data: { status: to } });
  }
  await audit(me.id, "order.status", "Order", id, { status: o.status }, { status: to });
  await sendOrderEmailsSafe(id);
  revalidatePath(`/admin/pedidos/${id}`);
}

/** Cancelar un pedido NO pagado (libera lo apartado). Los pagados se reembolsan desde Mercado Pago. */
export async function adminCancelUnpaidAction(fd: FormData) {
  const me = await requireStaff();
  const id = String(fd.get("orderId"));
  const o = await db.order.findUniqueOrThrow({ where: { id } });
  if (o.status !== "PENDING_PAYMENT") return;
  const state = await syncOrderPayments(id).catch(() => "none");
  if (state === "approved") return revalidatePath(`/admin/pedidos/${id}`);
  await releaseOrderStock(id, `Cancelado desde el panel por ${me.email}`);
  await audit(me.id, "order.cancel", "Order", id);
  revalidatePath(`/admin/pedidos/${id}`);
}

export async function adminTrackingAction(fd: FormData) {
  const me = await requireStaff();
  const fulfillmentId = String(fd.get("fulfillmentId"));
  const carrier = String(fd.get("carrier") ?? "").trim().slice(0, 60);
  const tracking = String(fd.get("tracking") ?? "").trim().slice(0, 80);
  if (!tracking) return;
  const f = await db.fulfillmentOrder.findUniqueOrThrow({ where: { id: fulfillmentId } });
  await db.shipment.create({ data: { fulfillmentOrderId: f.id, provider: "manual", service: carrier || null, trackingNumber: tracking, status: "SHIPPED" } });
  await db.fulfillmentOrder.update({ where: { id: f.id }, data: { status: "SHIPPED" } });
  const pending = await db.fulfillmentOrder.count({ where: { orderId: f.orderId, status: { notIn: ["SHIPPED", "DELIVERED", "CANCELLED"] } } });
  await db.order.update({ where: { id: f.orderId }, data: { status: pending ? "PARTIALLY_SHIPPED" : "SHIPPED" } });
  await audit(me.id, "order.tracking", "FulfillmentOrder", f.id, undefined, { carrier, tracking });
  await sendOrderEmailsSafe(f.orderId);
  revalidatePath(`/admin/pedidos/${f.orderId}`);
}
