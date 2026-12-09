"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit, requireStaff } from "@/lib/auth";
import { deleteImage } from "@/lib/storage";
import type { FormState } from "@/components/forms";

async function refresh(productId: string) {
  revalidatePath(`/admin/productos/${productId}`);
  revalidatePath("/", "layout");
}

export async function removeImageAction(fd: FormData) {
  const me = await requireStaff();
  const img = await db.productImage.findUnique({ where: { id: String(fd.get("id")) } });
  if (!img) return;
  await db.productImage.delete({ where: { id: img.id } });
  // Si ninguna otra foto usa el mismo archivo, se borra del almacenamiento local
  if (!(await db.productImage.count({ where: { url: img.url } }))) await deleteImage(img.url);
  await audit(me.id, "product.images.delete", "Product", img.productId, { url: img.url });
  await refresh(img.productId);
}

/** Mueve una foto una posición (dir = -1 izquierda / +1 derecha). La primera es la portada. */
export async function moveImageAction(fd: FormData) {
  await requireStaff();
  const img = await db.productImage.findUnique({ where: { id: String(fd.get("id")) } });
  if (!img) return;
  const dir = Number(fd.get("dir")) < 0 ? -1 : 1;
  const all = await db.productImage.findMany({ where: { productId: img.productId }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }] });
  const i = all.findIndex((x) => x.id === img.id);
  const j = i + dir;
  if (j < 0 || j >= all.length) return;
  [all[i], all[j]] = [all[j], all[i]];
  await db.$transaction(all.map((x, idx) => db.productImage.update({ where: { id: x.id }, data: { sortOrder: idx } })));
  await refresh(img.productId);
}

const urlSchema = z.object({
  productId: z.string().min(1),
  url: z.string().trim().url("URL no válida").refine((u) => u.startsWith("https://"), "La URL debe empezar con https://"),
});

export async function addImageUrlAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireStaff();
  const parsed = urlSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { productId, url } = parsed.data;
  const count = await db.productImage.count({ where: { productId } });
  if (count >= 12) return { error: "Máximo 12 fotos por producto." };
  await db.productImage.create({ data: { productId, url, sortOrder: count } });
  await audit(me.id, "product.images.add_url", "Product", productId, undefined, { url });
  await refresh(productId);
  return { ok: "Foto agregada." };
}
