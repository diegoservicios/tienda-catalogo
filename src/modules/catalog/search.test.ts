import { describe, expect, it } from "vitest";
import { codesMatch, editDistance, searchScore, type Searchable } from "./search";

const p = (over: Partial<Searchable> = {}): Searchable => ({
  title: "Motor ventilador para refrigerador",
  brand: "LG",
  description: "",
  category: "refrigeracion",
  skus: ["MV-01"],
  partNumbers: ["EAU63103301"],
  compatibleModels: ["LG LT1000P"],
  ...over,
});

describe("codesMatch", () => {
  it("ignora guiones, espacios y mayúsculas", () => expect(codesMatch("eau-631 03301", "EAU63103301")).toBe(true));
  it("encuentra con parte del número", () => expect(codesMatch("63103301", "EAU63103301")).toBe(true));
  it("encuentra cuando el cliente escribe el modelo completo de la etiqueta (con sufijo)", () =>
    expect(codesMatch("LT1000PXZA", "LT1000P")).toBe(true));
  it("no da por buenos códigos guardados muy cortos dentro de lo que escribió", () =>
    expect(codesMatch("WT13DPBK", "WT1")).toBe(false));
  it("no confunde números distintos", () => expect(codesMatch("EAU61003301", "EAU63103301")).toBe(false));
});

describe("searchScore", () => {
  it("número de parte exacto puntúa", () => expect(searchScore(p(), "EAU63103301")).toBeGreaterThan(0));
  it("modelo de aparato con sufijo encuentra la pieza compatible", () =>
    expect(searchScore(p(), "LT1000PXZA")).toBeGreaterThan(0));
  it("marca + modelo juntos también la encuentran", () => expect(searchScore(p(), "LG LT1000PXZA")).toBeGreaterThan(0));
  it("el número de parte pesa más que las palabras del título", () =>
    expect(searchScore(p(), "EAU63103301")).toBeGreaterThan(searchScore(p(), "motor ventilador")));
  it("palabras sin relación no encuentran nada", () => expect(searchScore(p(), "licuadora vaso")).toBe(0));
  it("acentos no importan", () => expect(searchScore(p({ title: "Válvula de agua" }), "valvula")).toBeGreaterThan(0));
});

describe("errores de dedo", () => {
  const wash = p({ title: "Bomba de desagüe para lavadoras Whirlpool", brand: "Whirlpool", category: "lavadoras", skus: ["BD-1"], partNumbers: [], compatibleModels: [] });
  it("encuentra aunque falten o sobren letras", () => {
    expect(searchScore(wash, "bomba lavadra")).toBeGreaterThan(0);
    expect(searchScore(wash, "wirlpool")).toBeGreaterThan(0);
    expect(searchScore(wash, "desague")).toBeGreaterThan(0);
  });
  it("lo escrito bien pesa más que lo aproximado", () => {
    expect(searchScore(wash, "bomba lavadoras")).toBeGreaterThan(searchScore(wash, "bomba lavadra"));
  });
  it("no confunde palabras muy distintas", () => {
    expect(searchScore(wash, "magnetron")).toBe(0);
    expect(searchScore(wash, "capacitor")).toBe(0);
  });
});

describe("editDistance", () => {
  it("cuenta cambios de letras", () => {
    expect(editDistance("wirlpool", "whirlpool")).toBe(1);
    expect(editDistance("casa", "cosa")).toBe(1);
  });
  it("corta temprano si pasa del máximo", () => expect(editDistance("abcdef", "uvwxyz", 1)).toBe(2));
});
