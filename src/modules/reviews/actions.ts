"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { cloudinaryCloudName, signVideoUpload, verifyVideo } from "@/lib/storage";
import type { FormState } from "@/components/forms";
import { recomputeRating, reviewableItems } from "./repository";
import { MAX_VIDEO_MB, publicName, REVIEW_FOLDER, reviewInput, VIDEO_FORMATS, videoPublicId } from "./rules";

/** Firma para subir el video directo a Cloudinary. Sólo para clientes con algo por reseñar. */
export async function videoUploadParamsAction() {
  const me = await getCurrentUser();
  if (!me) return { error: "Inicia sesión para dejar tu reseña." };
  if (!(await reviewableItems(me.id)).length) return { error: "Podrás dejar reseña cuando recibas tu pedido." };
  const p = signVideoUpload(REVIEW_FOLDER, VIDEO_FORMATS);
  if (!p) return { error: "Por ahora no se pueden subir videos. Deja tu reseña sin video." };
  return { params: p, maxBytes: MAX_VIDEO_MB * 1024 * 1024 };
}

export async function createReviewAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await getCurrentUser();
  if (!me) return { error: "Inicia sesión para dejar tu reseña." };
  const p = reviewInput.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0].message };
  const d = p.data;

  const item = (await reviewableItems(me.id)).find((i) => i.id === d.orderItemId);
  if (!item) return { error: "Este artículo no se puede reseñar (aún no se entrega o ya tiene reseña)." };

  if (d.videoUrl) {
    const cloud = cloudinaryCloudName();
    const publicId = cloud ? videoPublicId(d.videoUrl, cloud) : null;
    if (!publicId) return { error: "El video no es válido. Vuelve a subirlo." };
    const v = await verifyVideo(publicId, MAX_VIDEO_MB * 1024 * 1024);
    if (!v.ok) return { error: v.error };
  }

  const user = await db.user.findUniqueOrThrow({ where: { id: me.id }, select: { name: true, email: true } });
  try {
    await db.review.create({
      data: {
        productId: item.variant.productId,
        source: "STORE",
        rating: d.rating,
        body: d.body || null,
        authorName: publicName(user.name, user.email),
        videoUrl: d.videoUrl ?? null,
        userId: me.id,
        orderItemId: item.id,
      },
    });
  } catch {
    return { error: "Este artículo ya tiene reseña." }; // orderItemId es único (doble clic)
  }
  await recomputeRating(item.variant.productId);
  revalidatePath(`/producto/${item.variant.product.slug}`);
  revalidatePath("/productos");
  redirect(`/producto/${item.variant.product.slug}?gracias=1#resenas`);
}
