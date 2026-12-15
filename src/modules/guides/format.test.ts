import { describe, expect, it } from "vitest";
import { guideSlug, parseGuide, parseSkus } from "./format";

describe("parseGuide", () => {
  it("subtítulos, párrafos, viñetas y pasos", () => {
    const body = "Intro línea uno\nsigue\n\n## Qué revisar\n- Bomba\n- Filtro\n\n1. Desconecta\n2. Revisa\nFin";
    expect(parseGuide(body)).toEqual([
      { type: "p", text: "Intro línea uno sigue" },
      { type: "h2", text: "Qué revisar" },
      { type: "ul", items: ["Bomba", "Filtro"] },
      { type: "ol", items: ["Desconecta", "Revisa"] },
      { type: "p", text: "Fin" },
    ]);
  });
  it("no interpreta HTML (queda como texto)", () => {
    expect(parseGuide("<script>x</script>")).toEqual([{ type: "p", text: "<script>x</script>" }]);
  });
});

describe("utilidades", () => {
  it("slug sin acentos", () => {
    expect(guideSlug("¿Mi lavadora no centrifuga?")).toBe("mi-lavadora-no-centrifuga");
  });
  it("SKUs sin repetir", () => {
    expect(parseSkus("A1, B2\nA1 c3")).toEqual(["A1", "B2", "c3"]);
  });
});
