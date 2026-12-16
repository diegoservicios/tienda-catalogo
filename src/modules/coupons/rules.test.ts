import { describe, expect, it } from "vitest";
import { evaluateCoupon, normalizeCode, type CouponRule } from "./rules";

const base: CouponRule = {
  type: "PERCENT", value: 10, minSubtotal: null, firstOrderOnly: false, isActive: true,
  startsAt: null, endsAt: null, usageLimit: null, usedCount: 0,
};
const now = new Date("2026-12-15T12:00:00Z");

describe("evaluateCoupon", () => {
  it("porcentaje sobre los productos", () => {
    expect(evaluateCoupon(base, { subtotal: 850, paidOrders: 0, now })).toEqual({ ok: true, discount: 85 });
  });
  it("monto fijo, sin pasar del subtotal menos $1", () => {
    expect(evaluateCoupon({ ...base, type: "FIXED", value: 100 }, { subtotal: 500, paidOrders: 0, now })).toEqual({ ok: true, discount: 100 });
    expect(evaluateCoupon({ ...base, type: "FIXED", value: 900 }, { subtotal: 500, paidOrders: 0, now })).toEqual({ ok: true, discount: 499 });
  });
  it("100 % deja $1 por cobrar (Mercado Pago no cobra $0)", () => {
    expect(evaluateCoupon({ ...base, value: 100 }, { subtotal: 300, paidOrders: 0, now })).toEqual({ ok: true, discount: 299 });
  });
  it("rechaza inactivo, vencido, no vigente y agotado", () => {
    expect(evaluateCoupon({ ...base, isActive: false }, { subtotal: 500, paidOrders: 0, now }).ok).toBe(false);
    expect(evaluateCoupon({ ...base, endsAt: new Date("2026-12-01") }, { subtotal: 500, paidOrders: 0, now }).ok).toBe(false);
    expect(evaluateCoupon({ ...base, startsAt: new Date("2027-01-01") }, { subtotal: 500, paidOrders: 0, now }).ok).toBe(false);
    expect(evaluateCoupon({ ...base, usageLimit: 5, usedCount: 5 }, { subtotal: 500, paidOrders: 0, now }).ok).toBe(false);
  });
  it("primera compra y compra mínima", () => {
    const r = evaluateCoupon({ ...base, firstOrderOnly: true }, { subtotal: 500, paidOrders: 1, now });
    expect(r).toEqual({ ok: false, error: "Este cupón es solo para tu primera compra." });
    expect(evaluateCoupon({ ...base, minSubtotal: 1000 }, { subtotal: 999, paidOrders: 0, now }).ok).toBe(false);
    expect(evaluateCoupon({ ...base, minSubtotal: 1000 }, { subtotal: 1000, paidOrders: 0, now }).ok).toBe(true);
  });
  it("normaliza el código", () => {
    expect(normalizeCode("  bien venido ")).toBe("BIENVENIDO");
  });
});
