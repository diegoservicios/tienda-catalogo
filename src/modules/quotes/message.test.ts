import { describe, expect, it } from "vitest";
import { buildQuoteMessage, customerWhatsapp, formatFolio, quoteTotal, whatsappUrl } from "./message";

const items = [
  { sku: "EAU63103301", title: "Bomba de desagüe LG", price: 450, qty: 2 },
  { sku: "WR50X10068", title: "Termostato Mabe", price: 320, qty: 1 },
];

describe("formatFolio", () => {
  it("rellena a 4 dígitos", () => expect(formatFolio(12)).toBe("COT-0012"));
  it("no recorta números grandes", () => expect(formatFolio(12345)).toBe("COT-12345"));
});

describe("quoteTotal", () => {
  it("suma precio × cantidad", () => expect(quoteTotal(items)).toBe(1220));
});

describe("buildQuoteMessage", () => {
  const msg = buildQuoteMessage({
    folio: "COT-0012",
    name: "Juan Pérez",
    phone: "9931112233",
    appliance: "LG WT13",
    postalCode: "86000",
    notes: "Urge",
    items,
  });

  it("incluye folio, líneas y total", () => {
    expect(msg).toContain("Hola, quiero cotizar (folio COT-0012):");
    expect(msg).toContain("• 2 × Bomba de desagüe LG — EAU63103301 — $450.00 c/u");
    expect(msg).toContain("• 1 × Termostato Mabe — WR50X10068 — $320.00");
    expect(msg).not.toContain("$320.00 c/u");
    expect(msg).toContain("Total aprox.: $1,220.00 (IVA incluido, sin envío)");
    expect(msg).toContain("Nombre: Juan Pérez · Tel: 9931112233 · Aparato: LG WT13 · C.P. 86000");
    expect(msg).toContain("Comentarios: Urge");
  });

  it("omite datos opcionales vacíos", () => {
    const m = buildQuoteMessage({ folio: "COT-0001", name: "Ana", phone: "1", items: [items[1]] });
    expect(m).not.toContain("Aparato:");
    expect(m).not.toContain("C.P.");
    expect(m).not.toContain("Comentarios:");
  });
});

describe("whatsappUrl", () => {
  it("usa solo dígitos y codifica el texto", () => {
    const text = "Hola & adiós #1?\nñ 😀";
    const url = whatsappUrl("+52 993 451 3689", text);
    expect(url.startsWith("https://wa.me/529934513689?text=")).toBe(true);
    expect(decodeURIComponent(url.split("?text=")[1])).toBe(text);
  });
});

describe("customerWhatsapp", () => {
  it("agrega 52 a un número mexicano de 10 dígitos", () => expect(customerWhatsapp("993 111 2233")).toBe("529931112233"));
  it("respeta números que ya traen lada de país", () => expect(customerWhatsapp("+52 993 111 2233")).toBe("529931112233"));
});

describe("piezas omitidas", () => {
  it("avisa cuántas piezas de la lista ya no están disponibles", () => {
    const m = buildQuoteMessage({ folio: "COT-0003", name: "Ana", phone: "9931112233", items: [items[0]], omitted: 2 });
    expect(m).toContain("(2 piezas de mi lista ya no aparecen disponibles)");
  });
  it("usa singular con una pieza y no dice nada sin omitidas", () => {
    expect(buildQuoteMessage({ folio: "C", name: "Ana", phone: "1", items: [items[0]], omitted: 1 })).toContain("(1 pieza de mi lista ya no aparece disponible)");
    expect(buildQuoteMessage({ folio: "C", name: "Ana", phone: "1", items: [items[0]] })).not.toContain("disponible)");
  });
});
