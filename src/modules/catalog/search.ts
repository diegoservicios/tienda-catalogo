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
  const exact = terms.filter((t) => hay.includes(t));
  if (terms.length && exact.length === terms.length) return s + 10 + exact.length;
  // Errores de dedo ("lavadra", "wirlpool"): las palabras que faltan se comparan aproximadamente
  const words = [...new Set(hay.split(/[^a-z0-9ñ]+/).filter((w) => w.length >= 3))];
  const fuzzyOk = terms.every((t) => hay.includes(t) || (t.length >= 4 && words.some((w) => similar(t, w))));
  if (terms.length && fuzzyOk) s += 6 + terms.length;
  return s;
}

/** Errores permitidos según el largo de la palabra: 1 hasta 6 letras, 2 desde 7 */
const allowed = (len: number) => (len >= 7 ? 2 : 1);

/** ¿La palabra escrita se parece a esta palabra del producto? (también como inicio: "refri" → "refrigerador") */
export function similar(typed: string, word: string): boolean {
  const max = allowed(typed.length);
  if (Math.abs(typed.length - word.length) <= max && editDistance(typed, word, max) <= max) return true;
  // Comparar contra el inicio de palabras largas ("lavadra" ≈ "lavadoras")
  if (word.length > typed.length) {
    const head = word.slice(0, typed.length + 1);
    return editDistance(typed, head, max) <= max || editDistance(typed, word.slice(0, typed.length), max) <= max;
  }
  return false;
}

/** Distancia de edición (Levenshtein) con corte: deja de contar al pasar de `max` */
export function editDistance(a: string, b: string, max = Infinity): number {
  if (a === b) return 0;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      cur.push(v);
      if (v < rowMin) rowMin = v;
    }
    if (rowMin > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}
