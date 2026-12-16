import { describe, expect, it } from "vitest";
import { abandonedCartDue, boughtTogether, freeShippingProgress, msiOffer, timeLeft, validateInvoice, validateOffer } from "./rules";

describe("msiOffer", () => {
  const s = { msiMonths: 6, msiMinAmount: 300 };
  it("divide el precio entre los meses, redondeando al centavo hacia arriba", () => {
    expect(msiOffer(1000, s)).toEqual({ months: 6, monthly: 166.67 });
  });
  it("no ofrece MSI abajo del mínimo ni sin meses configurados", () => {
    expect(msiOffer(299, s)).toBeNull();
    expect(msiOffer(1000, { msiMonths: null, msiMinAmount: 0 })).toBeNull();
    expect(msiOffer(1000, { msiMonths: 1, msiMinAmount: 0 })).toBeNull();
  });
});

describe("freeShippingProgress", () => {
  it("dice cuánto falta", () => {
    expect(freeShippingProgress(850, 1000)).toEqual({ reached: false, missing: 150, percent: 85 });
  });
  it("al llegar, ya es gratis", () => {
    expect(freeShippingProgress(1200, 1000)).toEqual({ reached: true, missing: 0, percent: 100 });
  });
  it("sin monto configurado o sin piezas de tu almacén no muestra nada", () => {
    expect(freeShippingProgress(500, null)).toBeNull();
    expect(freeShippingProgress(0, 1000)).toBeNull();
  });
});

describe("validateOffer", () => {
  const now = new Date("2026-12-16T12:00:00Z");
  it("acepta una oferta válida", () => {
    expect(validateOffer({ regularPrice: 500, offerPrice: 399, endsAt: new Date("2026-12-20T00:00:00Z"), now })).toBeNull();
  });
  it("rechaza precio igual o mayor, fecha pasada o demasiado larga", () => {
    expect(validateOffer({ regularPrice: 500, offerPrice: 500, endsAt: new Date("2026-12-20"), now })).toMatch(/menor/);
    expect(validateOffer({ regularPrice: 500, offerPrice: 400, endsAt: new Date("2026-12-01"), now })).toMatch(/futuro/);
    expect(validateOffer({ regularPrice: 500, offerPrice: 400, endsAt: new Date("2027-06-01"), now })).toMatch(/90 días/);
  });
});

describe("timeLeft", () => {
  const now = new Date("2026-12-16T12:00:00Z");
  it("formatea días, horas y minutos", () => {
    expect(timeLeft(new Date("2026-12-18T17:30:00Z"), now)).toBe("2 d 5 h");
    expect(timeLeft(new Date("2026-12-16T15:20:00Z"), now)).toBe("3 h 20 min");
    expect(timeLeft(new Date("2026-12-16T12:15:00Z"), now)).toBe("15 min");
    expect(timeLeft(new Date("2026-12-16T11:00:00Z"), now)).toBeNull();
  });
});

describe("abandonedCartDue", () => {
  const now = new Date("2026-12-16T12:00:00Z");
  const h = (n: number) => new Date(now.getTime() - n * 3_600_000);
  it("toca recordatorio tras las horas configuradas si no hubo pedido", () => {
    expect(abandonedCartDue({ updatedAt: h(3), items: 2, lastOrderAt: null }, 2, now)).toBe(true);
    expect(abandonedCartDue({ updatedAt: h(3), items: 2, lastOrderAt: h(10) }, 2, now)).toBe(true);
  });
  it("no toca si es muy pronto, muy viejo, está vacío o ya compró", () => {
    expect(abandonedCartDue({ updatedAt: h(1), items: 2, lastOrderAt: null }, 2, now)).toBe(false);
    expect(abandonedCartDue({ updatedAt: h(80), items: 2, lastOrderAt: null }, 2, now)).toBe(false);
    expect(abandonedCartDue({ updatedAt: h(3), items: 0, lastOrderAt: null }, 2, now)).toBe(false);
    expect(abandonedCartDue({ updatedAt: h(3), items: 2, lastOrderAt: h(1) }, 2, now)).toBe(false);
  });
});

describe("boughtTogether", () => {
  it("ordena por cuántas veces se compraron juntos", () => {
    const orders = [["a", "b", "c"], ["a", "b"], ["a", "d"], ["b", "c"], ["a", "a", "c"]];
    expect(boughtTogether("a", orders)).toEqual(["b", "c", "d"]);
    expect(boughtTogether("a", orders, 1)).toEqual(["b"]);
    expect(boughtTogether("z", orders)).toEqual([]);
  });
});

describe("validateInvoice", () => {
  const ok = { rfc: "XAXX010101000", legalName: "Juan Pérez", taxRegime: "612", postalCode: "86000", cfdiUse: "G03" };
  it("acepta datos válidos (persona física y moral)", () => {
    expect(validateInvoice(ok)).toBeNull();
    expect(validateInvoice({ ...ok, rfc: "ABC010101AB1", taxRegime: "601" })).toBeNull();
  });
  it("detecta RFC, C.P. y régimen incorrectos", () => {
    expect(validateInvoice({ ...ok, rfc: "123" })).toMatch(/RFC/);
    expect(validateInvoice({ ...ok, postalCode: "860" })).toMatch(/5 dígitos/);
    expect(validateInvoice({ ...ok, taxRegime: "601" })).toMatch(/empresa/);
    expect(validateInvoice({ ...ok, rfc: "ABC010101AB1", taxRegime: "612" })).toMatch(/persona física/);
  });
});
