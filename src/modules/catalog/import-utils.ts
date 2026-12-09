import "server-only";
import { saveImage, MAX_IMAGE_BYTES } from "@/lib/storage";

/** Utilidades compartidas por los importadores (Mercado Libre, AliExpress) */

export const slugify = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 90);

const CATEGORY_WORDS: [string, RegExp][] = [
  ["microondas", /microondas|magnetr|microwave/],
  ["minisplit", /minisplit|mini split|aire acondicionado|inverter a\/?c|condensadora|evaporadora|air condition/],
  ["lavadoras", /lavadora|secadora|centrifug|agitador|tina |washing machine|dryer/],
  ["refrigeracion", /refriger|congelador|nevera|deshielo|frigobar|fridge|freezer/],
  ["estufas-hornos", /estufa|horno|quemador|parrilla|perilla|encendido|oven|stove|burner/],
  ["ventiladores", /ventilador|lasko|navia|mytek/],
  ["cocina", /licuadora|nutribullet|ninja|oster|vitamix|cafetera|olla|magefesa|extractor de jugo|blender/],
  ["calefaccion", /boiler|calentador|caldera|calefac|water heater/],
  ["electronica", /igbt|ipm|transistor|circuito|chip|modulo de potencia|pcb|placa electronica/],
  ["insumos", /pegamento|herramienta|soldadura|cinta|insumo/],
];

export function guessCategory(text: string) {
  const t = text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  return CATEGORY_WORDS.find(([, re]) => re.test(t))?.[0];
}

/** Descarga fotos https y las guarda en el almacenamiento de la tienda (Cloudinary o local) */
export async function downloadImages(srcs: string[], max: number) {
  const urls: string[] = [];
  for (const raw of srcs.slice(0, max)) {
    const src = raw.trim().replace(/^http:/, "https:").replace(/^\/\//, "https://");
    if (!src.startsWith("https://")) continue;
    try {
      const res = await fetch(src, { cache: "no-store" });
      if (!res.ok) continue;
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length > MAX_IMAGE_BYTES) continue;
      urls.push(await saveImage(buf, "productos"));
    } catch {
      // una foto que falla no detiene la importación
    }
  }
  return urls;
}

/** HTML de descripción del proveedor → texto plano (sin scripts, estilos ni imágenes) */
export function htmlToText(html: string) {
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h\d|tr)>/gi, "\n")
    .replace(/<li[^>]*>/gi, "• ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n\s*\n+/g, "\n\n")
    .trim();
}
