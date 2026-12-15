import "server-only";
import { db } from "@/lib/db";
import { getShipping, getSkydropxSettings, type SkydropxSettings } from "@/lib/settings";
import * as sky from "./skydropx";
import { buildParcels, cartHash, ShippingError } from "./parcels";
import type { Prisma } from "@/generated/prisma/client";

/**
 * Envíos con Skydropx:
 *  - Checkout: se cotiza con la dirección del cliente y se GUARDA la cotización en el servidor;
 *    el navegador solo manda (quoteId, rateId), así el precio no se puede alterar.
 *  - Panel: "Generar guía" usa el servicio que pagó el cliente (o lo recotiza si la tarifa venció).
 *  - Rastreo: webhook firmado + consulta periódica. Nunca se confía en el contenido del webhook: se vuelve a consultar a Skydropx.
 */

const QUOTE_TTL_MS = 2 * 3600_000; // el cliente tiene 2 h para pagar con esa tarifa

export async function skydropxReady(s?: SkydropxSettings) {
  const cfg = s ?? (await getSkydropxSettings());
  return sky.skyConfigured() && cfg.enabled && !!cfg.origin && cfg.boxes.length > 0;
}

const customerPrice = (cost: number, s: SkydropxSettings) => Math.ceil(cost * (1 + (s.markupPercent || 0) / 100) + (s.markupFixed || 0));

export interface AddressLike { recipient: string; phone: string; street: string; extNumber: string; intNumber?: string | null; neighborhood: string; postalCode: string; city: string; state: string; references?: string | null }
export const areaOf = (a: AddressLike): sky.SkyArea => ({ postalCode: a.postalCode, state: a.state, city: a.city, neighborhood: a.neighborhood });
export const originArea = (s: SkydropxSettings): sky.SkyArea => ({ postalCode: s.origin!.postalCode, state: s.origin!.state, city: s.origin!.city, neighborhood: s.origin!.neighborhood });

interface StoredRate { id: string; carrierCode: string; carrier: string; service: string; serviceCode: string; cost: number; price: number; days: number | null }
export interface PublicRate { id: string; carrier: string; service: string; days: number | null; price: number }

export async function quoteCheckout(input: { userId: string; addressId: string; lines: { sku: string; qty: number }[] }): Promise<{ none: true } | { quoteId: string; rates: PublicRate[] }> {
  const s = await getSkydropxSettings();
  if (!(await skydropxReady(s))) throw new ShippingError("El cotizador de envíos no está activo.");

  const recent = await db.shippingQuote.count({ where: { userId: input.userId, createdAt: { gt: new Date(Date.now() - 10 * 60_000) } } });
  if (recent >= 15) throw new ShippingError("Demasiadas cotizaciones seguidas. Espera unos minutos.");

  const qty = new Map<string, number>();
  for (const l of input.lines) qty.set(l.sku, (qty.get(l.sku) ?? 0) + l.qty);
  const variants = await db.variant.findMany({ where: { sku: { in: [...qty.keys()] }, isActive: true, product: { status: "ACTIVE" } }, include: { product: { include: { category: { select: { slug: true } } } } } });
  const own = variants.filter((v) => v.product.origin !== "ALIEXPRESS");
  if (!own.length) return { none: true }; // sólo AliExpress: no hay paquete propio que enviar

  const address = await db.address.findFirst({ where: { id: input.addressId, userId: input.userId } });
  if (!address) throw new ShippingError("Elige una dirección de envío.");

  const parcels = buildParcels(own.map((v) => ({ title: v.product.title, categorySlug: v.product.category?.slug, qty: qty.get(v.sku)!, weightG: v.weightG, lengthCm: v.lengthCm, widthCm: v.widthCm, heightCm: v.heightCm })), s);
  const r = await sky.quoteRates(originArea(s), areaOf(address), parcels, s.carriers);
  if (!r.rates.length) {
    throw new ShippingError(r.completed ? "Ninguna paquetería da servicio a ese código postal. Revisa la dirección o escríbenos." : "La cotización tardó demasiado. Intenta de nuevo.");
  }

  // Una opción por servicio, las más baratas primero
  const seen = new Set<string>();
  let rates: StoredRate[] = r.rates
    .map((x) => ({ id: x.id, carrierCode: x.carrierCode, carrier: x.carrier, service: x.service, serviceCode: x.serviceCode, cost: x.total, price: customerPrice(x.total, s), days: x.days }))
    .sort((a, b) => a.price - b.price || (a.days ?? 99) - (b.days ?? 99))
    .filter((x) => (seen.has(`${x.carrierCode}:${x.serviceCode}`) ? false : (seen.add(`${x.carrierCode}:${x.serviceCode}`), true)))
    .slice(0, Math.max(1, s.maxOptions));

  const subtotal = own.reduce((n, v) => n + Number(v.price) * qty.get(v.sku)!, 0); // "envío gratis desde" sólo cuenta lo que envías tú
  const ship = await getShipping();
  if (ship.freeOver != null && subtotal >= ship.freeOver) rates = rates.map((x, i) => (i === 0 ? { ...x, price: 0 } : x));

  const q = await db.shippingQuote.create({
    data: {
      userId: input.userId,
      addressId: address.id,
      cartHash: cartHash(input.lines),
      quotationId: r.quotationId,
      parcel: parcels as unknown as Prisma.InputJsonValue,
      rates: rates as unknown as Prisma.InputJsonValue,
      expiresAt: new Date(Date.now() + QUOTE_TTL_MS),
    },
  });
  return { quoteId: q.id, rates: rates.map(({ id, carrier, service, days, price }) => ({ id, carrier, service, days, price })) };
}

/** Lo usa createOrder: la tarifa sale de la cotización guardada, no del navegador. */
export async function resolveQuotedRate(input: { userId: string; addressId: string; quoteId: string | null | undefined; rateId: string | null | undefined; lines: { sku: string; qty: number }[] }) {
  if (!input.quoteId || !input.rateId) throw new ShippingError("Elige una opción de envío.");
  const q = await db.shippingQuote.findFirst({ where: { id: input.quoteId, userId: input.userId } });
  if (!q || q.addressId !== input.addressId || q.cartHash !== cartHash(input.lines)) throw new ShippingError("Tu carrito o dirección cambiaron. Vuelve a cotizar el envío.");
  if (q.expiresAt < new Date()) throw new ShippingError("La cotización de envío venció. Vuelve a cotizar.");
  const rate = (q.rates as unknown as StoredRate[]).find((r) => r.id === input.rateId);
  if (!rate) throw new ShippingError("Elige una opción de envío.");
  return { ...rate, quotationId: q.quotationId };
}

export const serviceLabel = (r: { carrier: string; service: string }) => `${r.carrier} · ${r.service}`.trim();
