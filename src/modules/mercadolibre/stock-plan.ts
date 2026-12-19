/**
 * Reglas para alinear la tienda con Mercado Libre (decisión del 18-dic-2026):
 * - Un producto queda ACTIVO solo si alguna de sus publicaciones en ML está activa y con existencia.
 * - Existencia de cada variante = la disponible en ML. Las publicaciones en Full cuentan siempre como 5.
 * - Los productos activos que ya no cumplen pasan a PAUSADO (no se borran).
 * - Los productos de AliExpress sin publicación en ML no se tocan (son otro canal).
 * Este archivo no usa la base de datos para poder probarse solo.
 */

export const FULL_STOCK = 5;

export type MeliSnapshot = {
  itemId: string;
  status: string;
  available: number;
  isFull: boolean;
  sku: string | null;
  variations: { id: string; available: number; sku: string | null }[];
};

export type PlanVariant = {
  id: string;
  sku: string;
  onHand: number;
  listings: { externalId: string; externalVariantId: string }[];
};

export type PlanProduct = {
  id: string;
  title: string;
  status: "DRAFT" | "ACTIVE" | "PAUSED" | "ARCHIVED";
  origin: "OWN" | "MERCADOLIBRE" | "ALIEXPRESS";
  variants: PlanVariant[];
};

export type VariantChange = { variantId: string; sku: string; from: number; to: number; full: boolean };
export type ProductPlan = {
  productId: string;
  title: string;
  linked: boolean;
  sellable: boolean;
  statusFrom: PlanProduct["status"];
  statusTo: PlanProduct["status"];
  stock: VariantChange[];
  skipped?: "aliexpress";
};

type Match = { item: MeliSnapshot; qty: number };

function matchesFor(v: PlanVariant, items: Map<string, MeliSnapshot>, bySku: Map<string, Match[]>): Match[] {
  const out: Match[] = [];
  for (const l of v.listings) {
    const item = items.get(l.externalId);
    if (!item) continue;
    const variation = l.externalVariantId ? item.variations.find((x) => x.id === l.externalVariantId) : undefined;
    out.push({ item, qty: variation ? variation.available : item.available });
  }
  if (out.length) return out;
  return bySku.get(v.sku.trim().toUpperCase()) ?? [];
}

export function indexBySku(items: MeliSnapshot[]): Map<string, Match[]> {
  const map = new Map<string, Match[]>();
  const add = (sku: string | null, m: Match) => {
    const k = sku?.trim().toUpperCase();
    if (!k) return;
    map.set(k, [...(map.get(k) ?? []), m]);
  };
  for (const item of items) {
    if (item.variations.length) for (const v of item.variations) add(v.sku, { item, qty: v.available });
    else add(item.sku, { item, qty: item.available });
  }
  return map;
}

const sellableQty = (m: Match) => (m.item.status !== "active" ? 0 : m.item.isFull ? FULL_STOCK : Math.max(0, m.qty));

export function planProduct(p: PlanProduct, items: Map<string, MeliSnapshot>, bySku: Map<string, Match[]>): ProductPlan {
  const perVariant = p.variants.map((v) => ({ v, matches: matchesFor(v, items, bySku) }));
  const linked = perVariant.some((x) => x.matches.length > 0);
  const base = { productId: p.id, title: p.title, linked, statusFrom: p.status };

  if (!linked && p.origin === "ALIEXPRESS") {
    return { ...base, sellable: false, statusTo: p.status, stock: [], skipped: "aliexpress" };
  }

  const stock: VariantChange[] = [];
  let sellable = false;
  for (const { v, matches } of perVariant) {
    if (!matches.length) continue; // variante sin publicación: no se toca
    const to = Math.max(...matches.map(sellableQty));
    if (to > 0) sellable = true;
    if (to !== v.onHand) stock.push({ variantId: v.id, sku: v.sku, from: v.onHand, to, full: matches.some((m) => m.item.isFull && m.item.status === "active") });
  }

  const statusTo = sellable ? "ACTIVE" : p.status === "ACTIVE" ? "PAUSED" : p.status;
  return { ...base, sellable, statusTo, stock };
}
