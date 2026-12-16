import { describe, expect, it } from "vitest";
import { aeShippingCharge, aePriceWithoutShipping, aeRepriceCandidate, aeMarginCandidate } from "./shipping";

describe("aeMarginCandidate", () => {
  it("aplica el margen sobre el costo de AliExpress (200 × 1.30 = 260)", () => {
    expect(aeMarginCandidate({ price: 240, cost: 200, marginPercent: 30, shippingSeparate: true })).toBe(260);
    expect(aeMarginCandidate({ price: 300, cost: 200, marginPercent: 30, shippingSeparate: true })).toBe(260);
  });
  it("redondea hacia arriba al peso", () => {
    expect(aeMarginCandidate({ price: 100, cost: 100.4, marginPercent: 30, shippingSeparate: true })).toBe(131);
  });
  it("no propone nada si el precio ya es el correcto", () => {
    expect(aeMarginCandidate({ price: 260, cost: 200, marginPercent: 30, shippingSeparate: true })).toBeNull();
  });
  it("no toca ofertas con el envío aún dentro del precio ni sin costo", () => {
    expect(aeMarginCandidate({ price: 240, cost: 200, marginPercent: 30, shippingSeparate: false })).toBeNull();
    expect(aeMarginCandidate({ price: 240, cost: 0, marginPercent: 30, shippingSeparate: true })).toBeNull();
  });
});

describe("aeShippingCharge", () => {
  it("cobra lo que marca AliExpress más el recargo (200 + 5 % = 210)", () => {
    expect(aeShippingCharge([{ qty: 1, shippingCost: 200, estDaysMin: 10, estDaysMax: 20 }], 5).price).toBe(210);
  });
  it("suma envío × cantidad, aplica el recargo y redondea hacia arriba al peso", () => {
    const r = aeShippingCharge(
      [
        { qty: 2, shippingCost: 50, estDaysMin: 10, estDaysMax: 20 },
        { qty: 1, shippingCost: 33.3, estDaysMin: 15, estDaysMax: 30 },
      ],
      5,
    );
    expect(r.price).toBe(Math.ceil((100 + 33.3) * 1.05)); // 140
    expect(r.minDays).toBe(15);
    expect(r.maxDays).toBe(30);
  });
  it("recargo 0 = lo mismo que AliExpress; envío gratis = 0", () => {
    expect(aeShippingCharge([{ qty: 3, shippingCost: 0, estDaysMin: null, estDaysMax: null }], 5)).toEqual({ price: 0, minDays: null, maxDays: null });
    expect(aeShippingCharge([{ qty: 1, shippingCost: 40, estDaysMin: null, estDaysMax: null }], 0).price).toBe(40);
  });
  it("sin líneas no cobra", () => {
    expect(aeShippingCharge([], 5).price).toBe(0);
  });
});

describe("aePriceWithoutShipping", () => {
  it("precio = producto × (1 + margen) redondeado al peso", () => {
    expect(aePriceWithoutShipping(100.4, 30)).toBe(131);
  });
});

describe("envío aparte sólo en productos ya sin envío en el precio", () => {
  it("una oferta con el envío dentro del precio no cobra envío aparte (no doble cobro)", () => {
    const r = aeShippingCharge(
      [
        { qty: 1, shippingCost: 60, estDaysMin: 10, estDaysMax: 20, shippingSeparate: false },
        { qty: 1, shippingCost: 40, estDaysMin: 12, estDaysMax: 25, shippingSeparate: true },
      ],
      0,
    );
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
