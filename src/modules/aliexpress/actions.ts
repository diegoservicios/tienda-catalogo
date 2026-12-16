"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit, requireAdmin, requireStaff } from "@/lib/auth";
import type { FormState } from "@/components/forms";
import { disconnect } from "./client";
import { parseProductId } from "./api";
import { importProduct, marginPlan, previewProduct, refetchMissingImages, repricePlan, syncAliExpress, type Preview } from "./importer";
import { getAliExpressSettings } from "@/lib/settings";
import { linkManualOrder, placeSupplierOrder, refreshSupplierOrder } from "./fulfill";
import { finishAeAuth, startAeAuth } from "./oauth";

export async function connectAeAction() {
  await requireAdmin();
  redirect(await startAeAuth());
}

export async function pasteAeCallbackAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireAdmin();
  let url: URL;
  try {
    url = new URL(String(fd.get("url") ?? "").trim());
  } catch {
    return { error: "Pega la dirección completa de la barra del navegador (empieza con https://)." };
  }
  try {
    await finishAeAuth(url.searchParams.get("code"), url.searchParams.get("state"), me.id);
  } catch (e) {
    return { error: (e as Error).message };
  }
  revalidatePath("/admin/aliexpress");
  return { ok: "¡Cuenta de AliExpress conectada!" };
}

export async function disconnectAeAction() {
  const me = await requireAdmin();
  await disconnect();
  await audit(me.id, "integration.disconnect", "IntegrationAccount", "aliexpress");
  revalidatePath("/admin/aliexpress");
}

const settingsSchema = z.object({
  marginPercent: z.coerce.number({ message: "Escribe el margen" }).min(0, "El margen no puede ser negativo").max(500),
  maxIncreasePercent: z.coerce.number().min(0).max(100),
  shippingMarkupPercent: z.coerce.number({ message: "Escribe el recargo de envío" }).min(0, "El recargo no puede ser negativo").max(100),
  autoReprice: z.preprocess((v) => v === "on", z.boolean()),
});

export async function saveAeSettingsAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireAdmin();
  const parsed = settingsSchema.safeParse({ marginPercent: fd.get("marginPercent"), maxIncreasePercent: fd.get("maxIncreasePercent"), shippingMarkupPercent: fd.get("shippingMarkupPercent"), autoReprice: fd.get("autoReprice") });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const before = await db.setting.findUnique({ where: { key: "aliexpress" } });
  await db.setting.upsert({ where: { key: "aliexpress" }, update: { value: parsed.data }, create: { key: "aliexpress", value: parsed.data } });
  await audit(me.id, "settings.aliexpress", "Setting", "aliexpress", before?.value, parsed.data);
  revalidatePath("/admin/aliexpress");
  return { ok: "Reglas de precio guardadas. Aplican a lo que importes desde ahora; para los ya importados usa \"Aplicar el margen a productos ya importados\"." };
}

export async function previewAeAction(input: string): Promise<{ preview?: Preview; error?: string }> {
  await requireAdmin();
  const id = parseProductId(String(input).slice(0, 500));
  if (!id) return { error: "Pega el enlace del producto de AliExpress (…/item/1005….html) o su número." };
  try {
    return { preview: await previewProduct(id) };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

const importSchema = z.object({
  productId: z.string().regex(/^\d{8,20}$/),
  skuIds: z.array(z.string().max(40)).min(1).max(100),
  categorySlug: z.string().max(60).optional(),
  logistics: z.string().max(80).optional(),
});

export async function importAeAction(input: z.infer<typeof importSchema>): Promise<{ productId?: string; created?: boolean; error?: string }> {
  const me = await requireAdmin();
  const parsed = importSchema.safeParse(input);
  if (!parsed.success) return { error: "Datos inválidos." };
  try {
    const r = await importProduct({ ...parsed.data, userId: me.id });
    revalidatePath("/admin/aliexpress");
    revalidatePath("/admin/productos");
    return r;
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function syncAeAction(_: FormState): Promise<FormState> {
  const me = await requireAdmin();
  try {
    const r = await syncAliExpress();
    await db.syncJob.updateMany({
      where: { provider: "aliexpress", type: "sync", finishedAt: { gte: new Date(Date.now() - 60_000) } },
      data: { stats: { productos: r.checked, total: r.total, cambios: r.changes.slice(0, 100) } as object },
    });
    await audit(me.id, "aliexpress.sync", "SyncJob", undefined, undefined, { checked: r.checked, changes: r.changes.length });
    revalidatePath("/admin/aliexpress");
    revalidatePath("/", "layout");
    return { ok: `Revisados ${r.checked} de ${r.total} productos · ${r.changes.length} cambio(s).` };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function refetchAeImagesAction(_: FormState): Promise<FormState> {
  const me = await requireAdmin();
  try {
    const r = await refetchMissingImages();
    await audit(me.id, "aliexpress.images", "Product", undefined, undefined, { fixed: r.fixed, failed: r.failed.length });
    revalidatePath("/admin/aliexpress");
    revalidatePath("/admin/productos");
    revalidatePath("/", "layout");
    const parts = [`Fotos recuperadas en ${r.fixed} producto(s).`];
    if (r.failed.length) parts.push(`No se pudo con: ${r.failed.slice(0, 5).join(", ")}${r.failed.length > 5 ? "…" : ""}.`);
    if (r.pending) parts.push(`Quedan ${r.pending} sin foto: vuelve a presionar el botón.`);
    return r.fixed || !r.failed.length ? { ok: parts.join(" ") } : { error: parts.join(" ") };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

// ───────────── Pedidos (desde el detalle del pedido) ─────────────

export async function placeAeOrderAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireStaff();
  const id = String(fd.get("fulfillmentId"));
  if (fd.get("confirm") !== "on") return { error: "Marca la casilla para confirmar la compra en AliExpress." };
  try {
    const ids = await placeSupplierOrder(id, me.id);
    revalidatePath("/admin/pedidos", "layout");
    return { ok: `Pedido creado en AliExpress (${ids.join(", ")}). Ahora págalo en tu cuenta de AliExpress.` };
  } catch (e) {
    revalidatePath("/admin/pedidos", "layout");
    return { error: (e as Error).message };
  }
}

export async function linkAeOrderAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireStaff();
  try {
    await linkManualOrder(String(fd.get("fulfillmentId")), String(fd.get("aeOrderId") ?? ""), me.id);
    revalidatePath("/admin/pedidos", "layout");
    return { ok: "Pedido de AliExpress registrado." };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function refreshAeOrderAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireStaff();
  try {
    const r = await refreshSupplierOrder(String(fd.get("fulfillmentId")));
    revalidatePath("/admin/pedidos", "layout");
    return { ok: `Estado en AliExpress: ${r.statuses.join(", ") || "sin datos"}${r.shipped ? " · guía registrada" : ""}.` };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

/** Quita el envío del precio de los productos importados antes de cobrar el envío aparte. */
export async function applyAeRepriceAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireAdmin();
  if (fd.get("confirm") !== "on") return { error: "Marca la casilla para confirmar el cambio de precios." };
  // Sólo lo que viste en la tabla, y sólo si sigue siendo válido (no cambió el precio desde entonces)
  const shown = new Map([...fd.entries()].filter(([k]) => k.startsWith("p_")).map(([k, v]) => [k.slice(2), Number(v)]));
  const rows = (await repricePlan()).filter((r) => shown.get(r.variantId) === r.newPrice);
  for (const r of rows) {
    const offer = await db.supplierOffer.findFirst({ where: { variantId: r.variantId }, orderBy: { id: "asc" } });
    await db.$transaction([
      db.variant.update({ where: { id: r.variantId }, data: { price: r.newPrice, ...(offer ? { cost: offer.cost } : {}) } }),
      ...(offer ? [db.supplierOffer.update({ where: { id: offer.id }, data: { shippingSeparate: true } })] : []),
    ]);
  }
  await audit(me.id, "aliexpress.reprice", "Variant", "bulk", undefined, { rows: rows.map((r) => ({ sku: r.sku, from: r.price, to: r.newPrice })) });
  revalidatePath("/admin/aliexpress");
  revalidatePath("/productos");
  return { ok: rows.length ? `${rows.length} precio(s) actualizados. El envío internacional ahora se cobra aparte.` : "No había precios por cambiar." };
}

/** Aplica el margen actual (Reglas de precio) sobre el costo de AliExpress a los productos ya importados. */
export async function applyAeMarginAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireAdmin();
  if (fd.get("confirm") !== "on") return { error: "Marca la casilla para confirmar el cambio de precios." };
  const { marginPercent } = await getAliExpressSettings();
  if (marginPercent == null) return { error: "Primero guarda tu margen en Reglas de precio." };
  // Sólo lo que viste en la tabla, y sólo si sigue siendo válido (no cambió el margen ni el costo desde entonces)
  const shown = new Map([...fd.entries()].filter(([k]) => k.startsWith("p_")).map(([k, v]) => [k.slice(2), Number(v)]));
  const rows = (await marginPlan()).filter((r) => shown.get(r.variantId) === r.newPrice);
  for (const r of rows) {
    const [variant, offer] = await Promise.all([
      db.variant.findUnique({ where: { id: r.variantId }, select: { compareAtPrice: true } }),
      db.supplierOffer.findFirst({ where: { variantId: r.variantId }, orderBy: { id: "asc" } }),
    ]);
    // Un "precio antes" que ya no es mayor que el nuevo confundiría al cliente: se quita
    const clearCompare = variant?.compareAtPrice != null && Number(variant.compareAtPrice) <= r.newPrice;
    await db.$transaction([
      db.variant.update({ where: { id: r.variantId }, data: { price: r.newPrice, cost: r.cost, ...(clearCompare ? { compareAtPrice: null } : {}) } }),
      ...(offer ? [db.supplierOffer.update({ where: { id: offer.id }, data: { marginPercent } })] : []),
    ]);
  }
  await audit(me.id, "aliexpress.margin", "Variant", "bulk", undefined, { marginPercent, rows: rows.map((r) => ({ sku: r.sku, from: r.price, to: r.newPrice })) });
  revalidatePath("/admin/aliexpress");
  revalidatePath("/productos");
  return { ok: rows.length ? `${rows.length} precio(s) actualizados al ${marginPercent} % sobre el costo de AliExpress.` : "No había precios por cambiar." };
}
