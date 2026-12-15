import { describe, expect, it } from "vitest";
import { DEFAULT_BOXES, planParcels, type PackItem } from "./packing";

const item = (p: Partial<PackItem> & { qty?: number }): PackItem => ({ title: "Pieza", qty: 1, weightG: 50, dims: [5, 4, 3], ...p });

describe("planParcels", () => {
  it("una pieza chica va en el sobre burbuja", () => {
    const r = planParcels([item({})], DEFAULT_BOXES);
    expect(r).toHaveLength(1);
    expect(r[0].box).toBe("Sobre burbuja");
    expect([r[0].length, r[0].width, r[0].height]).toEqual([25, 18, 3]);
  });

  it("si el peso pasa el máximo del sobre usa la caja chica", () => {
    const r = planParcels([item({ weightG: 1200, dims: [10, 8, 2] })], DEFAULT_BOXES);
    expect(r[0].box).toBe("Caja chica");
  });

  it("muchas piezas suben de caja por volumen", () => {
    // 10 × (12×10×8 = 960 cm³) × 1.25 = 12 000 cm³ → no cabe en mediana (11 250), sí en grande
    const r = planParcels([item({ qty: 10, weightG: 480, dims: [12, 10, 8] })], DEFAULT_BOXES);
    expect(r).toHaveLength(1);
    expect(r[0].box).toBe("Caja grande");
    expect(r[0].weightKg).toBeCloseTo(5.3, 1); // 4.8 kg + 0.45 kg de caja
  });

  it("lo que no cabe en una caja grande se reparte en varias", () => {
    const r = planParcels([item({ qty: 40, weightG: 480, dims: [12, 10, 8] })], DEFAULT_BOXES);
    expect(r.length).toBeGreaterThanOrEqual(2);
    expect(r.reduce((n, p) => n + p.weightKg, 0)).toBeGreaterThan(19.2);
    for (const p of r) expect(p.weightKg).toBeLessThanOrEqual(20);
  });

  it("una pieza más grande que cualquier caja va en paquete a la medida", () => {
    const r = planParcels([item({ weightG: 3000, dims: [60, 20, 10] })], DEFAULT_BOXES);
    expect(r).toHaveLength(1);
    expect(r[0].box).toBe("A la medida");
    expect(r[0].length).toBeGreaterThanOrEqual(60);
  });

  it("sin medidas estima el volumen por el peso", () => {
    const r = planParcels([item({ dims: null, weightG: 40 })], DEFAULT_BOXES);
    expect(r[0].box).toBe("Sobre burbuja");
  });

  it("el peso mínimo declarado es 1 kg", () => {
    expect(planParcels([item({ weightG: 15 })], DEFAULT_BOXES)[0].weightKg).toBe(1);
  });

  it("sin empajes configurados lanza error", () => {
    expect(() => planParcels([item({})], [])).toThrow();
  });
});
