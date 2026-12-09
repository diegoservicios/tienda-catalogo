import "server-only";
import { db } from "@/lib/db";
import { downloadImages, guessCategory, slugify } from "@/modules/catalog/import-utils";
import type { Prisma } from "@/generated/prisma/client";
import { meliGet } from "./client";

/**
 * Importación de CONTENIDO desde Mercado Libre (decisión del 9-dic-2026):
 * fotos, título, descripción, marca y números de parte. No se sincronizan stock ni ventas.
 * Los productos nuevos entran como BORRADOR; los que ya existen (mismo SKU) solo se completan.
 */

interface MeliAttr { id: string; name: string; value_name: string | null }
interface MeliPicture { id: string; secure_url: string; url: string }
interface MeliVariation {
  id: number;
  price: number;
  available_quantity: number;
  attribute_combinations: { name: string; value_name: string | null }[];
  attributes?: MeliAttr[];
  seller_custom_field?: string | null;
  picture_ids?: string[];
}
export interface MeliItemData {
  id: string;
  title: string;
  price: number;
  available_quantity: number;
  status: string;
  permalink?: string;
  secure_thumbnail?: string;
  thumbnail?: string;
  category_id?: string;
  seller_custom_field?: string | null;
  attributes?: MeliAttr[];
  pictures?: MeliPicture[];
  variations?: MeliVariation[];
  shipping?: { logistic_type?: string };
}

const attr = (attrs: MeliAttr[] | undefined, id: string) => attrs?.find((a) => a.id === id)?.value_name?.trim() || undefined;
const skuOf = (i: { seller_custom_field?: string | null; attributes?: MeliAttr[] }) =>
  (attr(i.attributes, "SELLER_SKU") ?? i.seller_custom_field ?? "").trim() || undefined;

// ───────────── 1. Leer publicaciones ─────────────

export async function fetchListings(): Promise<{ total: number; nuevas: number }> {
  const me = await meliGet<{ id: number }>("/users/me");
  const ids: string[] = [];
  let scrollId: string | undefined;
  for (let page = 0; page < 200; page++) {
    const q = new URLSearchParams({ search_type: "scan", limit: "100" });
    if (scrollId) q.set("scroll_id", scrollId);
    const r = await meliGet<{ results: string[]; scroll_id?: string }>(`/users/${me.id}/items/search?${q}`);
    if (!r.results?.length) break;
    ids.push(...r.results);
    scrollId = r.scroll_id;
    if (!scrollId) break;
  }

  const before = await db.meliItem.count();
  for (let i = 0; i < ids.length; i += 20) {
    const chunk = ids.slice(i, i + 20);
    const res = await meliGet<{ code: number; body: MeliItemData }[]>(`/items?ids=${chunk.join(",")}&include_attributes=all`);
    for (const { code, body: it } of res) {
      if (code !== 200 || !it?.id) continue;
      const row = {
        title: it.title,
        sku: skuOf(it) ?? it.variations?.map(skuOf).find(Boolean) ?? null,
        price: it.price,
        available: it.available_quantity ?? 0,
        status: it.status,
        permalink: it.permalink ?? null,
        thumbnail: it.secure_thumbnail ?? it.thumbnail ?? null,
        pictures: it.pictures?.length ?? 0,
        variations: it.variations?.length ?? 0,
        data: it as unknown as Prisma.InputJsonValue,
        fetchedAt: new Date(),
      };
      await db.meliItem.upsert({ where: { itemId: it.id }, update: row, create: { itemId: it.id, ...row } });
    }
  }
  return { total: ids.length, nuevas: (await db.meliItem.count()) - before };
}

// ───────────── 2. Importar una publicación ─────────────

const PART_ATTRS = ["PART_NUMBER", "MPN", "ALPHANUMERIC_MODEL", "MODEL", "OEM"];
const SKIP_ATTRS = new Set(["SELLER_SKU", "ITEM_CONDITION", "BRAND", "PACKAGE_LENGTH", "PACKAGE_WIDTH", "PACKAGE_HEIGHT", "PACKAGE_WEIGHT", ...PART_ATTRS]);

const downloadPictures = (pics: MeliPicture[], max: number) =>
  downloadImages(pics.map((p) => p.secure_url || p.url || ""), max);

export type ImportResult = { itemId: string; status: "creado" | "completado" | "omitido" | "error"; message: string; productId?: string };

export async function importItem(itemId: string, opts: { useStock: boolean; userId: string }): Promise<ImportResult> {
  const row = await db.meliItem.findUnique({ where: { itemId } });
  if (!row) return { itemId, status: "error", message: "No está en la lista; vuelve a leer las publicaciones." };
  if (row.productId && (await db.product.findUnique({ where: { id: row.productId }, select: { id: true } }))) {
    return { itemId, status: "omitido", message: "Ya importado", productId: row.productId };
  }
  const it = row.data as unknown as MeliItemData;

  try {
    const description = await meliGet<{ plain_text?: string }>(`/items/${itemId}/description`)
      .then((d) => d.plain_text?.trim() ?? "")
      .catch(() => "");
    const brandName = attr(it.attributes, "BRAND");
    const partNumbers = [...new Set(PART_ATTRS.map((k) => attr(it.attributes, k)).filter((v): v is string => !!v).map((v) => v.toUpperCase()))];
    const attributes = (it.attributes ?? [])
      .filter((a) => a.value_name && !SKIP_ATTRS.has(a.id))
      .slice(0, 30)
      .map((a) => ({ name: a.name, value: a.value_name!.slice(0, 200) }));
    const isFull = it.shipping?.logistic_type === "fulfillment";

    // Variantes: una por variación de ML, o una sola
    const variants = (it.variations?.length ? it.variations : [null]).map((v, i) => {
      const sku = (v ? skuOf(v) : skuOf(it)) ?? `ML-${it.id}${v ? `-${v.id}` : ""}`;
      const title = v ? v.attribute_combinations.map((c) => c.value_name).filter(Boolean).join(" / ") || `Opción ${i + 1}` : null;
      return {
        sku,
        title,
        price: v?.price ?? it.price,
        available: v?.available_quantity ?? it.available_quantity ?? 0,
        variationId: v ? String(v.id) : "",
      };
    });
    // Variaciones que comparten SKU en ML: se distinguen para no chocar con el SKU único de la tienda
    const seen = new Set<string>();
    for (const v of variants) {
      if (seen.has(v.sku)) v.sku = `${v.sku}-${v.variationId || "2"}`;
      seen.add(v.sku);
    }

    const existing = await db.variant.findMany({ where: { sku: { in: variants.map((v) => v.sku) } }, include: { product: { include: { images: true } } } });
    const linkListings = (pairs: { variantId: string; variationId: string }[]) =>
      Promise.all(
        pairs.map((p) =>
          db.externalListing.upsert({
            where: { channel_externalId_externalVariantId: { channel: "MERCADOLIBRE", externalId: it.id, externalVariantId: p.variationId } },
            update: { variantId: p.variantId, url: it.permalink, status: it.status, logisticType: it.shipping?.logistic_type ?? null, lastSyncedAt: new Date() },
            create: { variantId: p.variantId, channel: "MERCADOLIBRE", externalId: it.id, externalVariantId: p.variationId, url: it.permalink, status: it.status, logisticType: it.shipping?.logistic_type ?? null, lastSyncedAt: new Date() },
          }),
        ),
      );

    // ── Ya existe en la tienda: solo completar lo que falta (no toca precio, stock ni estado)
    if (existing.length) {
      const product = existing[0].product;
      const filled: string[] = [];
      const data: Prisma.ProductUpdateInput = {};
      if (!product.description && description) { data.description = description.slice(0, 20000); filled.push("descripción"); }
      const mergedParts = [...new Set([...product.partNumbers, ...partNumbers])];
      if (mergedParts.length > product.partNumbers.length) { data.partNumbers = mergedParts; filled.push("números de parte"); }
      if (!product.brandId && brandName) {
        const slug = slugify(brandName);
        data.brand = { connectOrCreate: { where: { slug }, create: { slug, name: brandName } } };
        filled.push("marca");
      }
      if (Object.keys(data).length) await db.product.update({ where: { id: product.id }, data });
      if (!product.images.length && it.pictures?.length) {
        const urls = await downloadPictures(it.pictures, 12);
        await db.productImage.createMany({ data: urls.map((url, i) => ({ productId: product.id, url, sortOrder: i, alt: product.title })) });
        if (urls.length) filled.push(`${urls.length} fotos`);
      }
      await linkListings(existing.map((v) => ({ variantId: v.id, variationId: variants.find((x) => x.sku === v.sku)?.variationId ?? "" })));
      await db.meliItem.update({ where: { itemId }, data: { productId: product.id, importedAt: new Date(), error: null } });
      return { itemId, status: "completado", productId: product.id, message: filled.length ? `Se agregó: ${filled.join(", ")}` : "Ya tenía todo; solo se enlazó" };
    }

    // ── Nuevo: borrador con todo el contenido
    const base = slugify(it.title) || it.id.toLowerCase();
    let slug = base;
    for (let n = 2; await db.product.findUnique({ where: { slug }, select: { id: true } }); n++) slug = `${base}-${n}`;
    const catSlug = guessCategory(`${it.title} ${description.slice(0, 300)}`);
    const category = catSlug ? await db.category.findUnique({ where: { slug: catSlug } }) : null;
    const brandSlug = brandName ? slugify(brandName) : null;
    const location = await db.location.findFirstOrThrow();
    const urls = await downloadPictures(it.pictures ?? [], 12);
    const stockFor = (n: number) => (opts.useStock && !isFull ? Math.max(0, n) : 0);

    const product = await db.product.create({
      data: {
        title: it.title.slice(0, 200),
        slug,
        description: description.slice(0, 20000) || null,
        origin: "OWN",
        status: "DRAFT",
        partNumbers,
        category: category ? { connect: { id: category.id } } : undefined,
        brand: brandName && brandSlug ? { connectOrCreate: { where: { slug: brandSlug }, create: { slug: brandSlug, name: brandName } } } : undefined,
        images: { create: urls.map((url, i) => ({ url, sortOrder: i, alt: it.title })) },
        attributes: { create: attributes },
        variants: {
          create: variants.map((v) => ({
            sku: v.sku,
            title: v.title,
            price: v.price,
            inventory: { create: { locationId: location.id, onHand: stockFor(v.available) } },
            movements: stockFor(v.available)
              ? { create: { type: "INITIAL_COUNT" as const, quantity: stockFor(v.available), userId: opts.userId, refType: "meli", refId: it.id, note: "Existencia tomada de Mercado Libre al importar" } }
              : undefined,
          })),
        },
      },
      include: { variants: true },
    });
    await linkListings(product.variants.map((pv) => ({ variantId: pv.id, variationId: variants.find((x) => x.sku === pv.sku)?.variationId ?? "" })));
    await db.meliItem.update({ where: { itemId }, data: { productId: product.id, importedAt: new Date(), error: null } });
    const notes = [`${urls.length} fotos`, category ? `categoría ${category.name}` : "sin categoría", isFull && opts.useStock ? "stock en Full no se copió" : null].filter(Boolean);
    return { itemId, status: "creado", productId: product.id, message: notes.join(" · ") };
  } catch (e) {
    const message = (e as Error).message.slice(0, 300);
    await db.meliItem.update({ where: { itemId }, data: { error: message } });
    return { itemId, status: "error", message };
  }
}
