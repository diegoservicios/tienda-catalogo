import { describe, expect, it } from "vitest";
import { brandHref, brandsForHome, FAMOUS_BRANDS } from "./brands";

describe("brandHref", () => {
  it("con piezas en catálogo usa el filtro de marca con el nombre exacto guardado", () =>
    expect(brandHref("mabe", ["Mabe", "LG"])).toBe("/productos?marca=Mabe"));
  it("sin piezas busca el nombre (marca no está en catálogo aún)", () =>
    expect(brandHref("Whirlpool", ["Mabe"])).toBe("/productos?q=Whirlpool"));
  it("codifica nombres con espacios o acentos", () =>
    expect(brandHref("Black & Decker", [])).toBe("/productos?q=Black%20%26%20Decker"));
});

describe("brandsForHome", () => {
  it("pone primero las famosas y agrega las del catálogo que no estén en la lista", () => {
    const list = brandsForHome(["Sanken", "Mabe", "Nutribullet"]);
    expect(list.slice(0, FAMOUS_BRANDS.length)).toEqual(FAMOUS_BRANDS);
    expect(list.slice(FAMOUS_BRANDS.length)).toEqual(["Nutribullet", "Sanken"]);
  });
  it("no repite marcas aunque cambie mayúsculas", () => {
    const list = brandsForHome(["MABE", "lg"]);
    expect(list.filter((b) => b.toLowerCase() === "mabe")).toHaveLength(1);
    expect(list.filter((b) => b.toLowerCase() === "lg")).toHaveLength(1);
  });
  it("incluye las grandes marcas de línea blanca", () => {
    for (const b of ["Mabe", "Whirlpool", "LG", "Samsung", "GE", "Frigidaire"]) expect(FAMOUS_BRANDS).toContain(b);
  });
});
