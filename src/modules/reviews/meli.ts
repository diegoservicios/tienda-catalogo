import "server-only";
import { db } from "@/lib/db";
import { meliGet } from "@/modules/mercadolibre/client";
import { saveImported, type ImportedReview } from "./repository";

interface MeliReview { id: number | string; date_created?: string; title?: string | null; content?: string | null; rate?: number; status?: string }
interface MeliReviewPage { paging?: { total?: number; offset?: number; limit?: number }; reviews?: MeliReview[] }

const PAGE = 50;
const MAX_PER_ITEM = 500;

/**
 * Trae las opiniones de tus publicaciones de Mercado Libre (GET /reviews/item/{id}) y las guarda
 * en el producto vinculado. No duplica: cada reseña guarda su id de Mercado Libre.
 */
export async function importMeliReviews() {
  const listings = await db.externalListing.findMany({
    where: { channel: "MERCADOLIBRE" },
    select: { externalId: true, variant: { select: { productId: true } } },
  });
  const byItem = new Map<string, string>(); // publicación → producto
  for (const l of listings) if (!byItem.has(l.externalId)) byItem.set(l.externalId, l.variant.productId);

  let added = 0;
  let seen = 0;
  const failed: string[] = [];
  for (const [itemId, productId] of byItem) {
    const rows: ImportedReview[] = [];
    try {
      for (let offset = 0; offset < MAX_PER_ITEM; offset += PAGE) {
        const page = await meliGet<MeliReviewPage>(`/reviews/item/${encodeURIComponent(itemId)}?limit=${PAGE}&offset=${offset}`);
        for (const r of page.reviews ?? []) {
          if (!r.rate || r.rate < 1 || r.rate > 5 || (r.status && r.status !== "published")) continue;
          const body = [r.title, r.content].map((x) => x?.trim()).filter(Boolean).join(". ");
          rows.push({
            productId,
            source: "MERCADOLIBRE",
            externalId: String(r.id),
            rating: Math.round(r.rate),
            body: body ? body.slice(0, 2000) : null,
            authorName: "Comprador de Mercado Libre",
            reviewedAt: r.date_created ? new Date(r.date_created) : new Date(),
          });
        }
        if (!page.reviews?.length || offset + PAGE >= (page.paging?.total ?? 0)) break;
      }
    } catch {
      failed.push(itemId);
    }
    seen += rows.length;
    added += await saveImported(rows);
  }
  return { items: byItem.size, seen, added, failed };
}
