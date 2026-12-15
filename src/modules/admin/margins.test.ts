import { describe, expect, it } from "vitest";
import { lowMargins, margin } from "./margins";

describe("margin", () => {
  it("resta costo y envío del proveedor si el envío va incluido en el precio", () => {
    expect(margin({ price: 500, cost: 300, supplierShipping: 100, shippingSeparate: false })).toEqual({ profit: 100, percent: 20 });
  });
  it("si el envío se cobra aparte, no lo resta", () => {
    expect(margin({ price: 500, cost: 300, supplierShipping: 100, shippingSeparate: true })).toEqual({ profit: 200, percent: 40 });
  });
  it("sin costo capturado no calcula", () => expect(margin({ price: 500, cost: null })).toBeNull());
});

describe("lowMargins", () => {
  const row = (sku: string, price: number, cost: number | null) => ({ productId: sku, title: sku, sku, price, cost, imported: true });
  it("lista solo las de poca ganancia, de la peor a la mejor (incluye pérdidas)", () => {
    const r = lowMargins([row("ok", 100, 50), row("poca", 100, 90), row("perdida", 100, 120), row("sin-costo", 100, null)]);
    expect(r.map((x) => x.sku)).toEqual(["perdida", "poca"]);
    expect(r[0]).toMatchObject({ profit: -20, percent: -20 });
  });
});
