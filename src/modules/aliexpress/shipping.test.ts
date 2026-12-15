import { describe, expect, it } from "vitest";
import { aeShippingCharge, aePriceWithoutShipping, aeRepriceCandidate } from "./shipping";

describe("aeShippingCharge", () => {
  it("suma envío × cantidad con margen y redondea hacia arriba", () => {
    const r = aeShippingCharge([
      { qty: 2, shippingCost: 50, marginPercent: 10, estDaysMin: 10, estDaysMax: 20 },
      { qty: 1, shippingCost: 33.3, marginPercent: 10, estDaysMin: 15, estDaysMax: 30 },
    ]);
    expect(r.price).toBe(Math.ceil((100 + 33.3) * 1.1)); // 147
    expect(r.minDays).toBe(15);
    expect(r.maxDays).toBe(30);
  });
  it("margen vacío = sin margen; envío gratis = 0", () => {
    expect(aeShippingCharge([{ qty: 3, shippingCost: 0, marginPercent: null, estDaysMin: null, estDaysMax: null }])).toEqual({ price: 0, minDays: null, maxDays: null });
    expect(aeShippingCharge([{ qty: 1, shippingCost: 40, marginPercent: null, estDaysMin: null, estDaysMax: null }]).price).toBe(40);
  });
  it("sin líneas no cobra", () => {
    expect(aeShippingCharge([]).price).toBe(0);
  });
});

describe("aePriceWithoutShipping", () => {
  it("precio = producto × (1 + margen) redondeado al peso", () => {
    expect(aePriceWithoutShipping(100.4, 30)).toBe(131);
  });
});

describe("envío aparte sólo en productos ya sin envío en el precio", () => {
  it("una oferta con el envío dentro del precio no cobra envío aparte (no doble cobro)", () => {
    const r = aeShippingCharge([
      { qty: 1, shippingCost: 60, marginPercent: 30, estDaysMin: 10, estDaysMax: 20, shippingSeparate: false },
      { qty: 1, shippingCost: 40, marginPercent: 0, estDaysMin: 12, estDaysMax: 25, shippingSeparate: true },
    ]);
    expect(r.price).toBe(40);
    expect(r.maxDays).toBe(25);
  });
  it("propone precio nuevo sólo si el actual es el de la fórmula vieja (producto + envío)", () => {
    // (100 + 60) × 1.3 = 208 → 130
    expect(aeRepriceCandidate({ price: 208, cost: 100, shippingCost: 60, marginPercent: 30, shippingSeparate: false })).toBe(130);
    // precio puesto a mano: no se toca
    expect(aeRepriceCandidate({ price: 199, cost: 100, shippingCost: 60, marginPercent: 30, shippingSeparate: false })).toBeNull();
    // ya separado: no se toca
    expect(aeRepriceCandidate({ price: 208, cost: 100, shippingCost: 60, marginPercent: 30, shippingSeparate: true })).toBeNull();
    // envío gratis: precio no cambia, pero hay que marcarlo como separado (sin cambio de precio)
    expect(aeRepriceCandidate({ price: 130, cost: 100, shippingCost: 0, marginPercent: 30, shippingSeparate: false })).toBe(130);
  });
});
