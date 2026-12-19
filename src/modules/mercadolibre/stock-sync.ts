import "server-only";
import { db } from "@/lib/db";
import { fetchListings } from "./importer";
import { indexBySku, planProduct, type MeliSnapshot, type ProductPlan } from "./stock-plan";

type ItemData = {
  shipping?: { logistic_type?: string };
  variations?: { id: number; available_quantity?: number; seller_custom_field?: string | null; attributes?: { id: string; value_name: string | null }[] }[];
};

export type SyncSummary = {
  activar: number;
  pausar: number;
  quedanActivos: number;
  cambiosStock: number;
  full: number;
  aliexpressSinTocar: number;
  publicaciones: number;
  cambios: { title: string; status: string; stock: string }[];
};

/** Lee todas las publicaciones de ML y calcula qué cambiaría en la tienda. No escribe productos. */
export async function buildStockPlan(): Promise<{ plans: ProductPlan[]; items: MeliSnapshot[] }> {
  await fetchListings(); // refresca MeliItem con el estado y la existencia actuales
  const rows = await db.meliItem.findMany();
  const items: MeliSnapshot[] = rows.map((r) => {
    const d = r.data as ItemData;
    return {
      itemId: r.itemId,
      status: r.status,
      available: r.available,
      isFull: d?.shipping?.logistic_type === "fulfillment",
      sku: r.sku,
      variations: (d?.variations ?? []).map((v) => ({
        id: String(v.id),
        available: v.available_quantity ?? 0,
        sku: v.attributes?.find((a) => a.id === "SELLER_SKU")?.value_name ?? v.seller_custom_field ?? null,
      })),
    };
  });
  const byId = new Map(items.map((i) => [i.itemId, i]));
  const bySku = indexBySku(items);

  const products = await db.product.findMany({
    where: { status: { not: "ARCHIVED" } },
    select: {
      id: true, title: true, status: true, origin: true,
      variants: {
        select: {
          id: true, sku: true,
          inventory: { select: { onHand: true }, take: 1 },
          listings: { where: { channel: "MERCADOLIBRE" }, select: { externalId: true, externalVariantId: true } },
        },
      },
    },
  });
  const plans = products.map((p) =>
    planProduct(
      { ...p, variants: p.variants.map((v) => ({ id: v.id, sku: v.sku, onHand: v.inventory[0]?.onHand ?? 0, listings: v.listings })) },
      byId,
      bySku,
    ),
  );
  return { plans, items };
}

const label = { DRAFT: "Borrador", ACTIVE: "Activo", PAUSED: "Pausado", ARCHIVED: "Archivado" } as const;

export function summarize(plans: ProductPlan[], items: MeliSnapshot[]): SyncSummary {
  const changed = plans.filter((p) => p.statusFrom !== p.statusTo || p.stock.length);
  return {
    activar: plans.filter((p) => p.statusTo === "ACTIVE" && p.statusFrom !== "ACTIVE").length,
    pausar: plans.filter((p) => p.statusTo === "PAUSED" && p.statusFrom !== "PAUSED").length,
    quedanActivos: plans.filter((p) => p.statusTo === "ACTIVE").length,
    cambiosStock: plans.reduce((n, p) => n + p.stock.length, 0),
    full: plans.filter((p) => p.stock.some((s) => s.full)).length,
    aliexpressSinTocar: plans.filter((p) => p.skipped === "aliexpress").length,
    publicaciones: items.length,
    cambios: changed.slice(0, 400).map((p) => ({
      title: p.title,
      status: p.statusFrom === p.statusTo ? label[p.statusTo] : `${label[p.statusFrom]} → ${label[p.statusTo]}`,
      stock: p.stock.map((s) => `${s.sku}: ${s.from} → ${s.to}${s.full ? " (Full)" : ""}`).join(", "),
    })),
  };
}

/** Aplica el plan: estado del producto + existencia (con movimiento de inventario por cada cambio). */
export async function applyStockPlan(plans: ProductPlan[], userId: string, jobId: string) {
  const location = await db.location.findFirstOrThrow();
  for (const p of plans) {
    if (p.statusFrom === p.statusTo && !p.stock.length) continue;
    await db.$transaction([
      ...(p.statusFrom !== p.statusTo ? [db.product.update({ where: { id: p.productId }, data: { status: p.statusTo } })] : []),
      ...p.stock.flatMap((s) => [
        db.inventoryLevel.upsert({
          where: { variantId_locationId: { variantId: s.variantId, locationId: location.id } },
          update: { onHand: s.to },
          create: { variantId: s.variantId, locationId: location.id, onHand: s.to },
        }),
        db.inventoryMovement.create({
          data: {
            variantId: s.variantId, type: "ADJUSTMENT", quantity: s.to - s.from, userId,
            refType: "meli-sync", refId: jobId,
            note: s.full ? "Sincronizado con Mercado Libre (Full: 5 piezas)" : "Sincronizado con Mercado Libre",
          },
        }),
      ]),
    ]);
  }
}
