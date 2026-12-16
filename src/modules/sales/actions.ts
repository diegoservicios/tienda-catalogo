"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit, getCurrentUser, requireAdmin } from "@/lib/auth";
import type { FormState } from "@/components/forms";
import { normalizeCode } from "@/modules/coupons/rules";
import { validateOffer } from "./rules";
import { endOffers } from "./offers";

const salesSchema = z.object({
  msiMonths: z.preprocess((v) => (typeof v === "string" && v.trim() && v !== "0" ? Number(v) : null), z.union([z.literal(3), z.literal(6), z.literal(9), z.literal(12), z.literal(18), z.null()])),
  msiMinAmount: z.coerce.number().min(0).max(100000),
  abandonedCartEnabled: z.preprocess((v) => v === "on", z.boolean()),
  abandonedCartHours: z.coerce.number().int().min(1, "Mínimo 1 hora").max(48, "Máximo 48 horas"),
  abandonedCartCoupon: z.preprocess((v) => (typeof v === "string" && v.trim() ? normalizeCode(v) : null), z.string().max(40).nullable()),
});

export async function saveSalesAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireAdmin();
  const parsed = salesSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const value = parsed.data;
  if (value.abandonedCartCoupon) {
    const c = await db.coupon.findUnique({ where: { code: value.abandonedCartCoupon } });
    if (!c) return { error: `No existe el cupón ${value.abandonedCartCoupon}. Créalo primero en Cupones.` };
  }
  const before = await db.setting.findUnique({ where: { key: "sales" } });
  await db.setting.upsert({ where: { key: "sales" }, update: { value }, create: { key: "sales", value } });
  await audit(me.id, "settings.sales", "Setting", "sales", before?.value, value);
  revalidatePath("/", "layout");
  return { ok: "Herramientas de venta guardadas." };
}

/** Guarda el carrito de un cliente con sesión iniciada (para el recordatorio de carrito abandonado). Sin sesión no hace nada. */
export async function syncCartAction(lines: { sku: string; qty: number }[]): Promise<void> {
  const me = await getCurrentUser();
  if (!me || !Array.isArray(lines)) return;
  const clean = lines.filter((l) => typeof l?.sku === "string" && Number.isInteger(l.qty) && l.qty > 0).slice(0, 50);
  const variants = await db.variant.findMany({ where: { sku: { in: clean.map((l) => l.sku) } }, select: { id: true, sku: true } });
  const bySku = new Map(variants.map((v) => [v.sku, v.id]));
  const items = clean.filter((l) => bySku.has(l.sku)).map((l) => ({ variantId: bySku.get(l.sku)!, quantity: Math.min(l.qty, 99) }));
  const cart = (await db.cart.findFirst({ where: { userId: me.id }, orderBy: { updatedAt: "desc" }, include: { items: true } })) ??
    (await db.cart.create({ data: { userId: me.id }, include: { items: true } }));
  const same = cart.items.length === items.length && items.every((i) => cart.items.some((c) => c.variantId === i.variantId && c.quantity === i.quantity));
  if (same) return; // sin cambios: no se mueve la fecha (no reinicia el reloj del recordatorio)
  await db.$transaction([
    db.cartItem.deleteMany({ where: { cartId: cart.id } }),
    ...(items.length ? [db.cartItem.createMany({ data: items.map((i) => ({ ...i, cartId: cart.id })) })] : []),
    db.cart.update({ where: { id: cart.id }, data: { updatedAt: new Date() } }),
  ]);
}

/** Empieza una oferta por tiempo limitado en todas las variantes activas de un producto */
export async function startOfferAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireAdmin();
  const productId = String(fd.get("productId") ?? "");
  const percent = Number(fd.get("percent"));
  // datetime-local llega sin zona: es hora del centro de México (UTC−6, sin horario de verano desde 2022)
  const raw = String(fd.get("endsAt") ?? "");
  const endsAt = new Date(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(raw) ? `${raw}:00-06:00` : raw);
  if (!(percent > 0 && percent < 90)) return { error: "El descuento debe ser entre 1 % y 89 %." };
  const variants = await db.variant.findMany({ where: { productId, isActive: true } });
  if (!variants.length) return { error: "El producto no tiene variantes activas." };
  if (variants.some((v) => v.offerEndsAt)) return { error: "Este producto ya tiene una oferta activa. Termínala antes de crear otra." };
  const ops = [];
  for (const v of variants) {
    const regular = Number(v.price);
    const offer = Math.ceil(regular * (1 - percent / 100));
    const err = validateOffer({ regularPrice: regular, offerPrice: offer, endsAt });
    if (err) return { error: err };
    ops.push(db.variant.update({ where: { id: v.id }, data: { regularPrice: regular, price: offer, compareAtPrice: regular, offerEndsAt: endsAt } }));
  }
  await db.$transaction(ops);
  await audit(me.id, "offer.start", "Product", productId, undefined, { percent, endsAt });
  revalidatePath("/", "layout");
  return { ok: `Oferta de ${percent} % activa hasta el ${endsAt.toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Mexico_City" })}.` };
}

export async function endOfferAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireAdmin();
  const productId = String(fd.get("productId") ?? "");
  const n = await endOffers({ productId });
  await audit(me.id, "offer.end", "Product", productId);
  revalidatePath("/", "layout");
  return { ok: n ? "Oferta terminada: el precio regresó a la normalidad." : "No había oferta activa." };
}
