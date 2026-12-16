import "server-only";
import { db } from "@/lib/db";

/**
 * Termina ofertas: regresa el precio normal y quita el "precio antes".
 * Sin filtro, termina sólo las que ya vencieron (se llama al cargar la tienda, en el checkout y por cron).
 */
export async function endOffers(where: { productId?: string } = {}): Promise<number> {
  const variants = await db.variant.findMany({
    where: where.productId ? { productId: where.productId, offerEndsAt: { not: null } } : { offerEndsAt: { lte: new Date() } },
    select: { id: true, regularPrice: true },
  });
  if (!variants.length) return 0;
  await db.$transaction(
    variants.map((v) =>
      db.variant.update({
        where: { id: v.id },
        data: { ...(v.regularPrice != null ? { price: v.regularPrice } : {}), compareAtPrice: null, regularPrice: null, offerEndsAt: null },
      }),
    ),
  );
  return variants.length;
}

/** Versión que nunca rompe la página que la llama */
export const expireOffersSafe = () => endOffers().catch((e) => { console.error("[ofertas]", e); return 0; });
