import { describe, expect, it } from "vitest";
import { dateRange, deliveryInfo } from "./delivery";

// 15 dic 2026, mediodía en México
const NOW = new Date("2026-12-15T18:00:00Z");

describe("deliveryInfo", () => {
  it("inventario propio con existencia: envío inmediato", () => {
    expect(deliveryInfo({ origin: "OWN", stock: 2 }, NOW)).toMatchObject({ kind: "immediate", label: "Envío inmediato" });
  });
  it("propio sin existencia: agotado", () => {
    expect(deliveryInfo({ origin: "OWN", stock: 0 }, NOW).kind).toBe("sold-out");
  });
  it("AliExpress: sobre pedido con rango de fechas del proveedor", () => {
    const d = deliveryInfo({ origin: "ALIEXPRESS", stock: 10, supplierEtaDays: [10, 20], aeShippingSeparate: false }, NOW);
    expect(d.kind).toBe("on-order");
    expect(d.detail).toBe("Llega entre el 25 dic y el 4 ene 2027");
    expect(d.shippingIncluded).toBe(true);
  });
  it("sin días del proveedor usa 15 a 30", () => {
    const d = deliveryInfo({ origin: "ALIEXPRESS", stock: 1 }, NOW);
    expect(d.detail).toBe("Llega entre el 30 dic y el 14 ene 2027");
  });
});

describe("dateRange", () => {
  it("mismo mes: no repite el mes", () => {
    expect(dateRange(new Date("2027-01-05T18:00:00Z"), new Date("2027-01-20T18:00:00Z"), new Date("2027-01-01T18:00:00Z"))).toBe("entre el 5 y el 20 ene");
  });
});
