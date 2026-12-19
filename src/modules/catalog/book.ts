/**
 * Catálogo tipo libro: convierte las piezas en capítulos (aparato) → secciones (marca del aparato)
 * → páginas. Módulo puro: lo usan igual el visor web (/catalogo) y el generador del PDF.
 * Nunca lleva precios, existencias ni proveedor.
 */
import { CATEGORIES } from "./categories";
import { FAMOUS_BRANDS } from "./brands";

export type BookItem = {
  id: string;
  slug: string;
  title: string;
  image: string;
  partNumbers: string[];
  categorySlug: string | null;
  productBrand: string | null;
  /** Marcas ya clasificadas del producto (Product.brandNames, las mismas que usa el filtro de la tienda) */
  brandNames?: string[];
  compatible: { brand: string | null; model: string }[];
};
export type BookEntry = { id: string; slug: string; title: string; image: string; partNumbers: string[]; models: string[] };
export type BookSection = { brand: string; entries: BookEntry[] };
export type BookChapter = { slug: string; name: string; description: string; sections: BookSection[] };
export type BookPage =
  | { kind: "cover" }
  | { kind: "index"; chapters: { slug: string; name: string; page: number }[] }
  | { kind: "chapter"; chapter: { slug: string; name: string; description: string; brands: string[] } }
  | { kind: "items"; chapterName: string; brand: string; continued: boolean; entries: BookEntry[] }
  | { kind: "back" };

export const OTHER_BRANDS = "Otras marcas";
const OTHER_CHAPTER = { slug: "otras", name: "Otras refacciones", description: "Más piezas y refacciones que manejamos." };
// Incluye lo que los vendedores de Mercado Libre ponen en BRAND cuando no hay marca
const GENERIC = new Set(["generica", "generico", "generic", "sin marca", "universal", "otra", "otros", "otra marca", "oem", "original", "compatible", "alternativo", "alternativa", "unbranded", "no brand", "s m"]);

/** minúsculas, sin acentos, solo letras/números separados por un espacio */
const key = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9&]+/g, " ")
    .trim();

const CANONICAL = new Map(FAMOUS_BRANDS.map((b) => [key(b), b]));

export function normalizeBrand(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const k = key(raw);
  if (!k || GENERIC.has(k)) return null;
  const known = CANONICAL.get(k);
  if (known) return known;
  if (k.replace(/ /g, "").length <= 3) return k.toUpperCase();
  return k.replace(/\b[a-z]/g, (c) => c.toUpperCase());
}

/** Marcas de aparato a las que pertenece la pieza, en orden de confianza */
function brandsOf(it: BookItem, dictionary: Map<string, string>): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const c of it.compatible) {
    const b = normalizeBrand(c.brand);
    if (b) out.set(b, [...(out.get(b) ?? []), c.model]);
  }
  if (out.size) return out;
  const loose = it.compatible.map((c) => c.model);
  for (const b of it.brandNames ?? []) {
    const name = normalizeBrand(b);
    if (name) out.set(name, loose);
  }
  if (out.size) return out;
  const text = ` ${key(it.title)} `;
  for (const [k, name] of dictionary) if (text.includes(` ${k} `)) out.set(name, loose);
  const own = normalizeBrand(it.productBrand);
  if (own && !out.size) out.set(own, loose);
  if (!out.size) out.set(OTHER_BRANDS, loose);
  return out;
}

const byTitle = (a: BookEntry, b: BookEntry) => a.title.localeCompare(b.title, "es");
const bySection = (a: BookSection, b: BookSection) =>
  a.brand === OTHER_BRANDS ? 1 : b.brand === OTHER_BRANDS ? -1 : a.brand.localeCompare(b.brand, "es");

export function buildChapters(items: BookItem[]): BookChapter[] {
  const dictionary = new Map(CANONICAL);
  for (const it of items) {
    const b = normalizeBrand(it.productBrand);
    if (b) dictionary.set(key(b), b);
  }
  const known = new Set<string>(CATEGORIES.map((c) => c.slug));
  const groups = new Map<string, Map<string, BookEntry[]>>();
  for (const it of items) {
    const chapter = it.categorySlug && known.has(it.categorySlug) ? it.categorySlug : OTHER_CHAPTER.slug;
    const sections = groups.get(chapter) ?? new Map<string, BookEntry[]>();
    groups.set(chapter, sections);
    for (const [brand, models] of brandsOf(it, dictionary)) {
      const entry: BookEntry = { id: it.id, slug: it.slug, title: it.title, image: it.image, partNumbers: it.partNumbers, models };
      sections.set(brand, [...(sections.get(brand) ?? []), entry]);
    }
  }
  const meta = [...CATEGORIES.map((c) => ({ slug: c.slug, name: c.name, description: c.description })), OTHER_CHAPTER];
  return meta
    .filter((m) => groups.has(m.slug))
    .map((m) => ({
      ...m,
      sections: [...groups.get(m.slug)!].map(([brand, entries]) => ({ brand, entries: entries.sort(byTitle) })).sort(bySection),
    }));
}

export function paginate(chapters: BookChapter[], perPage = 9): BookPage[] {
  const body: BookPage[] = [];
  const index: { slug: string; name: string; page: number }[] = [];
  for (const ch of chapters) {
    index.push({ slug: ch.slug, name: ch.name, page: 3 + body.length }); // 1 portada, 2 índice
    body.push({ kind: "chapter", chapter: { slug: ch.slug, name: ch.name, description: ch.description, brands: ch.sections.map((s) => s.brand) } });
    for (const s of ch.sections) {
      for (let i = 0; i < s.entries.length; i += perPage) {
        body.push({ kind: "items", chapterName: ch.name, brand: s.brand, continued: i > 0, entries: s.entries.slice(i, i + perPage) });
      }
    }
  }
  return [{ kind: "cover" }, { kind: "index", chapters: index }, ...body, { kind: "back" }];
}

export function compatLabel(models: string[], max = 4): string {
  if (!models.length) return "";
  const rest = models.length - max;
  return models.slice(0, max).join(", ") + (rest > 0 ? ` +${rest} más` : "");
}

/** "529931234567" → "993 123 4567" (para mostrar el WhatsApp en el libro y el PDF) */
export function prettyPhone(n: string): string {
  const d = n.replace(/\D/g, "").replace(/^52(?=\d{10}$)/, "");
  return d.length === 10 ? `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}` : d;
}
