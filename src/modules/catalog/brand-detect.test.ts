import { describe, expect, it } from "vitest";
import { canonicalBrand, classifyBrands, detectBrands } from "./brand-detect";

describe("detectBrands", () => {
  it("una marca en el título", () => {
    expect(detectBrands("Difusor Ventilador Motor Para Refrigerador Daewoo 3015914430")).toEqual(["Daewoo"]);
  });
  it("varias marcas, en el orden del título", () => {
    expect(detectBrands("Base Quemador Y Tapa 7.5cm Parrilla Supra Avera Axcent Rynox")).toEqual(["Supra", "Avera", "Axcent", "Rynox"]);
    expect(detectBrands("Foco Horno Microondas Led Daewoo Mabe Winia Whirlpool LG Blanco Neutro")).toEqual(["Daewoo", "Mabe", "Winia", "Whirlpool", "LG"]);
  });
  it("corrige faltas comunes y no repite", () => {
    expect(detectBrands("Bujía Con Cable Y Seguro Sirve A Acros Y Whirpool")).toEqual(["Acros", "Whirlpool"]);
    expect(detectBrands("Quemador Tapa Parrilla Empotrable Teka Avera Supra Rinox 7.5")).toEqual(["Teka", "Avera", "Supra", "Rynox"]);
    expect(detectBrands("2 Bujes 8mm Hierro Ventilador Mytek Taurus Solac Tfal Navia")).toEqual(["Mytek", "Taurus", "Solac", "T-Fal", "Navia"]);
  });
  it("solo palabras completas: 'man' no dentro de 'manguera' ni 'lg' dentro de otra palabra", () => {
    expect(detectBrands("Manguera Desagüe Mini Split 10 Metros")).toEqual([]);
    expect(detectBrands("Rondana Celeron Ajuste Ventilador Abanico Man 9.5mm")).toEqual(["Man"]);
    expect(detectBrands("Relay Microondas Smh-112dmp Hmic56a")).toEqual([]);
  });
  it("Mitsubishi Electric y componentes", () => {
    expect(detectBrands("Ps21964-4s Ps21964 Mitsubishi Electric Modulo Ipm 600v 15a")).toEqual(["Mitsubishi Electric"]);
    expect(detectBrands("Interruptor Para Refrigerador Tipo Cherry Marca Chilong")).toEqual(["Chilong"]);
  });
});

describe("classifyBrands", () => {
  it("el título manda sobre la marca que traía", () => {
    expect(classifyBrands("Motor Refrigerador LG Eau63103202", "OEM")).toEqual(["LG"]);
  });
  it("sin marca en el título usa las marcas conocidas de la marca actual", () => {
    expect(classifyBrands("Capacitor 8 Mfd Ventilador", "Whirpool")).toEqual(["Whirlpool"]);
    expect(classifyBrands("Capacitor 8 Mfd Ventilador", "8 MILIMETROS")).toEqual([]);
    expect(classifyBrands("Capacitor 8 Mfd Ventilador", "Genérica")).toEqual([]);
    expect(classifyBrands("Perilla Parrilla Estufa Juego De Perillas", "Koblenz Teka Sabaf Acros Whirlpool supra")).toEqual(["Koblenz", "Teka", "Sabaf", "Acros", "Whirlpool", "Supra"]);
    expect(classifyBrands("Capacitor 8 Mfd Ventilador", null)).toEqual([]);
  });
  it("canonicalBrand", () => {
    expect(canonicalBrand("lg")).toBe("LG");
    expect(canonicalBrand("SeTab")).toBeNull();
  });
});
