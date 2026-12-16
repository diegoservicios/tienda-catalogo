/** Normaliza las direcciones de fotos de un proveedor: sólo https, sin repetidas, máximo `max`. */
export function cleanImageUrls(srcs: string[], max: number) {
  const out: string[] = [];
  for (const raw of srcs) {
    const src = raw.trim().replace(/^http:/, "https:").replace(/^\/\//, "https://");
    if (!src.startsWith("https://") || out.includes(src)) continue;
    out.push(src);
    if (out.length >= max) break;
  }
  return out;
}
