import "server-only";
import { cache } from "react";
import { db } from "@/lib/db";
import type { CategoryKey, Product, ProductFilters } from "./types";

/**
 * Catálogo público, leído de PostgreSQL (solo productos ACTIVOS).
 * Para ~500 productos se filtra en memoria por solicitud; al crecer el catálogo
 * se cambia a búsqueda de texto completo en Postgres sin cambiar estas firmas.
 */

const loadAll = cache(async (): Promise<Product[]> => {
  const rows = await db.product.findMany({
    where: { status: "ACTIVE" },
    include: {
      brand: true,
      category: true,
      images: { orderBy: { sortOrder: "asc" } },
      compatible: true,
      variants: {
        where: { isActive: true },
        include: { inventory: true, supplierOffers: true, listings: { where: { channel: "ALIEXPRESS" }, select: { lastStock: true } } },
        orderBy: { id: "asc" },
      },
    },
    orderBy: { createdAt: "desc" },
  });
  return rows
    .filter((r) => r.variants.length > 0)
    .map((r) => {
      const variants = r.variants.map((x) => ({
        sku: x.sku,
        title: x.title,
        price: Number(x.price),
        compareAtPrice: x.compareAtPrice ? Number(x.compareAtPrice) : undefined,
        stock:
          r.origin === "ALIEXPRESS"
            ? Math.min(99, x.listings[0]?.lastStock ?? 0) // última existencia leída de AliExpress; se reconfirma al pagar
            : x.inventory.reduce((n, l) => n + Math.max(0, l.onHand - l.reserved), 0),
      }));
      // Variante por defecto: la más barata con existencia; si no hay, la principal
      const inStock = variants.filter((x) => x.stock > 0);
      const def = inStock.length ? inStock.reduce((a, b) => (b.price < a.price ? b : a)) : variants[0];
      const v = r.variants.find((x) => x.sku === def.sku)!;
      const offer = v.supplierOffers[0];
      return {
        slug: r.slug,
        variants,
        sku: v.sku,
        title: r.title,
        description: r.description ?? undefined,
        category: (r.category?.slug ?? "insumos") as CategoryKey,
        brand: r.brand?.name,
        partNumbers: r.partNumbers,
        compatibleModels: r.compatible.map((c) => (c.brand ? `${c.brand} ${c.model}` : c.model)),
        price: def.price,
        compareAtPrice: def.compareAtPrice,
        stock: variants.reduce((n, x) => n + x.stock, 0),
        origin: r.origin,
        images: r.images.map((i) => i.url),
        featured: r.featured,
        supplierEtaDays: offer?.estDaysMin && offer?.estDaysMax ? [offer.estDaysMin, offer.estDaysMax] : undefined,
      } satisfies Product;
    });
});

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
/** Quita espacios, guiones y puntos para comparar números de parte ("222-D6383" = "222D6383") */
const compact = (s: string) => norm(s).replace(/[\s\-_.\/]/g, "");

function score(p: Product, q: string): number {
  const terms = norm(q).split(/\s+/).filter(Boolean);
  const cq = compact(q);
  let s = 0;
  if (cq && p.variants.some((v) => compact(v.sku).includes(cq))) s += 50;
  if (cq && p.partNumbers.some((pn) => compact(pn).includes(cq))) s += 40;
  if (cq && p.compatibleModels.some((m) => compact(m).includes(cq))) s += 35;
  const hay = norm([p.title, p.brand ?? "", p.description ?? "", p.category].join(" "));
  const hits = terms.filter((t) => hay.includes(t)).length;
  if (hits === terms.length) s += 10 + hits;
  return s;
}

export async function listProducts(f: ProductFilters = {}): Promise<Product[]> {
  let items = [...(await loadAll())];
  if (f.category) items = items.filter((p) => p.category === f.category);
  if (f.brands?.length) items = items.filter((p) => p.brand && f.brands!.includes(p.brand));
  if (f.min != null) items = items.filter((p) => p.price >= f.min!);
  if (f.max != null) items = items.filter((p) => p.price <= f.max!);
  if (f.inStock) items = items.filter((p) => p.stock > 0);

  if (f.q?.trim()) {
    const scored = items.map((p) => ({ p, s: score(p, f.q!) })).filter((x) => x.s > 0);
    scored.sort((a, b) => b.s - a.s);
    items = scored.map((x) => x.p);
  }

  switch (f.sort) {
    case "precio-asc":
      items.sort((a, b) => a.price - b.price);
      break;
    case "precio-desc":
      items.sort((a, b) => b.price - a.price);
      break;
    case "nombre":
      items.sort((a, b) => a.title.localeCompare(b.title, "es"));
      break;
    default:
      if (!f.q) items.sort((a, b) => Number(b.stock > 0) - Number(a.stock > 0));
  }
  return items;
}

export async function getProduct(slug: string): Promise<Product | undefined> {
  return (await loadAll()).find((p) => p.slug === slug);
}

export async function getFeatured(limit = 8): Promise<Product[]> {
  return (await loadAll()).filter((p) => p.featured && p.stock > 0).slice(0, limit);
}

export async function getRelated(p: Product, limit = 4): Promise<Product[]> {
  return (await loadAll())
    .filter((x) => x.slug !== p.slug && (x.category === p.category || (p.brand && x.brand === p.brand)))
    .sort((a, b) => Number(b.stock > 0) - Number(a.stock > 0))
    .slice(0, limit);
}

export async function listBrands(category?: string): Promise<string[]> {
  const set = new Set(
    (await loadAll())
      .filter((p) => !category || p.category === category)
      .map((p) => p.brand)
      .filter((b): b is string => !!b),
  );
  return [...set].sort((a, b) => a.localeCompare(b, "es"));
}

export async function countByCategory(): Promise<Record<string, number>> {
  return (await loadAll()).reduce<Record<string, number>>((acc, p) => {
    acc[p.category] = (acc[p.category] ?? 0) + 1;
    return acc;
  }, {});
}
