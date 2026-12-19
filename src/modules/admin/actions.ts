"use server";

import { detectBrands } from "@/modules/catalog/brand-detect";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { notifyBackInStockSafe } from "@/modules/email/notify";
import { audit, requireAdmin, requireStaff } from "@/lib/auth";
import { POLICY_PAGES } from "@/lib/settings-defaults";
import type { FormState } from "@/components/forms";
import { parseQuoteStatus } from "@/modules/quotes/schema";

const slugify = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 90);

const lines = (v: unknown) =>
  String(v ?? "")
    .split(/\r?\n|,/)
    .map((s) => s.trim())
    .filter(Boolean);

const money = z.preprocess((v) => (v === "" || v == null ? undefined : Number(String(v).replace(/[$,\s]/g, ""))), z.number().nonnegative().max(10_000_000).optional());
const int = z.preprocess((v) => (v === "" || v == null ? undefined : Number(v)), z.number().int().nonnegative().max(1_000_000).optional());

const productSchema = z.object({
  id: z.string().optional(),
  title: z.string().trim().min(3, "El título es obligatorio").max(200),
  slug: z.string().trim().max(100).optional(),
  description: z.string().trim().max(20000).optional(),
  categorySlug: z.string().optional(),
  brand: z.string().trim().max(60).optional(),
  origin: z.enum(["OWN", "MERCADOLIBRE", "ALIEXPRESS"]),
  status: z.enum(["DRAFT", "ACTIVE", "PAUSED", "ARCHIVED"]),
  featured: z.preprocess((v) => v === "on", z.boolean()),
  inCatalog: z.preprocess((v) => v === "on", z.boolean()),
  sku: z.string().trim().min(1, "El SKU es obligatorio").max(60),
  price: money.refine((v) => v != null && v > 0, "El precio debe ser mayor a 0"),
  compareAtPrice: money,
  cost: money,
  weightG: int,
  lengthCm: money,
  widthCm: money,
  heightCm: money,
  lowStockThreshold: int,
  partNumbers: z.string().optional(),
  compatible: z.string().optional(),
  images: z.string().optional(),
});

export async function saveProductAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireStaff();
  const parsed = productSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;

  const slug = slugify(d.slug || d.title);
  const category = d.categorySlug ? await db.category.findUnique({ where: { slug: d.categorySlug } }) : null;
  const brand = d.brand
    ? await db.brand.upsert({ where: { slug: slugify(d.brand) }, update: {}, create: { slug: slugify(d.brand), name: d.brand } })
    : null;

  // SKU y slug únicos
  const skuOwner = await db.variant.findUnique({ where: { sku: d.sku }, select: { productId: true } });
  if (skuOwner && skuOwner.productId !== d.id) return { error: `El SKU ${d.sku} ya existe en otro producto.` };
  const slugOwner = await db.product.findUnique({ where: { slug }, select: { id: true } });
  if (slugOwner && slugOwner.id !== d.id) return { error: "Ya existe un producto con esa URL (slug). Cambia el título o el slug." };

  const productData = {
    title: d.title,
    slug,
    description: d.description || null,
    origin: d.origin,
    status: d.status,
    featured: d.featured,
    inCatalog: d.inCatalog,
    partNumbers: lines(d.partNumbers),
    categoryId: category?.id ?? null,
    brandId: brand?.id ?? null,
    // La marca que escribes queda como principal; se suman las demás que nombre el título
    brandNames: brand ? [brand.name, ...detectBrands(d.title).filter((b) => b !== brand.name)] : detectBrands(d.title),
  };
  const variantData = {
    sku: d.sku,
    price: d.price!,
    compareAtPrice: d.compareAtPrice ?? null,
    cost: d.cost ?? null,
    weightG: d.weightG ?? null,
    lengthCm: d.lengthCm ?? null,
    widthCm: d.widthCm ?? null,
    heightCm: d.heightCm ?? null,
  };
  const compatible = lines(d.compatible).map((model) => ({ model }));

  let productId = d.id;
  if (productId) {
    const before = await db.product.findUnique({ where: { id: productId }, include: { variants: { orderBy: { id: "asc" } } } });
    if (!before) return { error: "El producto no existe." };
    await db.$transaction([
      db.product.update({ where: { id: productId }, data: productData }),
      db.variant.update({ where: { id: before.variants[0].id }, data: variantData }),
      db.compatibleModel.deleteMany({ where: { productId } }),
      db.compatibleModel.createMany({ data: compatible.map((c) => ({ ...c, productId: productId! })) }),
    ]);
    if (d.lowStockThreshold != null) {
      await db.inventoryLevel.updateMany({ where: { variantId: before.variants[0].id }, data: { lowStockThreshold: d.lowStockThreshold } });
    }
    await audit(me.id, "product.update", "Product", productId, before, { ...productData, ...variantData });
  } else {
    const location = await db.location.findFirstOrThrow();
    const created = await db.product.create({
      data: {
        ...productData,
        compatible: { create: compatible },
        variants: {
          create: {
            ...variantData,
            inventory: { create: { locationId: location.id, onHand: 0, lowStockThreshold: d.lowStockThreshold ?? 2 } },
          },
        },
      },
    });
    productId = created.id;
    await audit(me.id, "product.create", "Product", productId, undefined, { ...productData, ...variantData });
  }

  revalidatePath("/", "layout");
  redirect(`/admin/productos/${productId}?ok=1`);
}

const adjustSchema = z.object({
  variantId: z.string().min(1),
  type: z.enum(["RESTOCK", "ADJUSTMENT", "RETURN", "INITIAL_COUNT"]),
  quantity: z.preprocess((v) => Number(v), z.number().int().min(-100000).max(100000)),
  note: z.string().trim().max(300).optional(),
});

/** Ajuste de inventario: siempre deja un movimiento en la bitácora */
export async function adjustStockAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireStaff();
  const parsed = adjustSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { variantId, type, quantity, note } = parsed.data;
  if (quantity === 0 && type !== "INITIAL_COUNT") return { error: "La cantidad no puede ser 0." };

  const level = await db.inventoryLevel.findFirst({ where: { variantId } });
  if (!level) return { error: "Este producto no tiene inventario en almacén." };

  // INITIAL_COUNT = conteo físico: fija la existencia al número indicado
  const delta = type === "INITIAL_COUNT" ? quantity - level.onHand : quantity;
  if (level.onHand + delta < 0) return { error: `No puedes dejar la existencia en negativo (actual: ${level.onHand}).` };

  await db.$transaction([
    db.inventoryLevel.update({ where: { id: level.id }, data: { onHand: { increment: delta } } }),
    db.inventoryMovement.create({
      data: { variantId, type, quantity: delta, userId: me.id, note: note || null, refType: "manual", refId: crypto.randomUUID() },
    }),
  ]);
  await audit(me.id, "inventory.adjust", "Variant", variantId, { onHand: level.onHand }, { onHand: level.onHand + delta, type, note });
  if (delta > 0) await notifyBackInStockSafe();
  revalidatePath("/", "layout");
  revalidatePath("/admin", "layout");
  return { ok: `Existencia actualizada: ${level.onHand} → ${level.onHand + delta}` };
}

const variantSchema = z.object({
  productId: z.string().min(1),
  title: z.string().trim().min(1, "Nombre de la variante (ej. 110 V, Kit 2 piezas, Color blanco)").max(80),
  sku: z.string().trim().min(1, "SKU obligatorio").max(60),
  price: money.refine((v) => v != null && v > 0, "El precio debe ser mayor a 0"),
  cost: money,
  stock: int,
});

export async function addVariantAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireStaff();
  const parsed = variantSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  if (await db.variant.findUnique({ where: { sku: d.sku } })) return { error: `El SKU ${d.sku} ya existe.` };
  const location = await db.location.findFirstOrThrow();
  const stock = d.stock ?? 0;
  const v = await db.variant.create({
    data: {
      productId: d.productId,
      title: d.title,
      sku: d.sku,
      price: d.price!,
      cost: d.cost ?? null,
      inventory: { create: { locationId: location.id, onHand: stock } },
      movements: stock ? { create: { type: "INITIAL_COUNT", quantity: stock, userId: me.id, refType: "variant.create", refId: d.sku } } : undefined,
    },
  });
  await audit(me.id, "variant.create", "Variant", v.id, undefined, d);
  revalidatePath(`/admin/productos/${d.productId}`);
  revalidatePath("/", "layout");
  return { ok: `Variante ${d.title} agregada.` };
}

const variantEditSchema = z.object({
  id: z.string().min(1),
  title: z.string().trim().max(80).optional(),
  price: money.refine((v) => v != null && v > 0, "El precio debe ser mayor a 0"),
  cost: money,
  isActive: z.preprocess((v) => v === "on", z.boolean()),
});

export async function updateVariantAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireStaff();
  const parsed = variantEditSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  const before = await db.variant.findUnique({ where: { id: d.id } });
  if (!before) return { error: "Variante no encontrada." };
  if (!d.isActive) {
    const active = await db.variant.count({ where: { productId: before.productId, isActive: true, id: { not: d.id } } });
    if (!active) return { error: "El producto necesita al menos una variante activa." };
  }
  await db.variant.update({ where: { id: d.id }, data: { title: d.title || null, price: d.price!, cost: d.cost ?? null, isActive: d.isActive } });
  await audit(me.id, "variant.update", "Variant", d.id, before, d);
  revalidatePath(`/admin/productos/${before.productId}`);
  revalidatePath("/", "layout");
  return { ok: "Variante actualizada." };
}

const nullable = z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : typeof v === "string" ? v.trim() : v), z.string().max(500).nullable());

const companySchema = z.object({
  name: z.string().trim().min(2).max(100),
  tagline: z.string().trim().max(150),
  description: nullable,
  address: nullable,
  phone: nullable,
  whatsapp: z.preprocess((v) => (typeof v === "string" && v.trim() ? v.replace(/\D/g, "") : null), z.string().min(10, "WhatsApp: escribe el número con lada (10 a 13 dígitos)").max(13).nullable()),
  email: z.preprocess((v) => (typeof v === "string" && v.trim() ? v.trim() : null), z.string().email("Correo no válido").nullable()),
  hours: nullable,
  facebook: nullable,
  instagram: nullable,
  tiktok: nullable,
  youtube: nullable,
  warehousePostalCode: z.string().trim().regex(/^\d{5}$/, "El C.P. del almacén debe tener 5 dígitos"),
});

export async function saveCompanyAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireAdmin();
  const parsed = companySchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { facebook, instagram, tiktok, youtube, ...rest } = parsed.data;
  for (const url of [facebook, instagram, tiktok, youtube]) {
    if (url && !/^https:\/\//.test(url)) return { error: "Las redes sociales deben ser URLs completas (https://…)" };
  }
  const value = { ...rest, social: { facebook, instagram, tiktok, youtube } };
  const before = await db.setting.findUnique({ where: { key: "company" } });
  await db.setting.upsert({ where: { key: "company" }, update: { value }, create: { key: "company", value } });
  await audit(me.id, "settings.company", "Setting", "company", before?.value, value);
  revalidatePath("/", "layout");
  return { ok: "Datos de la empresa guardados." };
}

const optMoney = z.preprocess(
  (v) => (typeof v === "string" && v.trim() ? Number(v.replace(/[$,\s]/g, "")) : null),
  z.number().min(0, "Los montos no pueden ser negativos").max(100000).nullable(),
);
const shippingSchema = z.object({
  flatRate: optMoney,
  freeOver: optMoney,
  etaText: z.preprocess((v) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 80) : null), z.string().nullable()),
  pickupEnabled: z.preprocess((v) => v === "on", z.boolean()),
  pickupInstructions: z.preprocess((v) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 300) : null), z.string().nullable()),
  reservationMinutes: z.coerce.number().int().min(15, "Aparta al menos 15 minutos").max(72 * 60, "Máximo 72 horas"),
});

export async function saveShippingAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireAdmin();
  const parsed = shippingSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const value = parsed.data;
  const before = await db.setting.findUnique({ where: { key: "shipping" } });
  await db.setting.upsert({ where: { key: "shipping" }, update: { value }, create: { key: "shipping", value } });
  await audit(me.id, "settings.shipping", "Setting", "shipping", before?.value, value);
  revalidatePath("/checkout");
  return { ok: "Envío guardado." };
}

export async function savePolicyAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireAdmin();
  const slug = String(fd.get("slug"));
  if (!POLICY_PAGES.some((p) => p.slug === slug)) return { error: "Página no válida." };
  const body = String(fd.get("body") ?? "").trim().slice(0, 50000);
  const key = `policy:${slug}`;
  if (body) await db.setting.upsert({ where: { key }, update: { value: body }, create: { key, value: body } });
  else await db.setting.deleteMany({ where: { key } });
  await audit(me.id, "settings.policy", "Setting", key);
  revalidatePath(`/politicas/${slug}`);
  return { ok: "Página guardada." };
}

export async function setMessageStatusAction(fd: FormData) {
  await requireStaff();
  const id = String(fd.get("id"));
  const status = fd.get("status") === "DONE" ? "DONE" : "NEW";
  await db.contactMessage.update({ where: { id }, data: { status } });
  revalidatePath("/admin/mensajes");
}

export async function setQuoteStatusAction(fd: FormData) {
  await requireStaff();
  const id = String(fd.get("id"));
  const status = parseQuoteStatus(fd.get("status"));
  if (!status) return;
  await db.quoteRequest.update({ where: { id }, data: { status } });
  revalidatePath("/admin/cotizaciones");
}
