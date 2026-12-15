import type { Product } from "./types";
import { compact } from "./search";

/**
 * "Te puede servir también": piezas para el mismo aparato pesan más que la misma marca o categoría.
 * Ej. la bomba y el empaque que comparten modelo de lavadora salen primero.
 */
export function relatedScore(base: Product, other: Product): number {
  if (other.slug === base.slug) return -1;
  const models = new Set(base.compatibleModels.map(compact));
  const sharedModels = other.compatibleModels.filter((m) => models.has(compact(m))).length;
  let s = 0;
  if (sharedModels) s += 6 + Math.min(sharedModels, 4);
  if (other.category === base.category) s += 3;
  if (base.brand && other.brand === base.brand) s += 2;
  if (s === 0) return 0;
  if (other.stock > 0) s += 1;
  return s;
}

export function pickRelated(base: Product, all: Product[], limit = 4): Product[] {
  return all
    .map((p) => ({ p, s: relatedScore(base, p) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .slice(0, limit)
    .map((x) => x.p);
}
