"use server";

import { revalidatePath } from "next/cache";
import { audit, requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { MAX_IMAGE_BYTES, detectImage, saveImage, storageMode } from "@/lib/storage";
import { MELI_PHOTO_PREFIX, isMeliPhoto } from "./photo-source";

const BATCH = 12;
const PARALLEL = 4;

export type PhotoBatch = { copied: number; failed: number; next: string | null; error?: string };

async function download(url: string): Promise<Buffer | null> {
  try {
    const res = await fetch(url, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(15_000) });
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    return buf.length <= MAX_IMAGE_BYTES && detectImage(buf) ? buf : null;
  } catch {
    return null;
  }
}

/**
 * Copia a Cloudinary una tanda de fotos de Mercado Libre, en orden de URL a partir de `after`.
 * La dirección de cada foto se cambia sólo cuando su copia ya está guardada; si no se puede
 * descargar, se queda la original. Si Cloudinary rechaza una subida, la tanda se detiene.
 */
export async function copyMeliPhotosAction(after: string): Promise<PhotoBatch> {
  const me = await requireStaff();
  if (storageMode() !== "cloudinary") return { copied: 0, failed: 0, next: null, error: "Falta configurar Cloudinary (CLOUDINARY_URL)." };

  const rows = await db.productImage.findMany({
    where: { url: { startsWith: MELI_PHOTO_PREFIX, gt: String(after ?? "") } },
    distinct: ["url"],
    orderBy: { url: "asc" },
    take: BATCH,
    select: { url: true },
  });
  let failed = 0;
  const changed: { from: string; to: string }[] = [];
  let error: string | undefined;

  for (let i = 0; i < rows.length && !error; i += PARALLEL) {
    await Promise.all(rows.slice(i, i + PARALLEL).map(async ({ url }) => {
      const buf = isMeliPhoto(url) ? await download(url) : null;
      if (!buf) { failed++; return; }
      try {
        const copy = await saveImage(buf, "productos");
        await db.productImage.updateMany({ where: { url }, data: { url: copy } });
        changed.push({ from: url, to: copy });
      } catch (e) {
        error = (e as Error).message;
      }
    }));
  }

  const next = !error && rows.length === BATCH ? rows[rows.length - 1].url : null;
  // Queda anotada la dirección original de cada foto, por si hay que regresarla
  if (changed.length) await audit(me.id, "product.images.copy_meli", "ProductImage", undefined, undefined, { changed, failed });
  if (!next) revalidatePath("/", "layout");
  return { copied: changed.length, failed, next, error };
}
