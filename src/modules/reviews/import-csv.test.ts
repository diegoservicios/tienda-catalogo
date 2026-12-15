import { describe, expect, it } from "vitest";
import { parseReviewRows } from "./import-csv";

describe("parseReviewRows", () => {
  it("lee CSV con encabezado y comillas", () => {
    const r = parseReviewRows('sku,estrellas,texto,nombre,fecha\nAE-1,5,"Llegó rápido, muy bien",Ana,2026-11-02\nAE-2,4,Bien,,');
    expect(r.errors).toEqual([]);
    expect(r.rows).toHaveLength(2);
    expect(r.rows[0]).toMatchObject({ sku: "AE-1", rating: 5, body: "Llegó rápido, muy bien", authorName: "Ana" });
    expect(r.rows[0].reviewedAt.toISOString().slice(0, 10)).toBe("2026-11-02");
    expect(r.rows[1].authorName).toBe("Comprador de AliExpress");
  });

  it("acepta texto pegado de una hoja de cálculo (tabuladores) sin encabezado", () => {
    const r = parseReviewRows("AE-1\t3\tRegular\tLuis\t02/11/2026");
    expect(r.rows[0]).toMatchObject({ sku: "AE-1", rating: 3, body: "Regular", authorName: "Luis" });
    expect(r.rows[0].reviewedAt.getMonth()).toBe(10); // noviembre, formato día/mes/año
  });

  it("reporta estrellas fuera de rango y sku vacío con su renglón", () => {
    const r = parseReviewRows("AE-1,9,x\n,5,y");
    expect(r.rows).toHaveLength(0);
    expect(r.errors).toEqual(["Renglón 1: estrellas deben ser de 1 a 5.", "Renglón 2: falta el SKU."]);
  });

  it("fecha inválida usa hoy y el id externo es estable", () => {
    const a = parseReviewRows("AE-1,5,Hola,Ana,mañana").rows[0];
    const b = parseReviewRows("AE-1,5,Hola,Ana,mañana").rows[0];
    expect(Math.abs(a.reviewedAt.getTime() - Date.now())).toBeLessThan(60_000);
    expect(a.externalId).toBe(b.externalId);
    expect(a.externalId).not.toBe(parseReviewRows("AE-1,5,Hola!,Ana").rows[0].externalId);
  });

  it("limita a 500 renglones", () => {
    const r = parseReviewRows(Array.from({ length: 501 }, () => "AE-1,5,x").join("\n"));
    expect(r.rows).toHaveLength(500);
    expect(r.errors[0]).toMatch(/500/);
  });
});
