import { describe, expect, it } from "vitest";
import { checkCompat, fitsModel, normModel } from "./compat";

const models = ["Mabe LMA79113VBAB0", "LMH72201WBAB0"];

describe("checkCompat", () => {
  it("encuentra el modelo sin importar espacios, guiones ni mayúsculas", () => {
    expect(checkCompat("lma-79113 vbab0", models)).toEqual({ result: "yes", matches: ["Mabe LMA79113VBAB0"] });
  });
  it("acepta un modelo más largo (con sufijo) o uno parcial suficiente", () => {
    expect(checkCompat("LMH72201WBAB0XX", models).result).toBe("yes");
    expect(checkCompat("LMH722", models).result).toBe("yes");
  });
  it("también compara con números de parte", () => {
    expect(checkCompat("wh23x10030", [], ["WH23X10030"]).result).toBe("yes");
  });
  it("no / sin lista / muy corto", () => {
    expect(checkCompat("WT1234", models)).toEqual({ result: "no" });
    expect(checkCompat("WT1234", [])).toEqual({ result: "unknown" });
    expect(checkCompat("LM", models)).toEqual({ result: "short" });
  });
  it("normaliza", () => {
    expect(normModel(" ab-12.c/3 ")).toBe("AB12C3");
    expect(fitsModel("LMA79113VBAB0", models)).toBe(true);
  });
});
