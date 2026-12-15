import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db: {} }));
import { buildParcels } from "./service";
import { DEFAULT_BOXES } from "./packing";

const s = { boxes: DEFAULT_BOXES, defaultItemWeightG: null };

describe("buildParcels sin peso capturado", () => {
  it("usa el estimado por tipo de pieza en vez de fallar", () => {
    const p = buildParcels([{ title: "Relay 302WP 12V", categorySlug: "microondas", qty: 2, weightG: null, lengthCm: null, widthCm: null, heightCm: null }], s);
    expect(p).toHaveLength(1);
    expect(p[0].weight).toBe(1); // mínimo declarado
  });
  it("sin estimado ni peso por defecto: error claro, nunca $0", () => {
    expect(() => buildParcels([{ title: "Pieza rara", categorySlug: null, qty: 1, weightG: null, lengthCm: null, widthCm: null, heightCm: null }], s)).toThrow(/no tiene peso/);
  });
});

import { packagesInQuote } from "./service";
describe("guía con la tarifa cotizada", () => {
  it("usa el número de paquetes que se cotizaron (formato nuevo y viejo)", () => {
    expect(packagesInQuote([{ length: 1 }, { length: 2 }])).toBe(2);
    expect(packagesInQuote({ length: 20, width: 15, height: 10, weight: 1 })).toBe(1);
    expect(packagesInQuote(null)).toBeNull();
    expect(packagesInQuote([])).toBeNull();
  });
});
