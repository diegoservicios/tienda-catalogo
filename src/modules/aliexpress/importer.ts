import "server-only";
import { db } from "@/lib/db";
import { getAliExpressSettings, salePrice } from "@/lib/settings";
import { aeMarginCandidate, aePriceWithoutShipping, aeRepriceCandidate } from "./shipping";
import { downloadImages, guessCategory, htmlToText, slugify } from "@/modules/catalog/import-utils";
import type { Prisma } from "@/generated/prisma/client";
import { getProduct, getShipping, type AeProduct, type AeShipping } from "./api";

/**
 * Productos de AliExpress (dropshipping): se importan como BORRADOR con costo real del proveedor
 * (producto + envío a México) y precio calculado con tu margen. La existencia se toma de AliExpress
 * y se vuelve a revisar al comprar.
 */

export interface Preview {
  productId: string;
  title: string;
  images: string[];
  storeName?: string;
  status: string;
  shipping: AeShipping | null;
  shippingOptions: AeShipping[];
  skus: { skuId: string; title: string; cost: number; stock: number; suggested: number | null }[];
  alreadyImported: { productId: string; title: string } | null;
  suggestedCategory?: string;
}

async function load(productId: string): Promise<{ p: AeProduct; ship: AeShipping | null; options: AeShipping[] }> {
  const p = await getProduct(productId);
  if (!p.skus.length) throw new Error("El producto no tiene variantes disponibles.");
  const firstInStock = p.skus.find((s) => s.stock > 0) ?? p.skus[0];
  let options: AeShipping[] = [];
  try {
    options = await getShipping(productId, firstInStock.skuId, 1);
  } catch {
    options = [];
  }
  return { p, ship: options[0] ?? null, options };
}

export async function previewProduct(productId: string): Promise<Preview> {
  const [{ p, ship, options }, settings] = await Promise.all([load(productId), getAliExpressSettings()]);
  const existing = await db.externalListing.findFirst({ where: { channel: "ALIEXPRESS", externalId: productId }, include: { variant: { include: { product: true } } } });
  return {
    productId,
    title: p.title,
    images: p.images.slice(0, 8),
    storeName: p.storeName,
    status: p.status,
    shipping: ship,
    shippingOptions: options.slice(0, 5),
    skus: p.skus.map((s) => ({
      skuId: s.skuId,
      title: s.title || "Única",
      cost: Math.round(s.price * 100) / 100, // sin envío: el envío se cobra aparte en el checkout
      stock: s.stock,
      suggested: settings.marginPercent != null ? salePrice(s.price, settings.marginPercent) : null,
    })),
    alreadyImported: existing ? { productId: existing.variant.product.id, title: existing.variant.product.title } : null,
    suggestedCategory: guessCategory(p.title),
  };
}

async function supplierId() {
  const s = await db.supplier.findFirst({ where: { type: "ALIEXPRESS" } });
  return (s ?? (await db.supplier.create({ data: { type: "ALIEXPRESS", name: "AliExpress" } }))).id;
}

export async function importProduct(opts: { productId: string; skuIds: string[]; categorySlug?: string; logistics?: string; userId: string }) {
  const settings = await getAliExpressSettings();
  if (settings.marginPercent == null) throw new Error("Primero captura tu margen de ganancia en esta página.");
  const dup = await db.externalListing.findFirst({ where: { channel: "ALIEXPRESS", externalId: opts.productId }, include: { variant: true } });
  if (dup) return { productId: dup.variant.productId, created: false };

  // Se vuelve a consultar a AliExpress: nunca se confía en precios enviados desde el navegador
  const { p, options } = await load(opts.productId);
  const ship = options.find((o) => o.code === opts.logistics) ?? options[0] ?? null;
  if (!ship) throw new Error("AliExpress no ofrece envío a México para este producto.");
  const chosen = p.skus.filter((s) => opts.skuIds.includes(s.skuId));
  if (!chosen.length) throw new Error("Elige al menos una variante.");

  const category = await db.category.findUnique({ where: { slug: opts.categorySlug || guessCategory(p.title) || "insumos" } });
  const base = slugify(p.title) || `aliexpress-${p.productId}`;
  let slug = base;
  for (let i = 2; await db.product.findUnique({ where: { slug }, select: { id: true } }); i++) slug = `${base}-${i}`;
  const images = await downloadImages(p.images, 8);
  const supplier = await supplierId();
  const url = `https://www.aliexpress.com/item/${p.productId}.html`;

  const product = await db.$transaction(async (tx) => {
    const prod = await tx.product.create({
      data: {
        slug,
        title: p.title.slice(0, 200),
        description: htmlToText(p.description).slice(0, 20000) || null,
        origin: "ALIEXPRESS",
        status: "DRAFT",
        ...(category ? { category: { connect: { id: category.id } } } : {}),
        partNumbers: [],
        images: { create: images.map((u, i) => ({ url: u, alt: p.title.slice(0, 120), sortOrder: i })) },
        attributes: { create: p.attributes.slice(0, 30).map((a) => ({ name: a.name.slice(0, 80), value: a.value.slice(0, 200) })) },
      },
    });
    for (const [i, s] of chosen.entries()) {
      let sku = `AE-${p.productId}${chosen.length > 1 ? `-${i + 1}` : ""}`;
      for (let n = 2; await tx.variant.findUnique({ where: { sku }, select: { id: true } }); n++) sku = `AE-${p.productId}-${i + 1}-${n}`;
      const cost = Math.round(s.price * 100) / 100; // el envío (ship.fee) se cobra aparte en el checkout
      const v = await tx.variant.create({
        data: {
          productId: prod.id,
          sku,
          title: chosen.length > 1 || p.skus.length > 1 ? s.title || null : null,
          price: salePrice(cost, settings.marginPercent!),
          cost,
          weightG: p.weightKg ? Math.round(p.weightKg * 1000) : null,
          lengthCm: p.dims?.l, widthCm: p.dims?.w, heightCm: p.dims?.h,
        },
      });
      await tx.externalListing.create({
        data: {
          variantId: v.id, channel: "ALIEXPRESS", externalId: p.productId, externalVariantId: s.skuId, url,
          status: p.status, lastPrice: cost, lastStock: s.stock, lastSyncedAt: new Date(),
          raw: { skuAttr: s.skuAttr, logistics: ship.code, company: ship.company } as Prisma.InputJsonValue,
        },
      });
      await tx.supplierOffer.create({
        data: {
          variantId: v.id, supplierId: supplier, cost: s.price, shippingCost: ship.fee, currency: "MXN",
          estDaysMin: ship.minDays, estDaysMax: ship.maxDays,
          marginPercent: settings.marginPercent!, maxCostIncreasePercent: settings.maxIncreasePercent, shippingSeparate: true, lastCheckedAt: new Date(),
        },
      });
    }
    return prod;
  });
  await db.auditLog.create({ data: { userId: opts.userId, action: "aliexpress.import", entity: "Product", entityId: product.id, after: { productId: p.productId, skus: chosen.length } } });
  return { productId: product.id, created: true };
}

interface RepriceRow { variantId: string; sku: string; title: string; price: number; newPrice: number; shippingCost: number }

/**
 * Productos importados cuando el envío iba dentro del precio: precio nuevo = producto × (1 + margen).
 * Sólo propone; el cambio lo confirma el dueño (applyAeRepriceAction).
 */
export async function repricePlan(): Promise<RepriceRow[]> {
  const settings = await getAliExpressSettings();
  const variants = await db.variant.findMany({
    where: { product: { origin: "ALIEXPRESS", status: { not: "ARCHIVED" } }, supplierOffers: { some: {} } },
    include: { product: { select: { title: true } }, supplierOffers: { take: 1, orderBy: { id: "asc" } } },
  });
  const rows: RepriceRow[] = [];
  for (const v of variants) {
    const o = v.supplierOffers[0];
    const margin = o.marginPercent != null ? Number(o.marginPercent) : settings.marginPercent;
    if (margin == null) continue;
    const newPrice = aeRepriceCandidate({ price: Number(v.price), cost: Number(o.cost), shippingCost: Number(o.shippingCost), marginPercent: margin, shippingSeparate: o.shippingSeparate });
    if (newPrice != null) rows.push({ variantId: v.id, sku: v.sku, title: v.title ? `${v.product.title} – ${v.title}` : v.product.title, price: Number(v.price), newPrice, shippingCost: Number(o.shippingCost) });
  }
  return rows;
}

export interface MarginRow { variantId: string; sku: string; title: string; price: number; newPrice: number; cost: number }

/**
 * Productos de AliExpress ya importados cuyo precio no es costo × (1 + margen actual de Reglas de precio).
 * Sólo propone; el cambio lo confirma el dueño (applyAeMarginAction).
 */
export async function marginPlan(): Promise<MarginRow[]> {
  const settings = await getAliExpressSettings();
  if (settings.marginPercent == null) return [];
  const variants = await db.variant.findMany({
    where: { product: { origin: "ALIEXPRESS", status: { not: "ARCHIVED" } }, supplierOffers: { some: {} }, offerEndsAt: null },
    include: { product: { select: { title: true } }, supplierOffers: { take: 1, orderBy: { id: "asc" } } },
  });
  const rows: MarginRow[] = [];
  for (const v of variants) {
    const o = v.supplierOffers[0];
    const newPrice = aeMarginCandidate({ price: Number(v.price), cost: Number(o.cost), marginPercent: settings.marginPercent, shippingSeparate: o.shippingSeparate });
    if (newPrice != null) rows.push({ variantId: v.id, sku: v.sku, title: v.title ? `${v.product.title} – ${v.title}` : v.product.title, price: Number(v.price), newPrice, cost: Number(o.cost) });
  }
  return rows;
}

/** Productos de AliExpress que quedaron sin ninguna foto (p. ej. importados cuando no había dónde guardarlas) */
export async function aeProductsWithoutImages() {
  return db.product.findMany({
    where: { origin: "ALIEXPRESS", images: { none: {} }, variants: { some: { listings: { some: { channel: "ALIEXPRESS" } } } } },
    select: { id: true, title: true, variants: { select: { listings: { where: { channel: "ALIEXPRESS" }, select: { externalId: true }, take: 1 } } } },
  });
}

/** Vuelve a pedir las fotos a AliExpress para los productos que no tienen ninguna. No toca los que ya tienen fotos. */
export async function refetchMissingImages(limit = 25) {
  const products = (await aeProductsWithoutImages()).slice(0, limit);
  let fixed = 0;
  const failed: string[] = [];
  for (const prod of products) {
    const aeId = prod.variants.flatMap((v) => v.listings)[0]?.externalId;
    if (!aeId) continue;
    try {
      const p = await getProduct(aeId);
      const images = await downloadImages(p.images, 8);
      if (!images.length) throw new Error("sin fotos");
      // por si mientras tanto alguien subió fotos a mano
      if (await db.productImage.count({ where: { productId: prod.id } })) continue;
      await db.productImage.createMany({ data: images.map((url, i) => ({ productId: prod.id, url, alt: prod.title.slice(0, 120), sortOrder: i })) });
      fixed++;
    } catch {
      failed.push(prod.title);
    }
  }
  return { fixed, failed, pending: Math.max(0, (await aeProductsWithoutImages()).length) };
}

interface SyncChange { product: string; sku: string; change: string }

/**
 * Revisa en AliExpress existencia y costo de todo lo importado.
 * - Existencia: se actualiza siempre.
 * - Costo: se actualiza; si subió más que el tope, el producto se PAUSA (no se vende con pérdida).
 * - Precio de venta: sólo cambia solo si activaste "Ajustar el precio automáticamente" (costo × (1 + margen));
 *   así no se pausa por subir el costo. Productos en oferta o con el envío dentro del precio no se tocan.
 */
export async function syncAliExpress(limit = 40) {
  const settings = await getAliExpressSettings();
  const listings = await db.externalListing.findMany({
    where: { channel: "ALIEXPRESS" },
    include: { variant: { include: { product: true, supplierOffers: true } } },
    orderBy: { lastSyncedAt: { sort: "asc", nulls: "first" } },
  });
  const byProduct = new Map<string, typeof listings>();
  for (const l of listings) byProduct.set(l.externalId, [...(byProduct.get(l.externalId) ?? []), l]);
  const changes: SyncChange[] = [];
  let checked = 0;
  for (const [aeId, ls] of [...byProduct.entries()].slice(0, limit)) {
    checked++;
    let p: AeProduct | null = null;
    try {
      p = await getProduct(aeId);
    } catch (e) {
      changes.push({ product: ls[0].variant.product.title, sku: ls[0].variant.sku, change: `No se pudo consultar: ${(e as Error).message}` });
    }
    for (const l of ls) {
      const s = p?.skus.find((x) => x.skuId === l.externalVariantId);
      const offer = l.variant.supplierOffers[0];
      const gone = !!p && (!s || p.status !== "onSelling");
      const stock = gone ? 0 : s?.stock ?? l.lastStock ?? 0;
      if (stock !== l.lastStock) changes.push({ product: l.variant.product.title, sku: l.variant.sku, change: gone ? "Ya no disponible en AliExpress" : `Existencia ${l.lastStock ?? "?"} → ${stock}` });
      let newCost = l.lastPrice ? Number(l.lastPrice) : null;
      if (s && offer) {
        const total = Math.round((s.price + Number(offer.shippingCost)) * 100) / 100;
        const prev = Number(offer.cost) + Number(offer.shippingCost);
        if (Math.abs(total - prev) >= 0.01) {
          changes.push({ product: l.variant.product.title, sku: l.variant.sku, change: `Costo $${prev.toFixed(2)} → $${total.toFixed(2)}` });
          await db.supplierOffer.update({ where: { id: offer.id }, data: { cost: s.price, lastCheckedAt: new Date() } });
          await db.variant.update({ where: { id: l.variantId }, data: { cost: s.price } }); // el envío se cobra aparte
          const margin = settings.marginPercent ?? (offer.marginPercent != null ? Number(offer.marginPercent) : null);
          const auto = settings.autoReprice && margin != null && offer.shippingSeparate && !l.variant.offerEndsAt;
          if (auto) {
            const before = Number(l.variant.price);
            const after = aePriceWithoutShipping(s.price, margin);
            if (Math.abs(after - before) >= 1) {
              await db.variant.update({ where: { id: l.variantId }, data: { price: after } });
              changes.push({ product: l.variant.product.title, sku: l.variant.sku, change: `Precio ajustado $${before.toFixed(2)} → $${after.toFixed(2)} (margen ${margin} %)` });
            }
          }
          const limitPct = Number(offer.maxCostIncreasePercent);
          if (!auto && total > prev * (1 + limitPct / 100) && l.variant.product.status === "ACTIVE") {
            await db.product.update({ where: { id: l.variant.productId }, data: { status: "PAUSED" } });
            changes.push({ product: l.variant.product.title, sku: l.variant.sku, change: `PAUSADO: el costo subió más de ${limitPct}%. Revisa el precio y reactívalo.` });
          }
        } else {
          await db.supplierOffer.update({ where: { id: offer.id }, data: { lastCheckedAt: new Date() } });
        }
        newCost = total;
      }
      await db.externalListing.update({
        where: { id: l.id },
        data: { lastStock: stock, lastPrice: newCost, status: p?.status ?? l.status, lastSyncedAt: p ? new Date() : l.lastSyncedAt },
      });
    }
  }
  await db.syncJob.create({ data: { provider: "aliexpress", type: "sync", status: "DONE", stats: { productos: checked, cambios: changes.length }, finishedAt: new Date() } });
  return { checked, total: byProduct.size, changes };
}
