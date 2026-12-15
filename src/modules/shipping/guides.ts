import "server-only";
import { sendOrderEmailsSafe } from "@/modules/email/notify";
import { db } from "@/lib/db";
import { getSkydropxSettings } from "@/lib/settings";
import * as sky from "./skydropx";
import { buildParcels, packagesInQuote, ShippingError } from "./parcels";
import { areaOf, originArea, serviceLabel, type AddressLike } from "./quote";
import type { FulfillmentStatus } from "@/generated/prisma/client";

/** Guías de Skydropx desde el panel y rastreo (webhook firmado + consulta periódica). */

const RATE_REUSE_MS = 20 * 3600_000; // Skydropx respeta la tarifa 24 h

const ACTIVE_ROW = ["QUOTED", "ERROR"]; // filas que se pueden (re)intentar
const OPEN = ["LABEL_PENDING", "LABEL_CREATED", "IN_TRANSIT", "EXCEPTION", "RETURNING"];

function contact(name: string, phone: string, email: string, street: string, reference: string | null | undefined, company?: string): sky.SkyContact {
  return { name, company: company || name, phone, email, street, reference: reference || "Sin referencias" };
}

async function upsertCarrier(code: string | null | undefined, name?: string | null) {
  if (!code) return null;
  const c = await db.carrier.upsert({ where: { code: code.toLowerCase() }, update: {}, create: { code: code.toLowerCase(), name: name || code } });
  return c.id;
}

export async function createLabel(fulfillmentId: string) {
  const s = await getSkydropxSettings();
  if (!sky.skyConfigured() || !s.origin) throw new ShippingError("Configura Skydropx (credenciales y remitente) antes de generar guías.");
  const f = await db.fulfillmentOrder.findUniqueOrThrow({
    where: { id: fulfillmentId },
    include: { order: true, items: { include: { variant: { include: { product: { include: { category: { select: { slug: true } } } } } } } } },
  });
  if (f.origin === "ALIEXPRESS") throw new ShippingError("Este paquete lo envía AliExpress.");
  if (!["PAID", "PROCESSING", "PARTIALLY_SHIPPED"].includes(f.order.status)) throw new ShippingError("El pedido no está pagado.");
  if (f.order.shippingMethod === "pickup") throw new ShippingError("El cliente recoge en tienda.");
  const a = f.order.shippingAddress as unknown as AddressLike;

  // Candado: solo una guía activa por paquete aunque den doble clic
  const row = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "FulfillmentOrder" WHERE "id" = ${f.id} FOR UPDATE`;
    const prev = await tx.shipment.findFirst({ where: { fulfillmentOrderId: f.id, provider: "skydropx", status: { not: "CANCELLED" } }, orderBy: { createdAt: "desc" } });
    if (prev && !ACTIVE_ROW.includes(prev.status)) throw new ShippingError("Este paquete ya tiene guía (o se está generando).");
    if (prev) return tx.shipment.update({ where: { id: prev.id }, data: { status: "CREATING", error: null } });
    return tx.shipment.create({ data: { fulfillmentOrderId: f.id, provider: "skydropx", status: "CREATING" } });
  });

  let externalId: string | null = null;
  try {
    const parcels = buildParcels(f.items.map((i) => ({ title: i.titleSnapshot, categorySlug: i.variant.product.category?.slug, qty: i.quantity, weightG: i.variant.weightG, lengthCm: i.variant.lengthCm, widthCm: i.variant.widthCm, heightCm: i.variant.heightCm })), s);
    // La tarifa que pagó el cliente se reutiliza mientras Skydropx la respete; si venció, se recotiza el mismo servicio
    let rateId = row.rateId && Date.now() - row.createdAt.getTime() < RATE_REUSE_MS ? row.rateId : null;
    // Con la tarifa del cliente se mandan los paquetes que se cotizaron, no los que salgan hoy con otras cajas/medidas
    let packages = parcels.length;
    if (rateId) {
      const quoted = row.quoteId ? await db.shippingQuote.findFirst({ where: { quotationId: row.quoteId }, select: { parcel: true } }) : null;
      const n = packagesInQuote(quoted?.parcel);
      if (n) packages = n;
      else rateId = null; // sin la cotización original: se recotiza con los paquetes de hoy
    }
    let cost = row.cost != null ? Number(row.cost) : null;
    let service = row.service;
    if (!rateId) {
      const q = await sky.quoteRates(originArea(s), areaOf(a), parcels, s.carriers);
      if (!q.rates.length) throw new ShippingError("Skydropx no devolvió tarifas para esta dirección.");
      const pick = q.rates.find((r) => serviceLabel(r) === row.service) ?? [...q.rates].sort((x, y) => x.total - y.total)[0];
      rateId = pick.id;
      cost = pick.total;
      service = serviceLabel(pick);
      await db.shipment.update({ where: { id: row.id }, data: { quoteId: q.quotationId, rateId, cost, service, carrierId: await upsertCarrier(pick.carrierCode, pick.carrier) } });
    }

    const o = s.origin;
    let info = await sky.createShipment({
      rateId,
      from: contact(o.name, o.phone, o.email, o.street, o.reference, o.company),
      to: contact(a.recipient, a.phone, f.order.email, `${a.street} ${a.extNumber}${a.intNumber ? ` int ${a.intNumber}` : ""}`, a.references),
      packages,
      consignmentNote: s.consignmentNote,
      packageType: s.packageType,
      printingFormat: s.printingFormat,
    });
    externalId = info.id;
    await db.shipment.update({ where: { id: row.id }, data: { externalId, status: "LABEL_PENDING" } });

    // La guía se genera en segundo plano en Skydropx: se espera unos segundos
    for (let i = 0; i < 4 && !info.labelUrl && !/fail|error/i.test(info.workflowStatus); i++) {
      await new Promise((r) => setTimeout(r, 1500));
      info = await sky.getShipment(info.id);
    }
    await saveShipmentInfo(row.id, info, cost, service);
    if (/fail|error/i.test(info.workflowStatus)) throw new ShippingError(info.error ?? "Skydropx no pudo generar la guía.");
    await db.fulfillmentOrder.update({ where: { id: f.id }, data: { status: "READY" } });
    if (f.order.status === "PAID") await db.order.update({ where: { id: f.orderId }, data: { status: "PROCESSING" } });
    return db.shipment.findUniqueOrThrow({ where: { id: row.id } });
  } catch (e) {
    const msg = (e as Error).message.slice(0, 500);
    const now = await db.shipment.findUniqueOrThrow({ where: { id: row.id } });
    if (externalId && now.status !== "ERROR") {
      // Skydropx ya registró el envío y sigue en proceso: no es error, se sigue consultando
      await db.shipment.update({ where: { id: row.id }, data: { error: msg } });
    } else {
      // Falló: el reintento recotiza (con unique_shipment, la misma tarifa repetiría el mismo fallo)
      await db.shipment.update({ where: { id: row.id }, data: { status: "ERROR", error: msg, rateId: null } });
    }
    throw e instanceof ShippingError ? e : new ShippingError(msg);
  }
}

async function saveShipmentInfo(id: string, info: sky.ShipmentInfo, cost?: number | null, service?: string | null) {
  const failed = /fail|error/i.test(info.workflowStatus);
  const carrierId = await upsertCarrier(info.carrier);
  await db.shipment.update({
    where: { id },
    data: {
      trackingNumber: info.trackingNumber ?? undefined,
      labelUrl: info.labelUrl ?? undefined,
      cost: info.total ?? cost ?? undefined,
      service: service ?? undefined,
      ...(carrierId ? { carrierId } : {}),
      ...(failed ? { status: "ERROR", error: info.error ?? "Skydropx no pudo generar la guía." } : info.labelUrl ? { status: "LABEL_CREATED", error: null } : {}),
    },
  });
}

const TRACK: Record<string, string> = {
  created: "LABEL_CREATED", picked_up: "IN_TRANSIT", in_transit: "IN_TRANSIT", last_mile: "IN_TRANSIT", delivery_attempt: "IN_TRANSIT",
  delivered_to_branch: "IN_TRANSIT", exception: "EXCEPTION", in_return: "RETURNING", delivered: "DELIVERED", canceled: "CANCELLED",
};
const RANK: Record<string, number> = { LABEL_PENDING: 0, LABEL_CREATED: 1, IN_TRANSIT: 2, EXCEPTION: 2, RETURNING: 2, DELIVERED: 3 };

/** Consulta a Skydropx la guía y el rastreo, guarda eventos y avanza estados del paquete y del pedido. */
export async function refreshShipment(shipmentId: string) {
  let sh = await db.shipment.findUniqueOrThrow({ where: { id: shipmentId }, include: { carrier: true } });
  if (sh.provider !== "skydropx" || !sh.externalId || sh.status === "CANCELLED") return sh;

  if (!sh.labelUrl || !sh.trackingNumber || sh.status === "LABEL_PENDING") {
    await saveShipmentInfo(sh.id, await sky.getShipment(sh.externalId));
    sh = await db.shipment.findUniqueOrThrow({ where: { id: shipmentId }, include: { carrier: true } });
  }
  if (!sh.trackingNumber || !sh.carrier) return sh;

  const events = await sky.tracking(sh.trackingNumber, sh.carrier.code);
  if (events.length) {
    await db.trackingEvent.createMany({
      data: events.map((e) => ({ shipmentId: sh.id, status: e.status, description: e.description.slice(0, 300), location: e.location?.slice(0, 120) ?? null, occurredAt: e.date })),
      skipDuplicates: true,
    });
    const last = events.reduce((a, b) => (b.date > a.date ? b : a));
    const next = TRACK[last.status];
    if (next && next !== "CANCELLED" && (RANK[next] ?? 0) >= (RANK[sh.status] ?? 0)) await applyStatus(sh.id, sh.fulfillmentOrderId, next);
  }
  return db.shipment.findUniqueOrThrow({ where: { id: shipmentId } });
}

async function applyStatus(shipmentId: string, fulfillmentId: string, status: string) {
  await db.shipment.update({ where: { id: shipmentId }, data: { status } });
  const fs: FulfillmentStatus | null = status === "DELIVERED" ? "DELIVERED" : ["IN_TRANSIT", "EXCEPTION", "RETURNING"].includes(status) ? "SHIPPED" : null;
  if (!fs) return;
  const f = await db.fulfillmentOrder.update({ where: { id: fulfillmentId }, data: { status: fs } });
  await syncOrderFromFulfillments(f.orderId);
}

/** Estado del pedido según sus paquetes (no retrocede ni toca pedidos cerrados) */
async function syncOrderFromFulfillments(orderId: string) {
  const o = await db.order.findUniqueOrThrow({ where: { id: orderId }, include: { fulfillments: true } });
  if (!["PAID", "PROCESSING", "PARTIALLY_SHIPPED", "SHIPPED"].includes(o.status)) return;
  const active = o.fulfillments.filter((f) => f.status !== "CANCELLED");
  if (!active.length) return;
  const gone = active.filter((f) => f.status === "SHIPPED" || f.status === "DELIVERED");
  const status = active.every((f) => f.status === "DELIVERED") ? "DELIVERED" : gone.length === active.length ? "SHIPPED" : gone.length ? "PARTIALLY_SHIPPED" : null;
  if (status && status !== o.status) {
    await db.order.update({ where: { id: orderId }, data: { status } });
    await sendOrderEmailsSafe(orderId);
  }
}

export async function cancelLabel(shipmentId: string) {
  const sh = await db.shipment.findUniqueOrThrow({ where: { id: shipmentId } });
  if (sh.provider !== "skydropx" || !sh.externalId) throw new ShippingError("Esta guía no es de Skydropx.");
  if (!["LABEL_PENDING", "LABEL_CREATED"].includes(sh.status)) throw new ShippingError("Solo se cancelan guías que aún no recoge la paquetería.");
  const r = await sky.cancelShipment(sh.externalId, "Cancelada desde la tienda");
  if (r.success === false) throw new ShippingError(`Skydropx no aceptó la cancelación${r.status ? ` (${r.status})` : ""}.`);
  await db.shipment.update({ where: { id: sh.id }, data: { status: "CANCELLED", error: `Cancelación solicitada${r.status ? `: ${r.status}` : ""}` } });
  await db.fulfillmentOrder.updateMany({ where: { id: sh.fulfillmentOrderId, status: "READY" }, data: { status: "PENDING" } });
}

/** Webhook: solo sirve para saber QUÉ envío consultar */
export async function handleWebhook(payload: unknown) {
  const d = (payload as { data?: { type?: string; attributes?: { tracking_number?: string | number }; relationships?: { shipment?: { data?: { id?: string } } } } })?.data;
  if (!d) return null;
  const extId = d.type === "shipments" ? (d as { id?: string }).id : d.relationships?.shipment?.data?.id;
  const tn = d.attributes?.tracking_number?.toString();
  const sh =
    (extId ? await db.shipment.findFirst({ where: { provider: "skydropx", externalId: extId } }) : null) ??
    (tn ? await db.shipment.findFirst({ where: { provider: "skydropx", trackingNumber: tn, status: { not: "CANCELLED" } }, orderBy: { createdAt: "desc" } }) : null);
  if (!sh) return null;
  await refreshShipment(sh.id);
  return sh.id;
}

/** Cron: refresca envíos abiertos y borra cotizaciones viejas */
export async function refreshOpenShipments(limit = 20) {
  await db.shippingQuote.deleteMany({ where: { expiresAt: { lt: new Date(Date.now() - 2 * 86400_000) } } });
  if (!sky.skyConfigured()) return { checked: 0, errors: 0 };
  const open = await db.shipment.findMany({ where: { provider: "skydropx", status: { in: OPEN }, externalId: { not: null } }, orderBy: { updatedAt: "asc" }, take: limit });
  let errors = 0;
  for (const s of open) {
    try {
      await refreshShipment(s.id);
    } catch {
      errors++;
    }
    await db.shipment.update({ where: { id: s.id }, data: { updatedAt: new Date() } }).catch(() => null);
  }
  return { checked: open.length, errors };
}
