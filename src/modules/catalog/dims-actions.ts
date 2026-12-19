"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { audit, requireStaff } from "@/lib/auth";
import type { FormState } from "@/components/forms";
import { meliConfig, getAccount, meliItemsBulk } from "@/modules/mercadolibre/client";
import { estimateDims, parseMeliDims } from "./dims";

const PATH = "/admin/productos/medidas";
/** Sólo lo que envías tú: lo de AliExpress lo envía el proveedor */
const shippable = { product: { origin: { not: "ALIEXPRESS" as const }, status: { in: ["ACTIVE" as const, "DRAFT" as const, "PAUSED" as const] } } };

/** Rellena con valores estimados las variantes sin peso (o que ya tenían un estimado). Nunca pisa datos reales. */
export async function applyEstimatesAction(_: FormState, _fd: FormData): Promise<FormState> {
  const me = await requireStaff();
  const variants = await db.variant.findMany({
    where: { ...shippable, OR: [{ weightG: null }, { dimsSource: "ESTIMATED" }] },
    include: { product: { select: { title: true, category: { select: { slug: true } } } } },
  });
  let done = 0;
  const skipped: string[] = [];
  for (const v of variants) {
    const e = estimateDims({ sku: v.sku, title: v.title ? `${v.product.title} ${v.title}` : v.product.title, categorySlug: v.product.category?.slug ?? null });
    if (!e) {
      skipped.push(v.sku);
      continue;
    }
    await db.variant.update({ where: { id: v.id }, data: { weightG: e.weightG, lengthCm: e.lengthCm, widthCm: e.widthCm, heightCm: e.heightCm, dimsSource: "ESTIMATED" } });
    done++;
  }
  await audit(me.id, "dims.estimate", "Variant", "bulk", undefined, { done, skipped });
  revalidatePath(PATH);
  return { ok: `${done} variante(s) con peso y medidas estimados.${skipped.length ? ` Sin estimado (captúralos a mano): ${skipped.slice(0, 10).join(", ")}${skipped.length > 10 ? "…" : ""}.` : ""}` };
}

/** Trae peso y medidas del paquete de tus publicaciones de Mercado Libre (atributos SELLER_PACKAGE_* / PACKAGE_*). */
export async function importMeliDimsAction(_: FormState, _fd: FormData): Promise<FormState> {
  const me = await requireStaff();
  if (!meliConfig() || (await getAccount())?.status !== "CONNECTED") return { error: "Conecta tu cuenta de Mercado Libre primero (Panel → Mercado Libre)." };
  const listings = await db.externalListing.findMany({
    where: { channel: "MERCADOLIBRE", variant: { ...shippable, NOT: { dimsSource: "MANUAL" } } },
    select: { externalId: true, variantId: true },
  });
  const ids = [...new Set(listings.map((l) => l.externalId))];
  let done = 0;
  // include_attributes=all: sin esto Mercado Libre oculta SELLER_PACKAGE_* (peso y medidas del paquete)
  const items = await meliItemsBulk<{ id: string; shipping?: { dimensions?: string | null }; attributes?: { id: string; value_name?: string | null; value_struct?: { number?: number; unit?: string } | null }[] }>(ids, {
    attributes: ["id", "attributes", "shipping"],
    includeAllAttributes: true,
  });
  for (const item of items) {
    const dims = parseMeliDims(item.attributes ?? [], item.shipping?.dimensions);
    if (!dims) continue;
    for (const l of listings.filter((x) => x.externalId === item.id)) {
      await db.variant.update({
        where: { id: l.variantId },
        data: { weightG: dims.weightG, ...(dims.lengthCm && dims.widthCm && dims.heightCm ? { lengthCm: dims.lengthCm, widthCm: dims.widthCm, heightCm: dims.heightCm } : {}), dimsSource: "MERCADOLIBRE" },
      });
      done++;
    }
  }
  await audit(me.id, "dims.meli", "Variant", "bulk", undefined, { done, listings: ids.length });
  revalidatePath(PATH);
  return done ? { ok: `${done} variante(s) actualizadas con los datos de envío de Mercado Libre.` } : { error: "Tus publicaciones de Mercado Libre no traen peso ni medidas de paquete." };
}

const numOrNull = (v: FormDataEntryValue | null, max: number) => {
  const s = String(v ?? "").trim().replace(",", ".");
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) && n > 0 && n <= max ? n : NaN;
};

/** Guarda la tabla: campos w_<id>, l_<id>, a_<id>, h_<id>. Lo que cambió queda como "Manual". */
export async function saveMeasuresAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireStaff();
  const ids = [...new Set([...fd.keys()].filter((k) => k.startsWith("w_")).map((k) => k.slice(2)))].slice(0, 500);
  const current = await db.variant.findMany({ where: { id: { in: ids } }, select: { id: true, sku: true, weightG: true, lengthCm: true, widthCm: true, heightCm: true } });
  let changed = 0;
  for (const v of current) {
    const w = numOrNull(fd.get(`w_${v.id}`), 70000);
    const l = numOrNull(fd.get(`l_${v.id}`), 300);
    const a = numOrNull(fd.get(`a_${v.id}`), 300);
    const h = numOrNull(fd.get(`h_${v.id}`), 300);
    if ([w, l, a, h].some((x) => Number.isNaN(x))) return { error: `${v.sku}: revisa peso (g, máx. 70 000) y medidas (cm, máx. 300).` };
    const same = (w == null ? null : Math.round(w)) === v.weightG && [l, a, h].every((x, i) => (x ?? null) === ([v.lengthCm, v.widthCm, v.heightCm][i] == null ? null : Number([v.lengthCm, v.widthCm, v.heightCm][i])));
    if (same) continue;
    await db.variant.update({ where: { id: v.id }, data: { weightG: w == null ? null : Math.round(w), lengthCm: l, widthCm: a, heightCm: h, dimsSource: w == null ? null : "MANUAL" } });
    changed++;
  }
  if (changed) await audit(me.id, "dims.save", "Variant", "bulk", undefined, { changed });
  revalidatePath(PATH);
  return { ok: changed ? `${changed} variante(s) guardadas.` : "Sin cambios." };
}
