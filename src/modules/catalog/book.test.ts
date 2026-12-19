import { describe, expect, it } from "vitest";
import { buildChapters, compatLabel, normalizeBrand, OTHER_BRANDS, paginate, prettyPhone, type BookItem } from "./book";

let n = 0;
const item = (over: Partial<BookItem> = {}): BookItem => ({
  id: `p${++n}`,
  slug: `p${n}`,
  title: over.title ?? `Pieza ${n}`,
  image: "/img.jpg",
  partNumbers: [],
  categorySlug: "refrigeracion",
  productBrand: null,
  compatible: [],
  ...over,
});

describe("normalizeBrand", () => {
  it("unifica mayúsculas, espacios y acentos", () => {
    expect(normalizeBrand("MABE")).toBe("Mabe");
    expect(normalizeBrand(" Mabe ")).toBe("Mabe");
    expect(normalizeBrand("mabé")).toBe("Mabe");
  });
  it("marcas cortas van en mayúsculas", () => expect(normalizeBrand("lg")).toBe("LG"));
  it("genéricas o vacías son null", () => {
    for (const b of ["Genérica", "SIN MARCA", "generico", "Universal", "", "  ", null, undefined]) expect(normalizeBrand(b)).toBeNull();
  });
});

describe("buildChapters", () => {
  it("una pieza compatible con varias marcas sale en cada sección con solo sus modelos", () => {
    const [ch] = buildChapters([
      item({ compatible: [{ brand: "Mabe", model: "RM1" }, { brand: "GE", model: "G2" }, { brand: "mabe", model: "RM3" }] }),
    ]);
    expect(ch.sections.map((s) => s.brand)).toEqual(["GE", "Mabe"]);
    expect(ch.sections[0].entries[0].models).toEqual(["G2"]);
    expect(ch.sections[1].entries[0].models).toEqual(["RM1", "RM3"]);
  });

  it("sin compatibles y marca genérica va a Otras marcas, al final", () => {
    const [ch] = buildChapters([item({ productBrand: "Genérica" }), item({ productBrand: "Whirlpool" })]);
    expect(ch.sections.map((s) => s.brand)).toEqual(["Whirlpool", OTHER_BRANDS]);
  });

  it("detecta las marcas de aparato nombradas en el título", () => {
    const [ch] = buildChapters([item({ title: "Motor ventilador refrigerador Mabe GE 12v", productBrand: "Genérica" })]);
    expect(ch.sections.map((s) => s.brand)).toEqual(["GE", "Mabe"]);
  });

  it("no confunde palabras que contienen una marca", () => {
    const [ch] = buildChapters([item({ title: "Gerente de lugar", productBrand: null })]);
    expect(ch.sections.map((s) => s.brand)).toEqual([OTHER_BRANDS]);
  });

  it("sin aparato o con aparato desconocido va a Otras refacciones, el último capítulo", () => {
    const chs = buildChapters([item({ categorySlug: null }), item({ categorySlug: "zzz" }), item({ categorySlug: "lavadoras" })]);
    expect(chs.map((c) => c.slug)).toEqual(["lavadoras", "otras"]);
    expect(chs[1].name).toBe("Otras refacciones");
  });

  it("sigue el orden de las categorías y omite las vacías", () => {
    const chs = buildChapters([item({ categorySlug: "microondas" }), item({ categorySlug: "refrigeracion" })]);
    expect(chs.map((c) => c.slug)).toEqual(["refrigeracion", "microondas"]);
  });

  it("ordena las piezas por título dentro de cada marca", () => {
    const [ch] = buildChapters([item({ title: "Zeta", productBrand: "LG" }), item({ title: "Alfa", productBrand: "LG" })]);
    expect(ch.sections[0].entries.map((e) => e.title)).toEqual(["Alfa", "Zeta"]);
  });
});

describe("paginate", () => {
  it("catálogo vacío: portada, índice y contraportada", () => {
    expect(paginate([])).toEqual([{ kind: "cover" }, { kind: "index", chapters: [] }, { kind: "back" }]);
  });

  it("parte una marca larga en páginas de 9 marcadas como continuación", () => {
    const items = Array.from({ length: 20 }, () => item({ productBrand: "LG" }));
    const pages = paginate(buildChapters(items));
    const itemPages = pages.filter((p) => p.kind === "items");
    expect(itemPages.map((p) => (p.kind === "items" ? [p.entries.length, p.continued] : null))).toEqual([
      [9, false],
      [9, true],
      [2, true],
    ]);
  });

  it("nunca mezcla marcas en una página", () => {
    const pages = paginate(buildChapters([item({ productBrand: "LG" }), item({ productBrand: "Mabe" })]));
    expect(pages.filter((p) => p.kind === "items")).toHaveLength(2);
  });

  it("el índice apunta (1-based) a la portadilla de cada capítulo", () => {
    const pages = paginate(buildChapters([item({ categorySlug: "lavadoras" }), item({ categorySlug: "microondas" })]));
    const index = pages[1];
    if (index.kind !== "index") throw new Error("la página 2 debe ser el índice");
    for (const c of index.chapters) {
      const target = pages[c.page - 1];
      expect(target.kind === "chapter" && target.chapter.slug).toBe(c.slug);
    }
    expect(pages.at(-1)).toEqual({ kind: "back" });
  });
});

describe("compatLabel", () => {
  it("muestra hasta 4 modelos y cuenta el resto", () => expect(compatLabel(["a", "b", "c", "d", "e", "f"])).toBe("a, b, c, d +2 más"));
  it("vacío sin modelos", () => expect(compatLabel([])).toBe(""));
});

describe("prettyPhone", () => {
  it("quita la lada 52 y separa en grupos", () => expect(prettyPhone("529931234567")).toBe("993 123 4567"));
  it("deja tal cual otros formatos", () => expect(prettyPhone("+1 555 0100")).toBe("15550100"));
});

describe("marcas de relleno de Mercado Libre", () => {
  it("OEM, Original, Compatible, Alternativo, Unbranded y No brand cuentan como sin marca", () => {
    for (const b of ["OEM", "Original", "Compatible", "Alternativo", "Unbranded", "No brand", "Generic"]) expect(normalizeBrand(b)).toBeNull();
  });
  it("una marca de relleno no crea secciones por aparecer en el título", () => {
    const [ch] = buildChapters([item({ title: "Empaque olla Magefesa, original", productBrand: "Magefesa" }), item({ productBrand: "Original" })]);
    expect(ch.sections.map((s) => s.brand)).toEqual(["Magefesa", OTHER_BRANDS]);
  });
});

describe("marcas guardadas del producto (brandNames)", () => {
  it("usa las marcas ya clasificadas del producto antes que adivinar por el título", () => {
    const [ch] = buildChapters([item({ title: "Perilla estufa Mabe", brandNames: ["Supra", "Avera"], productBrand: "Mabe" })]);
    expect(ch.sections.map((s) => s.brand)).toEqual(["Avera", "Supra"]);
  });
  it("sin marcas guardadas sigue detectando por el título", () => {
    const [ch] = buildChapters([item({ title: "Perilla estufa Mabe", brandNames: [] })]);
    expect(ch.sections.map((s) => s.brand)).toEqual(["Mabe"]);
  });
});
