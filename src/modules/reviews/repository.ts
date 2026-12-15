import "server-only";
import { db } from "@/lib/db";
import { breakdown, REVIEWABLE_STATUSES } from "./rules";
import type { ReviewSource } from "@/generated/prisma/client";

export const REVIEWS_PER_PAGE = 10;

export async function reviewSummary(productId: string) {
  const rows = await db.review.findMany({ where: { productId, hidden: false }, select: { rating: true, videoUrl: true } });
  return { ...breakdown(rows.map((r) => r.rating)), withVideo: rows.filter((r) => r.videoUrl).length };
}

export async function listReviews(productId: string, opts: { page?: number; videoOnly?: boolean } = {}) {
  const page = Math.max(1, Math.min(500, Math.floor(opts.page ?? 1)));
  const where = { productId, hidden: false, ...(opts.videoOnly ? { videoUrl: { not: null } } : {}) };
  const [items, total] = await Promise.all([
    db.review.findMany({
      where,
      orderBy: [{ videoUrl: { sort: "asc", nulls: "last" } }, { reviewedAt: "desc" }],
      skip: (page - 1) * REVIEWS_PER_PAGE,
      take: REVIEWS_PER_PAGE,
      select: { id: true, source: true, rating: true, body: true, authorName: true, videoUrl: true, reviewedAt: true },
    }),
    db.review.count({ where }),
  ]);
  return { items, total, page, pages: Math.max(1, Math.ceil(total / REVIEWS_PER_PAGE)) };
}

/** Promedio y número de reseñas visibles, guardados en el producto para el catálogo */
export async function recomputeRating(productId: string) {
  const a = await db.review.aggregate({ where: { productId, hidden: false }, _avg: { rating: true }, _count: true });
  await db.product.update({ where: { id: productId }, data: { ratingAvg: a._avg.rating, ratingCount: a._count } });
}

/** Artículos entregados de este cliente que aún no tienen reseña (opcionalmente de un producto) */
export async function reviewableItems(userId: string, productId?: string) {
  return db.orderItem.findMany({
    where: {
      order: { userId, status: { in: [...REVIEWABLE_STATUSES] } },
      review: null,
      ...(productId ? { variant: { productId } } : {}),
    },
    select: { id: true, titleSnapshot: true, order: { select: { number: true } }, variant: { select: { productId: true, product: { select: { slug: true, title: true } } } } },
    orderBy: { id: "desc" },
    take: 50,
  });
}

export type ImportedReview = { productId: string; source: Exclude<ReviewSource, "STORE">; externalId: string; rating: number; body: string | null; authorName: string; reviewedAt: Date };

/** Guarda reseñas importadas sin duplicar (source + externalId). Devuelve cuántas eran nuevas. */
export async function saveImported(rows: ImportedReview[]) {
  let added = 0;
  const touched = new Set<string>();
  for (const r of rows) {
    const exists = await db.review.findUnique({ where: { source_externalId: { source: r.source, externalId: r.externalId } }, select: { id: true } });
    if (exists) continue;
    await db.review.create({ data: r });
    touched.add(r.productId);
    added++;
  }
  for (const id of touched) await recomputeRating(id);
  return added;
}
