/**
 * Marcas que se muestran en la portada ("Refacciones para todas las marcas").
 * Solo nombres: no se usan logotipos registrados.
 */
export const FAMOUS_BRANDS = [
  "Mabe",
  "Whirlpool",
  "LG",
  "Samsung",
  "GE",
  "Frigidaire",
  "Electrolux",
  "Acros",
  "Easy",
  "Koblenz",
  "Midea",
  "Hisense",
  "Daewoo",
  "Teka",
  "Oster",
  "Calorex",
];

const key = (s: string) => s.trim().toLowerCase();

/** Con piezas en catálogo filtra por marca; si no, busca el nombre */
export function brandHref(name: string, stocked: string[]): string {
  const match = stocked.find((b) => key(b) === key(name));
  return match ? `/productos?marca=${encodeURIComponent(match)}` : `/productos?q=${encodeURIComponent(name)}`;
}

/** Famosas primero; después las del catálogo que no estén en la lista, en orden alfabético */
export function brandsForHome(stocked: string[]): string[] {
  const seen = new Set(FAMOUS_BRANDS.map(key));
  const extra = [...new Map(stocked.filter((b) => !seen.has(key(b))).map((b) => [key(b), b])).values()];
  return [...FAMOUS_BRANDS, ...extra.sort((a, b) => a.localeCompare(b, "es"))];
}
