import { describe, expect, it } from "vitest";
import { estimateDims, parseMeliDims } from "./dims";

describe("estimateDims", () => {
  it("relay pequeño", () => {
    const d = estimateDims({ sku: "X", title: "Relay 302WP-1AH-C-M02 12V 17A", categorySlug: "microondas" })!;
    expect(d.weightG).toBe(40);
    expect(d.lengthCm).toBeLessThanOrEqual(6);
  });
  it("quemador de estufa", () => {
    expect(estimateDims({ sku: "X", title: "Quemador Mabe Jumbo Ovni 222D6297", categorySlug: "estufas-hornos" })!.weightG).toBe(650);
  });
  it("motor ventilador de refrigerador", () => {
    expect(estimateDims({ sku: "X", title: "Motor ventilador para refrigerador LG Inverter", categorySlug: "refrigeracion" })!.weightG).toBe(480);
  });
  it("los kits multiplican por piezas", () => {
    const one = estimateDims({ sku: "X", title: "Fusible microondas alto voltaje", categorySlug: "microondas" })!;
    const kit = estimateDims({ sku: "X", title: "Kit 5 fusibles para microondas, alto voltaje", categorySlug: "microondas" })!;
    expect(kit.weightG).toBe(one.weightG * 5);
  });
  it("piezas chicas que mencionan el aparato no pesan como el aparato", () => {
    const w = (title: string, categorySlug = "microondas") => estimateDims({ sku: "X", title, categorySlug })!.weightG;
    expect(w("Antena de magnetrón con 2 micas para microondas")).toBeLessThan(100);
    expect(w("2 placas de mica Sidelite para magnetrón de microondas")).toBeLessThan(100);
    expect(w("Tuerca macho 1/4\" para tubería de válvula de minisplit", "minisplit")).toBe(15);
    expect(w("Actuador de válvula para boiler, diafragma", "calefaccion")).toBe(220);
  });
  it("sin palabra conocida usa el promedio de la categoría", () => {
    expect(estimateDims({ sku: "X", title: "Pieza rara", categorySlug: "lavadoras" })!.weightG).toBe(400);
  });
  it("sin categoría ni palabra conocida no inventa", () => {
    expect(estimateDims({ sku: "X", title: "Pieza rara", categorySlug: null })).toBeNull();
  });
});

describe("parseMeliDims", () => {
  it("lee atributos de paquete del vendedor", () => {
    const r = parseMeliDims([
      { id: "SELLER_PACKAGE_WEIGHT", value_name: "250 g" },
      { id: "SELLER_PACKAGE_LENGTH", value_name: "20 cm" },
      { id: "SELLER_PACKAGE_WIDTH", value_name: "15 cm" },
      { id: "SELLER_PACKAGE_HEIGHT", value_name: "5 cm" },
    ]);
    expect(r).toEqual({ weightG: 250, lengthCm: 20, widthCm: 15, heightCm: 5 });
  });
  it("convierte kg y mm", () => {
    const r = parseMeliDims([
      { id: "PACKAGE_WEIGHT", value_name: "1.2 kg" },
      { id: "PACKAGE_LENGTH", value_name: "300 mm" },
      { id: "PACKAGE_WIDTH", value_name: "10 cm" },
      { id: "PACKAGE_HEIGHT", value_name: "4 cm" },
    ]);
    expect(r).toEqual({ weightG: 1200, lengthCm: 30, widthCm: 10, heightCm: 4 });
  });
  it("sin peso devuelve null", () => {
    expect(parseMeliDims([{ id: "BRAND", value_name: "LG" }])).toBeNull();
  });
  it("usa shipping.dimensions (LxWxH,gramos) si no hay atributos de paquete", () => {
    expect(parseMeliDims([], "20x15x5,350")).toEqual({ weightG: 350, lengthCm: 20, widthCm: 15, heightCm: 5 });
    expect(parseMeliDims([], "basura")).toBeNull();
  });
});
