import { describe, expect, it } from "vitest";
import type { Product } from "./types";
import { pickRelated } from "./related";

const p = (slug: string, over: Partial<Product> = {}): Product => ({
  id: slug, slug, variants: [], sku: slug, title: slug, category: "lavadoras", partNumbers: [], compatibleModels: [],
  price: 100, stock: 1, origin: "OWN", images: [], ratingCount: 0, ...over,
});

describe("pickRelated", () => {
  const base = p("bomba", { brand: "Mabe", compatibleModels: ["Mabe LMA4120"] });
  it("primero lo del mismo aparato, luego misma categoría o marca; nunca el mismo producto", () => {
    const all = [
      base,
      p("otra-cat", { category: "microondas", brand: "LG" }),
      p("misma-cat"),
      p("empaque", { category: "lavadoras", compatibleModels: ["MABE lma-4120"] }),
      p("misma-marca", { category: "estufas-hornos", brand: "Mabe" }),
    ];
    expect(pickRelated(base, all).map((x) => x.slug)).toEqual(["empaque", "misma-cat", "misma-marca"]);
  });
  it("entre iguales prefiere lo que tiene existencia", () => {
    const all = [p("a", { stock: 0 }), p("b", { stock: 3 })];
    expect(pickRelated(base, all)[0].slug).toBe("b");
  });
});
