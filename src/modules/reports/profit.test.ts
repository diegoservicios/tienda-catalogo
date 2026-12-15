import { describe, expect, it } from "vitest";
import { estimateMpFee, feeFromPaymentRaw, orderProfit, type ProfitInput } from "./profit";

const base: ProfitInput = {
  total: 1000,
  items: [{ origin: "OWN", unitPrice: 450, unitCost: 200, quantity: 2 }],
  paymentFee: 40,
  supplierCost: null,
  labelCost: 90,
  ownShippingCharge: 100,
  aeShippingCharge: 0,
  refunds: 0,
};

describe("orderProfit", () => {
  it("resta comisión real, costo de piezas y guía", () => {
    const p = orderProfit(base);
    expect(p).toMatchObject({ fee: 40, productCost: 400, shippingCost: 90, profit: 470, estimated: false, margin: 47 });
  });
  it("sin comisión reportada la estima; sin guía usa lo cobrado por envío", () => {
    const p = orderProfit({ ...base, paymentFee: null, labelCost: null });
    expect(p.fee).toBe(estimateMpFee(1000));
    expect(p.shippingCost).toBe(100);
    expect(p.estimated).toBe(true);
    expect(p.feeEstimated).toBe(true);
  });
  it("AliExpress: usa lo pagado al proveedor (incluye su envío)", () => {
    const p = orderProfit({ ...base, items: [{ origin: "ALIEXPRESS", unitPrice: 800, unitCost: 300, quantity: 1 }], supplierCost: 520, labelCost: null, ownShippingCharge: 0, aeShippingCharge: 200 });
    expect(p.productCost).toBe(520);
    expect(p.shippingCost).toBe(0);
    expect(p.profit).toBe(1000 - 40 - 520);
  });
  it("AliExpress sin compra al proveedor: costo del producto + envío cobrado, marcado como estimado", () => {
    const p = orderProfit({ ...base, items: [{ origin: "ALIEXPRESS", unitPrice: 800, unitCost: 300, quantity: 1 }], labelCost: null, ownShippingCharge: 0, aeShippingCharge: 200 });
    expect(p.productCost).toBe(300);
    expect(p.shippingCost).toBe(200);
    expect(p.estimated).toBe(true);
  });
  it("piezas sin costo y reembolsos", () => {
    const p = orderProfit({ ...base, items: [{ origin: "OWN", unitPrice: 450, unitCost: null, quantity: 2 }], refunds: 1000 });
    expect(p.missingCost).toBe(2);
    expect(p.profit).toBe(1000 - 40 - 0 - 90 - 1000);
    expect(p.margin).toBeNull();
  });
});

describe("comisión de Mercado Pago", () => {
  it("estimada: (3.49 % + $4) + IVA", () => {
    expect(estimateMpFee(1000)).toBe(45.12);
    expect(estimateMpFee(0)).toBe(0);
  });
  it("real desde fee_details", () => {
    expect(feeFromPaymentRaw({ fee_details: [{ amount: 30.5 }, { amount: 4.88 }] })).toBe(35.38);
    expect(feeFromPaymentRaw({})).toBeNull();
    expect(feeFromPaymentRaw(null)).toBeNull();
  });
});
