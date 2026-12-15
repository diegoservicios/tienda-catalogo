import "server-only";
import { db } from "@/lib/db";
import { evaluateCoupon, normalizeCode, type CouponResult } from "./rules";

const PAID = ["PAID", "PROCESSING", "PARTIALLY_SHIPPED", "SHIPPED", "DELIVERED", "COMPLETED"] as const;

/** Busca y valida un cupón para un cliente y un subtotal de productos */
export async function resolveCoupon(code: string, userId: string, subtotal: number): Promise<CouponResult & { couponId?: string; code?: string }> {
  const norm = normalizeCode(code);
  if (!norm) return { ok: false, error: "Escribe un cupón." };
  const c = await db.coupon.findUnique({ where: { code: norm } });
  if (!c) return { ok: false, error: "No encontramos ese cupón." };
  const paidOrders = c.firstOrderOnly ? await db.order.count({ where: { userId, status: { in: [...PAID] } } }) : 0;
  const r = evaluateCoupon(
    {
      type: c.type, value: Number(c.value), minSubtotal: c.minSubtotal == null ? null : Number(c.minSubtotal),
      firstOrderOnly: c.firstOrderOnly, isActive: c.isActive, startsAt: c.startsAt, endsAt: c.endsAt,
      usageLimit: c.usageLimit, usedCount: c.usedCount,
    },
    { subtotal, paidOrders },
  );
  return r.ok ? { ...r, couponId: c.id, code: c.code } : r;
}

/** Al pagarse un pedido se cuenta el uso del cupón (lo llama la transición a PAGADO, una sola vez) */
export async function countCouponUse(couponId: string | null) {
  if (couponId) await db.coupon.update({ where: { id: couponId }, data: { usedCount: { increment: 1 } } });
}
