/**
 * Peso (g) y medidas (cm) ESTIMADOS de una refacción, ya empacada en su bolsa individual.
 * Se usan sólo mientras no haya datos reales (Mercado Libre o capturados a mano);
 * el panel los marca como "Estimado" para revisarlos.
 */

interface Dims { weightG: number; lengthCm: number; widthCm: number; heightCm: number }

const d = (weightG: number, l: number, w: number, h: number): Dims => ({ weightG, lengthCm: l, widthCm: w, heightCm: h });

/** Primer patrón que coincide con el título (sin acentos, minúsculas). Orden: de lo más específico a lo más general. */
const RULES: [RegExp, Dims][] = [
  // La pieza se nombra al inicio del título; "… para magnetrón / válvula de minisplit" no la vuelve pesada
  [/^(\d{1,2} |kit (de )?\d{1,2} )?(tuercas?|antenas?|micas?|placas? de mica|bujes?|carbones|escobillas|tornillos?|abrazaderas?|conectores?)\b/, d(15, 6, 4, 2)],
  [/^actuador/, d(220, 12, 8, 6)],
  [/motor.*(ventilador|evaporador|condensador).*refrig|motor ventilador/, d(480, 12, 10, 8)],
  [/motor.*plato|motor sincron/, d(150, 7, 6, 5)],
  [/motor.*(lavadora|bomba)|bomba de desague|bomba/, d(1200, 18, 12, 12)],
  [/motor/, d(600, 14, 10, 10)],
  [/magnetron/, d(900, 12, 10, 10)],
  [/transformador/, d(3500, 15, 12, 11)],
  [/quemador/, d(650, 18, 18, 6)],
  [/parrilla/, d(1500, 45, 25, 4)],
  [/resistencia.*(deshielo|cristal)|resistencia de vidrio/, d(180, 36, 6, 4)],
  [/resistencia/, d(250, 30, 8, 4)],
  [/compresor/, d(9000, 30, 25, 25)],
  [/tarjeta|placa (electronica|de control)|modulo de control/, d(250, 20, 15, 5)],
  [/modulo.*(ignicion|encendido)/, d(120, 10, 8, 5)],
  [/(igbt|ipm|circuito integrado|transistor|diodo|triac|mosfet)/, d(15, 6, 4, 2)],
  [/capacitor.*microondas|capacitor.*(alto voltaje|2100)/, d(120, 9, 6, 4)],
  [/capacitor/, d(80, 8, 5, 4)],
  [/fusible/, d(10, 6, 2, 2)],
  [/relay|relevador|rele\b/, d(40, 5, 4, 3)],
  [/termostato|bimetal|sensor|termistor|termofusible/, d(40, 8, 5, 3)],
  [/valvula.*(minisplit|servicio)|valvula de servicio/, d(120, 8, 5, 4)],
  [/valvula|electrovalvula|solenoide/, d(180, 10, 7, 5)],
  [/actuador/, d(220, 12, 8, 6)],
  [/tuerca|conector|abrazadera|tornillo|buje|carbones|escobillas|antena|mica/, d(15, 6, 4, 2)],
  [/empaque|junta|sello|o-ring/, d(80, 25, 25, 2)],
  [/perilla|boton/, d(25, 6, 6, 4)],
  [/cuello|soporte|base/, d(200, 15, 10, 8)],
  [/aspa|helice/, d(250, 40, 40, 5)],
  [/filtro/, d(300, 25, 10, 10)],
  [/banda|correa/, d(120, 20, 15, 2)],
  [/gas refrigerante|refrigerante r/, d(1500, 20, 12, 12)],
];

/** Promedio por categoría cuando ninguna palabra coincide */
const BY_CATEGORY: Record<string, Dims> = {
  refrigeracion: d(300, 15, 10, 8),
  lavadoras: d(400, 18, 12, 8),
  "estufas-hornos": d(300, 15, 12, 6),
  microondas: d(100, 10, 8, 5),
  minisplit: d(150, 10, 8, 5),
  ventiladores: d(150, 12, 8, 6),
  cocina: d(150, 15, 10, 5),
  calefaccion: d(200, 12, 8, 6),
  electronica: d(30, 8, 5, 3),
  insumos: d(300, 15, 10, 8),
};

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** "Kit 5 fusibles", "2 bujes", "(2 piezas)", "x4" → número de piezas */
function pieces(title: string) {
  const t = norm(title);
  const m = t.match(/\bkit (?:de )?(\d{1,2})\b/) ?? t.match(/^(\d{1,2}) /) ?? t.match(/\((\d{1,2}) (?:piezas|pzas|pz)\)/) ?? t.match(/\bx ?(\d{1,2})\b/) ?? t.match(/\b(\d{1,2}) (?:piezas|pzas|pz)\b/);
  const n = m ? Number(m[1]) : 1;
  return n >= 1 && n <= 50 ? n : 1;
}

export function estimateDims(p: { sku: string; title: string; categorySlug: string | null }): Dims | null {
  const t = norm(p.title);
  const hit = RULES.find(([re]) => re.test(t))?.[1] ?? (p.categorySlug ? BY_CATEGORY[p.categorySlug] : undefined);
  if (!hit) return null;
  const n = pieces(p.title);
  if (n === 1) return { ...hit };
  // Varias piezas en una bolsa: peso × n, se apilan sobre la medida más chica
  return { weightG: hit.weightG * n, lengthCm: hit.lengthCm, widthCm: hit.widthCm, heightCm: Math.min(hit.heightCm * n, hit.lengthCm * 2) };
}

// ───────────── Mercado Libre ─────────────

interface MeliAttr { id: string; value_name?: string | null; value_struct?: { number?: number; unit?: string } | null }

function toUnit(a: MeliAttr | undefined, kind: "g" | "cm"): number | null {
  if (!a) return null;
  const num = a.value_struct?.number ?? Number(String(a.value_name ?? "").replace(",", ".").match(/[\d.]+/)?.[0]);
  const unit = (a.value_struct?.unit ?? String(a.value_name ?? "").replace(/[\d.,\s]/g, "")).toLowerCase();
  if (!Number.isFinite(num) || num <= 0) return null;
  if (kind === "g") return Math.round(unit === "kg" ? num * 1000 : unit === "lb" ? num * 453.6 : num);
  return Math.round((unit === "mm" ? num / 10 : unit === "m" ? num * 100 : unit === "in" || unit === '"' ? num * 2.54 : num) * 10) / 10;
}

/** Peso y medidas del paquete según los atributos de la publicación (SELLER_PACKAGE_* o PACKAGE_*). */
export function parseMeliDims(attrs: MeliAttr[], shippingDims?: string | null): Dims | null {
  const fromAttrs = parseMeliAttrs(attrs);
  if (fromAttrs) return fromAttrs;
  // Respaldo: shipping.dimensions de la publicación, formato "LxWxH,gramos" (cm y g)
  const m = shippingDims?.match(/^\s*([\d.]+)x([\d.]+)x([\d.]+),(\d+)\s*$/);
  if (!m) return null;
  const [l, w, h, g] = m.slice(1).map(Number);
  return g > 0 ? { weightG: g, lengthCm: l, widthCm: w, heightCm: h } : null;
}

function parseMeliAttrs(attrs: MeliAttr[]): Dims | null {
  const get = (k: string) => attrs.find((a) => a.id === `SELLER_PACKAGE_${k}`) ?? attrs.find((a) => a.id === `PACKAGE_${k}`);
  const weightG = toUnit(get("WEIGHT"), "g");
  if (!weightG) return null;
  const [l, w, h] = [toUnit(get("LENGTH"), "cm"), toUnit(get("WIDTH"), "cm"), toUnit(get("HEIGHT"), "cm")];
  return { weightG, lengthCm: l ?? 0, widthCm: w ?? 0, heightCm: h ?? 0 };
}
