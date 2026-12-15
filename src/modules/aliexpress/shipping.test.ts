import { describe, expect, it } from "vitest";
import { aeShippingCharge, aePriceWithoutShipping } from "./shipping";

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
