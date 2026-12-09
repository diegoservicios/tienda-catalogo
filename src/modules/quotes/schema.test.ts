import { describe, expect, it } from "vitest";
import { parseQuoteStatus, pickAvailableLines, quoteInputSchema } from "./schema";

const base = { name: "Juan", phone: "9931112233", items: [{ sku: "A", qty: 1 }] };
const ok = (v: unknown) => quoteInputSchema.safeParse(v).success;

describe("quoteInputSchema", () => {
  it("acepta una cotización mínima", () => expect(ok(base)).toBe(true));
  it("rechaza lista vacía", () => expect(ok({ ...base, items: [] })).toBe(false));
  it("rechaza más de 30 líneas", () =>
    expect(ok({ ...base, items: Array.from({ length: 31 }, (_, i) => ({ sku: `S${i}`, qty: 1 })) })).toBe(false));
  it("acepta 30 líneas", () =>
    expect(ok({ ...base, items: Array.from({ length: 30 }, (_, i) => ({ sku: `S${i}`, qty: 1 })) })).toBe(true));
  it("rechaza qty 0 y 100, acepta 99", () => {
    expect(ok({ ...base, items: [{ sku: "A", qty: 0 }] })).toBe(false);
    expect(ok({ ...base, items: [{ sku: "A", qty: 100 }] })).toBe(false);
    expect(ok({ ...base, items: [{ sku: "A", qty: 99 }] })).toBe(true);
  });
  it("rechaza qty decimal", () => expect(ok({ ...base, items: [{ sku: "A", qty: 1.5 }] })).toBe(false));
  it("exige nombre de al menos 2 letras", () => expect(ok({ ...base, name: "A" })).toBe(false));
  it("exige teléfono de 8 a 15 dígitos", () => {
    expect(ok({ ...base, phone: "123" })).toBe(false);
    expect(ok({ ...base, phone: "+52 993 111 2233" })).toBe(true);
    expect(ok({ ...base, phone: "1234567890123456" })).toBe(false);
  });
  it("código postal opcional de 5 dígitos", () => {
    expect(ok({ ...base, postalCode: "" })).toBe(true);
    expect(ok({ ...base, postalCode: "86000" })).toBe(true);
    expect(ok({ ...base, postalCode: "860" })).toBe(false);
  });
});

describe("pickAvailableLines", () => {
  it("usa precio y título de la base y omite SKU inexistentes", () => {
    const found = new Map([["A", { title: "Nuevo título", price: 500 }]]);
    expect(pickAvailableLines([{ sku: "A", qty: 2 }, { sku: "X", qty: 1 }], found)).toEqual([
      { sku: "A", title: "Nuevo título", price: 500, qty: 2 },
    ]);
  });
});

describe("normalización del teléfono", () => {
  it("guarda solo dígitos para que el límite por hora no se brinque con espacios", () => {
    const r = quoteInputSchema.parse({ ...base, phone: "+52 (993) 111-2233" });
    expect(r.phone).toBe("529931112233");
  });
});

describe("parseQuoteStatus", () => {
  it("acepta los 4 estados", () => {
    for (const s of ["NEW", "ANSWERED", "WON", "LOST"]) expect(parseQuoteStatus(s)).toBe(s);
  });
  it("rechaza cualquier otro valor", () => {
    expect(parseQuoteStatus("DONE")).toBeNull();
    expect(parseQuoteStatus(null)).toBeNull();
  });
});
