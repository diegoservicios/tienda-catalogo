import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { localPathFor } from "@/lib/storage";

const SIDE = 320;
const QUALITY = 65;

async function readSource(url: string, fetcher: typeof fetch): Promise<Buffer | null> {
  if (url.startsWith("/")) {
    const file = localPathFor(url) ?? (url.startsWith("/media/") ? null : path.join(process.cwd(), "public", path.normalize(url).replace(/^([/\\])+/, "")));
    if (!file || !file.startsWith(process.cwd())) return null;
    return readFile(file);
  }
  const res = await fetcher(url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) return null;
  return Buffer.from(await res.arrayBuffer());
}

/** Foto lista para el PDF: JPEG ligero de 320 px máx.; null si no se pudo leer (el PDF pone un recuadro gris). */
export async function toPdfJpeg(url: string, fetcher: typeof fetch = fetch): Promise<Buffer | null> {
  try {
    const src = await readSource(url, fetcher);
    if (!src) return null;
    return await sharp(src).rotate().resize(SIDE, SIDE, { fit: "inside", withoutEnlargement: true }).flatten({ background: "#ffffff" }).jpeg({ quality: QUALITY }).toBuffer();
  } catch {
    return null;
  }
}

/** Convierte muchas fotos con concurrencia limitada; devuelve url → JPEG (o null) */
export async function toPdfJpegs(urls: string[], concurrency = 8, fetcher: typeof fetch = fetch): Promise<Map<string, Buffer | null>> {
  const unique = [...new Set(urls)];
  const out = new Map<string, Buffer | null>();
  let next = 0;
  const worker = async () => {
    while (next < unique.length) {
      const url = unique[next++];
      out.set(url, await toPdfJpeg(url, fetcher));
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, unique.length) }, worker));
  return out;
}
