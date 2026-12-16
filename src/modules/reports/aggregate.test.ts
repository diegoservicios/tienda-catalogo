import { describe, expect, it } from "vitest";
import { buildReport, dayKey, parsePeriod, periodKeys, pickGranularity, type SaleRow } from "./aggregate";
import { orderProfit } from "./profit";

function row(over: Partial<SaleRow> & { paidAt: Date }): SaleRow {
  const items = over.items ?? [{ sku: "A", title: "Bomba", category: "Lavadoras", origin: "OWN", quantity: 1, unitPrice: 500, unitCost: 200 }];
  const total = over.total ?? 600;
  return {
    id: "o", number: "SE-1", status: "PAID", customer: "Ana", email: "a@x.mx", city: "Villahermosa", state: "Tabasco",
    shippingMethod: "skydropx", paymentType: "credit_card", coupon: null, subtotal: 500, discount: 0, shipping: 100, total, items,
    profit: orderProfit({ total, items, paymentFee: 20, supplierCost: null, labelCost: 80, ownShippingCharge: 100, aeShippingCharge: 0, refunds: 0 }),
    ...over,
  };
}

const from = new Date("2026-12-01T00:00:00-06:00");
const to = new Date("2026-12-07T23:59:59.999-06:00");

describe("buildReport", () => {
  it("serie diaria completa, aunque haya días sin ventas", () => {
    const r = buildReport([row({ paidAt: new Date("2026-12-03T18:00:00Z") }), row({ paidAt: new Date("2026-12-03T20:00:00Z") })], from, to);
    expect(r.granularity).toBe("day");
    expect(r.series.map((s) => s.key)).toEqual(["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06", "2026-12-07"]);
    expect(r.series[2]).toMatchObject({ ventas: 1200, pedidos: 2, piezas: 2 });
    expect(r.totals).toMatchObject({ ventas: 1200, pedidos: 2, ticketPromedio: 600, ganancia: 600 });
  });
  it("las ventas de noche cuentan en el día de México, no en UTC", () => {
    const r = buildReport([row({ paidAt: new Date("2026-12-04T03:00:00Z") })], from, to); // 3 dic 21:00 en CDMX
    expect(r.series.find((s) => s.key === "2026-12-03")!.pedidos).toBe(1);
  });
  it("productos, categorías, forma de pago, estados y cupones", () => {
    const r = buildReport(
      [
        row({ paidAt: new Date("2026-12-02T18:00:00Z"), coupon: "BIENVENIDO", discount: 50, total: 550 }),
        row({ paidAt: new Date("2026-12-02T19:00:00Z"), paymentType: "ticket", shippingMethod: "pickup", items: [{ sku: "B", title: "Filtro", category: "Refrigeración", origin: "ALIEXPRESS", quantity: 3, unitPrice: 100, unitCost: null }], total: 300 }),
      ],
      from,
      to,
    );
    expect(r.topProducts[0]).toMatchObject({ sku: "A", piezas: 1, ventas: 450, ganancia: 250 });
    expect(r.topProducts[1]).toMatchObject({ sku: "B", ganancia: null });
    expect(r.byCategory.map((c) => c.name)).toEqual(["Lavadoras", "Refrigeración"]);
    expect(r.byPayment.map((p) => p.name).sort()).toEqual(["OXXO / efectivo", "Tarjeta de crédito"]);
    expect(r.byState.map((s) => s.name).sort()).toEqual(["Recoger en tienda", "Tabasco"]);
    expect(r.byOrigin.map((o) => o.name).sort()).toEqual(["AliExpress", "Inventario propio"]);
    expect(r.coupons).toEqual([{ code: "BIENVENIDO", pedidos: 1, descuento: 50 }]);
    expect(r.totals.descuentos).toBe(50);
  });
  it("sin ventas", () => {
    const r = buildReport([], from, to);
    expect(r.totals).toMatchObject({ ventas: 0, pedidos: 0, ticketPromedio: 0, margen: null });
    expect(r.series).toHaveLength(7);
  });
});

describe("periodos", () => {
  const now = new Date("2026-12-15T18:00:00Z");
  it("últimos N días (por defecto 30)", () => {
    const p = parsePeriod({}, now);
    expect(p.dias).toBe(30);
    expect(dayKey(p.to)).toBe("2026-12-15");
    expect(dayKey(p.from)).toBe("2026-11-16");
    expect(parsePeriod({ dias: "7" }, now).dias).toBe(7);
    expect(parsePeriod({ dias: "999" }, now).dias).toBe(30);
  });
  it("rango personalizado y rango inválido", () => {
    const p = parsePeriod({ desde: "2026-01-01", hasta: "2026-01-31" }, now);
    expect(p.dias).toBeNull();
    expect(dayKey(p.from)).toBe("2026-01-01");
    expect(dayKey(p.to)).toBe("2026-01-31");
    expect(parsePeriod({ desde: "2026-02-01", hasta: "2026-01-01" }, now).dias).toBe(30);
  });
  it("por mes en periodos largos", () => {
    const f = new Date("2026-01-01T06:00:00Z");
    const t = new Date("2026-12-15T06:00:00Z");
    expect(pickGranularity(f, t)).toBe("month");
    expect(periodKeys(f, t, "month")).toHaveLength(12);
  });
});
