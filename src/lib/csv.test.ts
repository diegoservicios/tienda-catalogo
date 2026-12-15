import { describe, expect, it } from "vitest";
import { parseDelimited } from "./csv";
import { parseCsv } from "@/modules/catalog/csv";

describe("parseDelimited", () => {
  it("coma, comillas con coma y salto de línea, comillas escapadas", () => {
    expect(parseDelimited('a,b\n"x, y","línea 1\nlínea 2"\n"dice ""hola""",z')).toEqual([
      ["a", "b"],
      ["x, y", "línea 1\nlínea 2"],
      ['dice "hola"', "z"],
    ]);
  });
  it("punto y coma (Excel en español) y BOM", () => {
    expect(parseDelimited("﻿sku;precio\r\nA1;10,5\r\n")).toEqual([["sku", "precio"], ["A1", "10,5"]]);
  });
  it("tabuladores (pegado de una hoja de cálculo)", () => {
    expect(parseDelimited("A1\t5\tTexto, con coma")).toEqual([["A1", "5", "Texto, con coma"]]);
  });
  it("salta renglones vacíos", () => {
    expect(parseDelimited("a,b\n\n , \nc,d\n")).toEqual([["a", "b"], ["c", "d"]]);
  });
});

describe("parseCsv del catálogo", () => {
  it("normaliza encabezados con acentos y separa filas", () => {
    expect(parseCsv("SKU;Título;Precio\nA1;Relay;99")).toEqual({ header: ["sku", "titulo", "precio"], rows: [["A1", "Relay", "99"]] });
  });
  it("también acepta lo pegado de una hoja de cálculo (tabuladores)", () => {
    expect(parseCsv("sku\tprecio\nA1\t99")).toEqual({ header: ["sku", "precio"], rows: [["A1", "99"]] });
  });
});
