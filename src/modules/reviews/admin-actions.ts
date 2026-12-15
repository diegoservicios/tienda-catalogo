"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { audit, requireStaff } from "@/lib/auth";
import type { FormState } from "@/components/forms";
import { getAccount, meliConfig } from "@/modules/mercadolibre/client";
import { parseReviewRows } from "./import-csv";
import { importMeliReviews } from "./meli";
import { recomputeRating, saveImported } from "./repository";

const refresh = async (productId: string) => {
  const p = await db.product.findUnique({ where: { id: productId }, select: { slug: true } });
  revalidatePath("/admin/resenas");
  revalidatePath("/productos");
  if (p) revalidatePath(`/producto/${p.slug}`);
};

/** Ocultar o volver a mostrar una reseña (no hay aprobación previa: se publican solas). */
export async function toggleReviewAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireStaff();
  const id = String(fd.get("id") ?? "");
  const r = await db.review.findUnique({ where: { id }, select: { id: true, hidden: true, productId: true } });
  if (!r) return { error: "La reseña ya no existe." };
  await db.review.update({ where: { id }, data: { hidden: !r.hidden } });
  await recomputeRating(r.productId);
  await audit(me.id, r.hidden ? "review.show" : "review.hide", "Review", id);
  await refresh(r.productId);
  return { ok: r.hidden ? "Reseña visible de nuevo." : "Reseña oculta." };
}

export async function importMeliReviewsAction(_: FormState, _fd: FormData): Promise<FormState> {
  const me = await requireStaff();
  if (!meliConfig() || (await getAccount())?.status !== "CONNECTED") return { error: "Conecta tu cuenta de Mercado Libre primero (Panel → Mercado Libre)." };
  const r = await importMeliReviews();
  await audit(me.id, "review.import.meli", "Review", "bulk", undefined, r);
  revalidatePath("/admin/resenas");
  revalidatePath("/productos");
  if (!r.items) return { error: "No hay publicaciones de Mercado Libre vinculadas. Impórtalas en Panel → Mercado Libre." };
  return { ok: `${r.added} reseña(s) nuevas de ${r.items} publicación(es)${r.seen > r.added ? ` (${r.seen - r.added} ya estaban)` : ""}.${r.failed.length ? ` No se pudieron leer: ${r.failed.slice(0, 5).join(", ")}.` : ""}` };
}

export async function importAeReviewsAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireStaff();
  const { rows, errors } = parseReviewRows(String(fd.get("text") ?? "").slice(0, 500_000));
  if (!rows.length) return { error: errors[0] ?? "Pega al menos una reseña." };
  const variants = await db.variant.findMany({ where: { sku: { in: [...new Set(rows.map((r) => r.sku))] } }, select: { sku: true, productId: true } });
  const productOf = new Map(variants.map((v) => [v.sku.toLowerCase(), v.productId]));
  const unknown = [...new Set(rows.filter((r) => !productOf.has(r.sku.toLowerCase())).map((r) => r.sku))];
  if (unknown.length) return { error: `No existen en la tienda estos SKU: ${unknown.slice(0, 10).join(", ")}. Corrígelos y vuelve a intentar.` };
  const added = await saveImported(
    rows.map((r) => ({ productId: productOf.get(r.sku.toLowerCase())!, source: "ALIEXPRESS", externalId: r.externalId, rating: r.rating, body: r.body, authorName: r.authorName, reviewedAt: r.reviewedAt })),
  );
  await audit(me.id, "review.import.aliexpress", "Review", "bulk", undefined, { added, rows: rows.length });
  revalidatePath("/admin/resenas");
  revalidatePath("/productos");
  return { ok: `${added} reseña(s) agregadas${rows.length > added ? ` (${rows.length - added} ya estaban)` : ""}.${errors.length ? ` Renglones omitidos: ${errors.slice(0, 3).join(" ")}` : ""}` };
}
