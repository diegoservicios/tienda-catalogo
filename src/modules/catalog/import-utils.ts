import "server-only";
import { saveImage, storageMode, MAX_IMAGE_BYTES } from "@/lib/storage";
import { cleanImageUrls } from "./image-urls";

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

/**
 * Descarga fotos https y las guarda en el almacenamiento de la tienda (Cloudinary o local).
 * Sin almacenamiento (Vercel sin CLOUDINARY_URL) o si una foto no se puede guardar,
 * se enlaza la foto original del proveedor en lugar de perderla.
 */
export async function downloadImages(srcs: string[], max: number) {
  const clean = cleanImageUrls(srcs, max);
  if (storageMode() === "none") return clean;
  const urls: string[] = [];
  for (const src of clean) {
    try {
      const res = await fetch(src, { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length > MAX_IMAGE_BYTES) throw new Error("muy grande");
      urls.push(await saveImage(buf, "productos"));
    } catch {
      urls.push(src); // una foto que no se pudo guardar se enlaza directo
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
