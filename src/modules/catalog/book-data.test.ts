import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db: {} }));

import { toBookItem, type CatalogRow } from "./book-data";

const row = (over: Partial<CatalogRow> = {}): CatalogRow => ({
  id: "p1",
  slug: "motor",
  title: "Motor ventilador",
  origin: "ALIEXPRESS",
  status: "ACTIVE",
  partNumbers: ["W10"],
  category: { slug: "refrigeracion", parent: null },
  brand: { name: "Mabe" },
  images: [{ url: "https://x/1.jpg" }],
  compatible: [{ brand: null, model: "RM1" }],
  ...over,
});

describe("toBookItem", () => {
  it("sin imágenes no entra al libro", () => expect(toBookItem(row({ images: [] }))).toBeNull());

  it("una subcategoría se sube a su aparato padre", () =>
    expect(toBookItem(row({ category: { slug: "motores", parent: { slug: "refrigeracion" } } }))?.categorySlug).toBe("refrigeracion"));

  it("sin categoría queda null", () => expect(toBookItem(row({ category: null }))?.categorySlug).toBeNull());

  it("no deja pasar el proveedor ni datos de venta", () => {
    const keys = Object.keys(toBookItem(row())!);
    for (const k of ["origin", "status", "price"]) expect(keys).not.toContain(k);
  });

  it("copia marca, foto principal, números de parte y compatibles", () =>
    expect(toBookItem(row())).toMatchObject({ productBrand: "Mabe", image: "https://x/1.jpg", partNumbers: ["W10"], compatible: [{ brand: null, model: "RM1" }] }));
});

describe("toBookItem brandNames", () => {
  it("pasa las marcas guardadas del producto", () => expect(toBookItem(row({ brandNames: ["Supra", "Avera"] }))?.brandNames).toEqual(["Supra", "Avera"]));
});
