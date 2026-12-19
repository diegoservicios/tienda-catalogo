import { describe, expect, it } from "vitest";
import { FULL_STOCK, indexBySku, planProduct, type MeliSnapshot, type PlanProduct } from "./stock-plan";

const item = (itemId: string, over: Partial<MeliSnapshot> = {}): MeliSnapshot => ({
  itemId, status: "active", available: 3, isFull: false, sku: null, variations: [], ...over,
});
const product = (over: Partial<PlanProduct> = {}): PlanProduct => ({
  id: "p1", title: "Pieza", status: "DRAFT", origin: "OWN",
  variants: [{ id: "v1", sku: "SKU1", onHand: 0, listings: [{ externalId: "MLM1", externalVariantId: "" }] }],
  ...over,
});
const plan = (p: PlanProduct, items: MeliSnapshot[]) => planProduct(p, new Map(items.map((i) => [i.itemId, i])), indexBySku(items));

describe("planProduct", () => {
  it("activa y copia la existencia de una publicación activa con stock", () => {
    const r = plan(product(), [item("MLM1", { available: 7 })]);
    expect(r.statusTo).toBe("ACTIVE");
    expect(r.stock).toEqual([{ variantId: "v1", sku: "SKU1", from: 0, to: 7, full: false }]);
  });

  it("Full activo cuenta como 5 aunque ML diga otra cosa", () => {
    const r = plan(product(), [item("MLM1", { isFull: true, available: 40 })]);
    expect(r.statusTo).toBe("ACTIVE");
    expect(r.stock[0]).toMatchObject({ to: FULL_STOCK, full: true });
  });

  it("pausa un producto activo cuya publicación está pausada o sin stock", () => {
    expect(plan(product({ status: "ACTIVE" }), [item("MLM1", { status: "paused" })]).statusTo).toBe("PAUSED");
    const sinStock = plan(product({ status: "ACTIVE", variants: [{ id: "v1", sku: "SKU1", onHand: 4, listings: [{ externalId: "MLM1", externalVariantId: "" }] }] }), [item("MLM1", { available: 0 })]);
    expect(sinStock.statusTo).toBe("PAUSED");
    expect(sinStock.stock[0]).toMatchObject({ from: 4, to: 0 });
  });

  it("Full pausado tampoco se activa", () => {
    expect(plan(product(), [item("MLM1", { isFull: true, status: "paused" })]).statusTo).toBe("DRAFT");
  });

  it("producto propio sin publicación en ML: si estaba activo se pausa", () => {
    const r = plan(product({ status: "ACTIVE", variants: [{ id: "v1", sku: "X", onHand: 2, listings: [] }] }), []);
    expect(r.linked).toBe(false);
    expect(r.statusTo).toBe("PAUSED");
    expect(r.stock).toEqual([]);
  });

  it("AliExpress sin publicación en ML no se toca", () => {
    const r = plan(product({ status: "ACTIVE", origin: "ALIEXPRESS", variants: [{ id: "v1", sku: "AE1", onHand: 9, listings: [] }] }), []);
    expect(r.skipped).toBe("aliexpress");
    expect(r.statusTo).toBe("ACTIVE");
  });

  it("enlaza por SKU (sin importar mayúsculas) y usa la existencia de la variación", () => {
    const r = plan(product({ variants: [{ id: "v1", sku: "abc-1", onHand: 0, listings: [] }] }), [
      item("MLM9", { variations: [{ id: "11", available: 2, sku: "ABC-1" }, { id: "12", available: 8, sku: "ABC-2" }] }),
    ]);
    expect(r.stock[0]).toMatchObject({ to: 2 });
    expect(r.statusTo).toBe("ACTIVE");
  });

  it("no cambia nada si ya coincide", () => {
    const r = plan(product({ status: "ACTIVE", variants: [{ id: "v1", sku: "SKU1", onHand: 3, listings: [{ externalId: "MLM1", externalVariantId: "" }] }] }), [item("MLM1")]);
    expect(r.statusTo).toBe("ACTIVE");
    expect(r.stock).toEqual([]);
  });
});
