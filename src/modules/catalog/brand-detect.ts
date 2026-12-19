/**
 * Marcas por título (decisión del 19-dic-2026): si el título nombra una marca, el producto va en esa marca;
 * si nombra varias ("Supra Avera Axcent Rynox"), va en todas. El orden es el del título (la primera es la principal).
 * Sin marca en el título se usan las marcas conocidas que nombre la marca que ya tenía (la de Mercado Libre),
 * y se descarta lo que no es marca ("OEM", "8 MILIMETROS", "Genérica"…).
 */

type Rule = [name: string, alts: string];

// Los alias se comparan sobre el título normalizado (sin acentos, minúsculas); \b no sirve con acentos
const w = (alts: string) => alts;
const inText = (alts: string) => new RegExp(`(?:^|[^a-z0-9])(?:${alts})(?=$|[^a-z0-9])`);
const whole = (alts: string) => new RegExp(`^\\s*(?:${alts})\\s*$`);

export const BRAND_RULES: Rule[] = [
  // Línea blanca
  ["Mabe", w("mabe")],
  ["LG", w("lg")],
  ["Samsung", w("samsung")],
  ["Daewoo", w("daewoo")],
  ["Winia", w("winia")],
  ["Whirlpool", w("whirlpool|whirpool|wirlpool")],
  ["Maytag", w("maytag")],
  ["Kenmore", w("kenmore")],
  ["Acros", w("acros")],
  ["Frigidaire", w("frigidaire")],
  ["Electrolux", w("electrolux")],
  ["GE", w("ge|general electric")],
  ["Easy", w("easy")],
  ["Midea", w("midea")],
  ["Hisense", w("hisense")],
  ["Haier", w("haier")],
  ["Sharp", w("sharp")],
  ["Panasonic", w("panasonic")],
  ["Bosch", w("bosch")],
  // Estufas, parrillas y boilers
  ["Koblenz", w("koblenz")],
  ["Teka", w("teka")],
  ["IEM", w("iem")],
  ["Cinsa", w("cinsa")],
  ["Calorex", w("calorex")],
  ["Supra", w("supra")],
  ["Avera", w("avera")],
  ["Axcent", w("axcent")],
  ["Rynox", w("rynox|rinox")],
  ["Sabaf", w("sabaf")],
  ["Eltec", w("eltec")],
  ["Widesea", w("widesea")],
  // Ventiladores
  ["Man", w("man")],
  ["Mytek", w("mytek")],
  ["Taurus", w("taurus")],
  ["Solac", w("solac")],
  ["T-Fal", w("t-fal|tfal|t fal")],
  ["Navia", w("navia")],
  ["Lasko", w("lasko")],
  ["Sanyo", w("sanyo")],
  ["Betterware", w("betterware")],
  ["Efan", w("efan")],
  // Cocina
  ["Oster", w("oster")],
  ["Nutribullet", w("nutribullet|nutri bullet")],
  ["Ninja", w("ninja")],
  ["Vitamix", w("vitamix")],
  ["Magefesa", w("magefesa")],
  ["Hamilton Beach", w("hamilton beach")],
  ["Black+Decker", w("black ?(?:\\+|&|and)? ?decker")],
  // Minisplit
  ["Mirage", w("mirage")],
  ["Carrier", w("carrier")],
  ["York", w("york")],
  ["Trane", w("trane")],
  ["Gree", w("gree")],
  // Electrónica (fabricantes de componentes)
  ["Sanken", w("sanken")],
  ["Infineon", w("infineon")],
  ["Fairchild", w("fairchild")],
  ["Mitsubishi Electric", w("mitsubishi(?: electric)?")],
  ["Sanyou", w("sanyou")],
  ["NMB", w("nmb")],
  ["Chilong", w("chi ?long")],
];

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

/** Marcas que nombra el título, en el orden en que aparecen, sin repetir */
export function detectBrands(title: string): string[] {
  const t = norm(title);
  return BRAND_RULES.map(([name, alts]) => ({ name, at: t.search(inText(alts)) }))
    .filter((x) => x.at >= 0)
    .sort((a, b) => a.at - b.at)
    .map((x) => x.name)
    .filter((n, i, all) => all.indexOf(n) === i);
}

/** Marca conocida con su nombre correcto ("whirpool" → "Whirlpool"), o null si no es marca reconocida */
export function canonicalBrand(name: string | null | undefined): string | null {
  if (!name) return null;
  // Solo si el texto completo es esa marca (evita que "Universal orientales taurus" cuente como Taurus)
  const t = norm(name);
  return BRAND_RULES.find(([, alts]) => whole(alts).test(t))?.[0] ?? null;
}

/** Marcas finales de un producto: las del título; si no hay, las conocidas dentro de la marca actual */
export function classifyBrands(title: string, current?: string | null): string[] {
  const fromTitle = detectBrands(title);
  if (fromTitle.length) return fromTitle;
  return current ? detectBrands(current) : [];
}
