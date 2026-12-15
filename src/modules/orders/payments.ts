import "server-only";
import { db } from "@/lib/db";
import { mpConfigured, searchPayments, getPayment, type MpPayment } from "@/modules/payments/mercadopago";
import { commitStock, releaseOrderStock } from "./stock";
import { countCouponUse } from "@/modules/coupons/service";
import { notifyLowStock, sendOrderEmailsSafe } from "@/modules/email/notify";
import type { PaymentStatus, Prisma } from "@/generated/prisma/client";

/** Pagos de Mercado Pago: siempre se consultan a Mercado Pago (nunca se confía en datos del navegador). */

const MAP: Record<string, PaymentStatus> = {
  approved: "APPROVED", authorized: "PENDING", pending: "PENDING", in_process: "PENDING", in_mediation: "PENDING",
  rejected: "REJECTED", cancelled: "CANCELLED", refunded: "REFUNDED", charged_back: "CHARGED_BACK",
};

/** Registra un pago consultado A Mercado Pago (nunca datos del navegador) y actualiza el pedido */
async function applyPayment(p: MpPayment): Promise<"approved" | "pending" | "failed" | "ignored"> {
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
      // Solo quien cambia el pedido a PAGADO cuenta el cupón y manda los avisos (evita contar dos veces)
      const moved = await db.order.updateMany({ where: { id: order.id, status: { in: ["PENDING_PAYMENT", "CANCELLED"] } }, data: { status: "PAID" } });
      await db.order.update({
        where: { id: order.id },
        data: {
          status: "PAID",
          paidAt: p.date_approved ? new Date(p.date_approved) : new Date(),
          notes: shortage.length ? `⚠ Pagado después de vencer el apartado y sin existencia de: ${shortage.join(", ")}. Contactar al cliente o reembolsar.` : order.notes,
        },
      });
      await db.fulfillmentOrder.updateMany({ where: { orderId: order.id, status: "CANCELLED" }, data: { status: "PENDING" } });
      if (moved.count) {
        await countCouponUse(order.couponId).catch((e) => console.error("[cupón]", e));
        await sendOrderEmailsSafe(order.id);
        await notifyLowStock(order.id).catch((e) => console.error("[email] existencia baja", e));
      }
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
