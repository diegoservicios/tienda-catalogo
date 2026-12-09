/**
 * Puntuación de búsqueda (pura, sin base de datos): número de parte, SKU y modelo del aparato
 * pesan más que las palabras del título.
 */
export interface Searchable {
  title: string;
  brand?: string;
  description?: string;
  category: string;
  skus: string[];
  partNumbers: string[];
  compatibleModels: string[];
}

export const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
/** Quita espacios, guiones y puntos ("222-D6383" = "222D6383") */
export const compact = (s: string) => norm(s).replace(/[\s\-_./]/g, "");

/** Códigos más cortos que esto no cuentan cuando vienen dentro de lo que escribió el cliente */
const MIN_STORED_INSIDE = 5;
const MIN_QUERY = 3;

/**
 * ¿Lo que escribió el cliente corresponde a este código?
 * - Parte del código guardado ("63103301" → "EAU63103301").
 * - El código guardado dentro de lo escrito: el modelo de la etiqueta suele traer sufijos
 *   ("LT1000PXZA" → modelo guardado "LT1000P").
 */
export function codesMatch(query: string, code: string): boolean {
  const q = compact(query);
  const c = compact(code);
  if (!q || !c) return false;
  if (q.length >= MIN_QUERY && c.includes(q)) return true;
  return c.length >= MIN_STORED_INSIDE && q.includes(c);
}

export function searchScore(p: Searchable, query: string): number {
  const terms = norm(query).split(/\s+/).filter(Boolean);
  // La búsqueda completa y cada palabra larga (ej. "LG LT1000PXZA" → "LT1000PXZA")
  const candidates = [query, ...terms.filter((t) => t.length >= 4)];
  const any = (codes: string[]) => codes.some((c) => candidates.some((q) => codesMatch(q, c)));

  let s = 0;
  if (any(p.skus)) s += 50;
  if (any(p.partNumbers)) s += 40;
  // "LG LT1000P" también se compara como "LT1000P"
  if (any(p.compatibleModels.flatMap((m) => [m, ...m.split(/\s+/).filter((w) => w.length >= MIN_STORED_INSIDE)]))) s += 35;
  const hay = norm([p.title, p.brand ?? "", p.description ?? "", p.category].join(" "));
  const hits = terms.filter((t) => hay.includes(t)).length;
  if (terms.length && hits === terms.length) s += 10 + hits;
  return s;
}
