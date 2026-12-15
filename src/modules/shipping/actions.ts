"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit, getCurrentUser, requireAdmin, requireStaff } from "@/lib/auth";
import type { FormState } from "@/components/forms";
import { cancelLabel, createLabel, refreshShipment } from "./guides";
import { ShippingError } from "./parcels";
import { quoteCheckout, type PublicRate } from "./quote";
import { SkydropxError } from "./skydropx";
import type { BoxType } from "./packing";
import { aeShippingFor } from "@/modules/aliexpress/fulfill";
import { aeDaysText } from "@/modules/aliexpress/shipping";

const friendly = (e: unknown) => (e instanceof ShippingError || e instanceof SkydropxError ? e.message : "No se pudo consultar la paquetería. Intenta de nuevo.");

// ───────────── Checkout (cliente) ─────────────

const quoteSchema = z.object({
  addressId: z.string().min(1).max(40),
  lines: z.array(z.object({ sku: z.string().min(1).max(60), qty: z.number().int().min(1).max(99) })).min(1).max(50),
});

export async function quoteShippingAction(input: z.infer<typeof quoteSchema>): Promise<{ none?: boolean; quoteId?: string; rates?: PublicRate[]; error?: string }> {
  const me = await getCurrentUser();
  if (!me) return { error: "Inicia sesión para cotizar." };
  const parsed = quoteSchema.safeParse(input);
  if (!parsed.success) return { error: "Datos inválidos. Recarga la página." };
  try {
    return await quoteCheckout({ userId: me.id, ...parsed.data });
  } catch (e) {
    if (!(e instanceof ShippingError || e instanceof SkydropxError)) console.error(e);
    return { error: friendly(e) };
  }
}

/** Envío internacional de lo que viene de AliExpress (no necesita dirección: se cobra igual a todo México). */
export async function aeShippingAction(input: z.infer<typeof quoteSchema>["lines"]): Promise<{ price: number; days: string } | { error: string }> {
  const parsed = quoteSchema.shape.lines.safeParse(input);
  if (!parsed.success) return { error: "Datos inválidos. Recarga la página." };
  const qty = new Map<string, number>();
  for (const l of parsed.data) qty.set(l.sku, (qty.get(l.sku) ?? 0) + l.qty);
  const variants = await db.variant.findMany({ where: { sku: { in: [...qty.keys()] }, product: { origin: "ALIEXPRESS" } }, select: { id: true, sku: true } });
  const c = await aeShippingFor(variants.map((v) => ({ variantId: v.id, qty: qty.get(v.sku)! })));
  return { price: c.price, days: aeDaysText(c) };
}

// ───────────── Panel ─────────────

async function orderPath(fulfillmentId: string) {
  const f = await db.fulfillmentOrder.findUnique({ where: { id: fulfillmentId }, select: { orderId: true } });
  return f ? `/admin/pedidos/${f.orderId}` : "/admin/pedidos";
}

export async function createLabelAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireStaff();
  const fulfillmentId = String(fd.get("fulfillmentId"));
  if (fd.get("confirm") !== "on") return { error: "Marca la casilla: la guía se cobra de tus créditos de Skydropx." };
  try {
    const sh = await createLabel(fulfillmentId);
    await audit(me.id, "shipping.label", "Shipment", sh.id, undefined, { cost: sh.cost?.toString(), service: sh.service, tracking: sh.trackingNumber });
    revalidatePath(await orderPath(fulfillmentId));
    return { ok: sh.labelUrl ? "Guía generada." : "Skydropx está generando la guía; usa “Actualizar” en unos segundos." };
  } catch (e) {
    revalidatePath(await orderPath(fulfillmentId));
    return { error: friendly(e) };
  }
}

export async function refreshShipmentAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireStaff();
  const id = String(fd.get("shipmentId"));
  try {
    const sh = await refreshShipment(id);
    revalidatePath(await orderPath(sh.fulfillmentOrderId));
    return { ok: "Actualizado." };
  } catch (e) {
    return { error: friendly(e) };
  }
}

export async function cancelLabelAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireStaff();
  const id = String(fd.get("shipmentId"));
  if (fd.get("confirm") !== "on") return { error: "Marca la casilla para confirmar la cancelación." };
  try {
    await cancelLabel(id);
    await audit(me.id, "shipping.cancel", "Shipment", id);
    const sh = await db.shipment.findUniqueOrThrow({ where: { id } });
    revalidatePath(await orderPath(sh.fulfillmentOrderId));
    return { ok: "Cancelación solicitada a Skydropx." };
  } catch (e) {
    return { error: friendly(e) };
  }
}

// ───────────── Configuración ─────────────

const text = (max: number) => z.preprocess((v) => (typeof v === "string" ? v.trim().slice(0, max) : ""), z.string());
const optNum = (min: number, max: number) =>
  z.preprocess((v) => (typeof v === "string" && v.trim() ? Number(v.replace(/[$,\s]/g, "")) : null), z.number().min(min).max(max).nullable());

const skySchema = z.object({
  enabled: z.preprocess((v) => v === "on", z.boolean()),
  name: text(30), company: text(60), phone: text(20), email: text(120), street: text(45),
  neighborhood: text(80), city: text(80), state: text(60), postalCode: text(5), reference: text(30),
  defaultItemWeightG: optNum(1, 70000),
  markupPercent: optNum(0, 300), markupFixed: optNum(0, 10000),
  carriers: text(200), maxOptions: optNum(1, 10),
  consignmentNote: text(20), packageType: text(10),
  printingFormat: z.enum(["standard", "thermal"]).catch("standard"),
});

const MAX_BOXES = 8;

/** Filas de la tabla de empaques: box_name_N, box_l_N, box_w_N, box_h_N, box_empty_N, box_max_N (kg). */
function readBoxes(fd: FormData): BoxType[] | string {
  const out: BoxType[] = [];
  for (let i = 0; i < MAX_BOXES; i++) {
    const name = String(fd.get(`box_name_${i}`) ?? "").trim().slice(0, 40);
    const n = (k: string) => {
      const v = String(fd.get(`box_${k}_${i}`) ?? "").trim().replace(",", ".");
      return v ? Number(v) : NaN;
    };
    const [l, w, h, empty, max] = [n("l"), n("w"), n("h"), n("empty"), n("max")];
    if (!name && [l, w, h, max].every(Number.isNaN)) continue; // fila vacía
    if (!name || ![l, w, h, max].every((x) => x > 0 && x <= 300)) return `Empaque ${i + 1}: captura nombre, medidas (cm) y peso máximo (kg).`;
    out.push({ id: `b${i}`, name, lengthCm: l, widthCm: w, heightCm: h, emptyWeightG: Number.isFinite(empty) && empty >= 0 ? Math.round(empty) : 0, maxWeightG: Math.round(max * 1000) });
  }
  return out;
}

export async function saveSkydropxAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireAdmin();
  const p = skySchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: `Revisa el campo “${p.error.issues[0].path.join(".")}”: ${p.error.issues[0].message}` };
  const d = p.data;
  const originFields = [d.name, d.phone, d.email, d.street, d.neighborhood, d.city, d.state, d.postalCode];
  const hasOrigin = originFields.every(Boolean);
  if (originFields.some(Boolean) && !hasOrigin) return { error: "Completa todos los datos del remitente (nombre, teléfono, correo, calle, colonia, ciudad, estado y C.P.)." };
  if (d.postalCode && !/^\d{5}$/.test(d.postalCode)) return { error: "El C.P. del remitente debe tener 5 dígitos." };
  if (d.email && !z.string().email().safeParse(d.email).success) return { error: "Correo del remitente inválido." };
  const boxes = readBoxes(fd);
  if (typeof boxes === "string") return { error: boxes };
  if (d.enabled && (!hasOrigin || !boxes.length)) return { error: "Para activar las cotizaciones captura el remitente y al menos un empaque." };

  const value = {
    enabled: d.enabled,
    origin: hasOrigin ? { name: d.name, company: d.company || d.name, phone: d.phone, email: d.email, street: d.street, neighborhood: d.neighborhood, city: d.city, state: d.state, postalCode: d.postalCode, reference: d.reference || "Sin referencias" } : null,
    boxes: boxes.map((b) => ({ ...b })),
    defaultItemWeightG: d.defaultItemWeightG,
    markupPercent: d.markupPercent ?? 0,
    markupFixed: d.markupFixed ?? 0,
    carriers: d.carriers.split(/[,\s]+/).map((c) => c.toLowerCase()).filter(Boolean).slice(0, 15),
    maxOptions: d.maxOptions ?? 4,
    consignmentNote: d.consignmentNote || null,
    packageType: d.packageType || null,
    printingFormat: d.printingFormat,
  };
  const before = await db.setting.findUnique({ where: { key: "skydropx" } });
  await db.setting.upsert({ where: { key: "skydropx" }, update: { value }, create: { key: "skydropx", value } });
  await audit(me.id, "settings.skydropx", "Setting", "skydropx", before?.value, value);
  revalidatePath("/admin/configuracion");
  revalidatePath("/checkout");
  return { ok: "Paquetería guardada." };
}
