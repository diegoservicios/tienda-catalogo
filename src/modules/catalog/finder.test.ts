import { describe, expect, it } from "vitest";
import { parseFinder, searchHelpMessage } from "./finder";

describe("parseFinder", () => {
  it("junta número de parte y modelo en la búsqueda", () => {
    const f = parseFinder({ categoria: "refrigeracion", aparato: "LG", modelo: "LT1000PXZA", parte: "EAU63103301", anio: "2019" });
    expect(f.q).toBe("EAU63103301 LT1000PXZA");
    expect(f.device).toEqual({ category: "refrigeracion", brand: "LG", model: "LT1000PXZA", part: "EAU63103301", year: "2019" });
  });
  it("con modelo o número de parte NO filtra por categoría (la pieza puede estar en otra, ej. Electrónica)", () => {
    expect(parseFinder({ categoria: "minisplit", modelo: "SCM1110" }).category).toBeUndefined();
  });
  it("sin códigos usa la categoría elegida", () => {
    expect(parseFinder({ categoria: "lavadoras", aparato: "Mabe" }).category).toBe("lavadoras");
  });
  it("la búsqueda normal (q) tiene prioridad y no es búsqueda por aparato", () => {
    const f = parseFinder({ q: "quemador", categoria: "estufas-hornos" });
    expect(f.q).toBe("quemador");
    expect(f.category).toBe("estufas-hornos");
    expect(f.device).toBeUndefined();
  });
  it("ignora años inválidos y recorta espacios", () => {
    const f = parseFinder({ modelo: "  WT13  ", anio: "19" });
    expect(f.device?.model).toBe("WT13");
    expect(f.device?.year).toBeUndefined();
  });
  it("limita el largo de lo escrito", () => {
    expect(parseFinder({ modelo: "X".repeat(200) }).device?.model).toHaveLength(60);
  });
});

describe("searchHelpMessage", () => {
  it("arma el mensaje con los datos del aparato", () => {
    const m = searchHelpMessage({ applianceName: "Refrigeración", brand: "LG", model: "LT1000PXZA", part: "EAU63103301", year: "2019" });
    expect(m).toContain("no la encontré en la tienda");
    expect(m).toContain("Aparato: Refrigeración LG");
    expect(m).toContain("Modelo: LT1000PXZA");
    expect(m).toContain("Año: 2019");
    expect(m).toContain("Número de parte: EAU63103301");
    expect(m).toContain("foto");
  });
  it("con búsqueda libre incluye lo que escribió", () => {
    const m = searchHelpMessage({ query: "bomba de agua lavadora" });
    expect(m).toContain("Busqué: bomba de agua lavadora");
    expect(m).not.toContain("Modelo:");
  });
});

describe("searchHelpMessage con descripción de la pieza", () => {
  it("incluye la pieza que busca y pide adjuntar la foto en el chat", () => {
    const m = searchHelpMessage({ applianceName: "Lavadoras", brand: "Mabe", piece: "bomba de desagüe", name: "Ana" });
    expect(m).toContain("Pieza que busco: bomba de desagüe");
    expect(m).toContain("Nombre: Ana");
    expect(m).toContain("foto");
  });
});
