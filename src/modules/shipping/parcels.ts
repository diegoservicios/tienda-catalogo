import { createHash } from "node:crypto";
import { estimateDims } from "@/modules/catalog/dims";
import { planParcels, type PackItem } from "./packing";
import type * as sky from "./skydropx";
import type { SkydropxSettings } from "@/lib/settings";

/** Paquetes de un pedido (sin base de datos): qué cajas se mandan a Skydropx con qué medidas y peso. */

export class ShippingError extends Error {}

interface ParcelItem { title: string; categorySlug?: string | null; qty: number; weightG: number | null; lengthCm: unknown; widthCm: unknown; heightCm: unknown }

/** Paquetes del pedido: el empaque más chico donde cabe todo (o varios si no cabe en uno). */
export function buildParcels(items: ParcelItem[], s: Pick<SkydropxSettings, "boxes" | "defaultItemWeightG">): sky.Parcel[] {
  const pack: PackItem[] = items.map((i) => {
    // Sin peso capturado: estimado por tipo de pieza / categoría (lo mismo que "Estimar las que faltan")
    const est = i.weightG == null ? estimateDims({ sku: "", title: i.title, categorySlug: i.categorySlug ?? null }) : null;
    const w = i.weightG ?? est?.weightG ?? s.defaultItemWeightG;
    if (w == null || w <= 0) throw new ShippingError(`“${i.title}” no tiene peso capturado; no podemos cotizar el envío en línea. Escríbenos y te cotizamos.`);
    let d = [i.lengthCm, i.widthCm, i.heightCm].map(Number);
    if (!d.every((n) => n > 0) && est) d = [est.lengthCm, est.widthCm, est.heightCm];
    return { title: i.title, qty: i.qty, weightG: w, dims: d.every((n) => n > 0) ? (d as [number, number, number]) : null };
  });
  try {
    return planParcels(pack, s.boxes).map((p) => ({ length: p.length, width: p.width, height: p.height, weight: p.weightKg }));
  } catch (e) {
    throw new ShippingError((e as Error).message);
  }
}

/** Cuántos paquetes llevaba la cotización guardada (antes era un solo objeto; ahora una lista). */
export function packagesInQuote(parcel: unknown): number | null {
  if (Array.isArray(parcel)) return parcel.length || null;
  return parcel && typeof parcel === "object" ? 1 : null;
}

export const cartHash = (lines: { sku: string; qty: number }[]) => {
  const m = new Map<string, number>();
  for (const l of lines) m.set(l.sku, (m.get(l.sku) ?? 0) + l.qty);
  return createHash("sha256").update([...m].sort(([a], [b]) => a.localeCompare(b)).map(([s, q]) => `${s}:${q}`).join("|")).digest("hex");
};
