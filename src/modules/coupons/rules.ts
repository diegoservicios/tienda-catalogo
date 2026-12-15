/**
 * Reglas de cupones (sin base de datos, para poder probarlas).
 * El descuento se aplica solo a los productos, nunca al envío, y siempre deja al menos $1 por cobrar.
 */
export interface CouponRule {
  type: string; // "PERCENT" | "FIXED"
  value: number;
  minSubtotal: number | null;
  firstOrderOnly: boolean;
  isActive: boolean;
  startsAt: Date | null;
  endsAt: Date | null;
  usageLimit: number | null;
  usedCount: number;
}

export type CouponResult = { ok: true; discount: number } | { ok: false; error: string };

const round2 = (n: number) => Math.round(n * 100) / 100;

export const normalizeCode = (code: string) => code.trim().toUpperCase().replace(/\s+/g, "");

export function evaluateCoupon(c: CouponRule, ctx: { subtotal: number; paidOrders: number; now?: Date }): CouponResult {
  const now = ctx.now ?? new Date();
  if (!c.isActive) return { ok: false, error: "Este cupón ya no está activo." };
  if (c.startsAt && now < c.startsAt) return { ok: false, error: "Este cupón todavía no está vigente." };
  if (c.endsAt && now > c.endsAt) return { ok: false, error: "Este cupón ya venció." };
  if (c.usageLimit != null && c.usedCount >= c.usageLimit) return { ok: false, error: "Este cupón ya se agotó." };
  if (c.firstOrderOnly && ctx.paidOrders > 0) return { ok: false, error: "Este cupón es solo para tu primera compra." };
  if (c.minSubtotal != null && ctx.subtotal < c.minSubtotal) {
    return { ok: false, error: `Este cupón aplica en compras desde $${c.minSubtotal.toLocaleString("es-MX")} en productos.` };
  }
  if (ctx.subtotal <= 1) return { ok: false, error: "Agrega productos para usar el cupón." };
  const raw = c.type === "PERCENT" ? ctx.subtotal * (Math.min(Math.max(c.value, 0), 100) / 100) : Math.max(c.value, 0);
  const discount = round2(Math.min(raw, ctx.subtotal - 1));
  if (discount <= 0) return { ok: false, error: "Este cupón no aplica a tu compra." };
  return { ok: true, discount };
}

/** Texto corto para mostrar el cupón: "10 %" o "$50" */
export const couponLabel = (c: { type: string; value: number }) =>
  c.type === "PERCENT" ? `${c.value} %` : `$${c.value.toLocaleString("es-MX")}`;
