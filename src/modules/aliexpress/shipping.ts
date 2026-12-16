/**
 * Envío internacional de AliExpress, cobrado aparte del precio del producto.
 * Cobro = tarifa de AliExpress a México (guardada al importar) × cantidad × (1 + recargo de envío),
 * redondeado hacia arriba al peso. El recargo es aparte del margen del producto (p. ej. 5 %).
 * Sin dependencias del servidor para poder probarlo.
 */

interface AeShipLine {
  qty: number;
  shippingCost: number; // por pieza, MXN
  estDaysMin: number | null;
  estDaysMax: number | null;
  /** false = producto importado con el envío dentro del precio (aún sin "Quitar el envío del precio"): no se cobra aparte */
  shippingSeparate?: boolean;
}

export interface AeShipCharge { price: number; minDays: number | null; maxDays: number | null }

const max = (xs: (number | null)[]) => {
  const v = xs.filter((x): x is number => x != null);
  return v.length ? Math.max(...v) : null;
};

export function aeShippingCharge(lines: AeShipLine[], markupPercent: number): AeShipCharge {
  const cost = lines.filter((l) => l.shippingSeparate !== false).reduce((n, l) => n + l.shippingCost * l.qty, 0);
  const raw = cost * (1 + Math.max(0, markupPercent) / 100);
  // El paquete llega cuando llega lo más tardado del carrito
  return { price: raw > 0 ? Math.ceil(raw - 1e-9) : 0, minDays: max(lines.map((l) => l.estDaysMin)), maxDays: max(lines.map((l) => l.estDaysMax)) };
}

/** Precio de venta de un producto de AliExpress sin envío: producto × (1 + margen), redondeado al peso. */
export const aePriceWithoutShipping = (productCost: number, marginPercent: number) => Math.ceil(productCost * (1 + marginPercent / 100) - 1e-9);

/**
 * Precio nuevo (sin envío) para una oferta que todavía trae el envío dentro del precio, o null si no se debe tocar:
 * ya está separada, o su precio no es el de la fórmula vieja (lo cambiaste a mano).
 */
export function aeRepriceCandidate(o: { price: number; cost: number; shippingCost: number; marginPercent: number; shippingSeparate: boolean }): number | null {
  if (o.shippingSeparate) return null;
  const old = Math.ceil((o.cost + o.shippingCost) * (1 + o.marginPercent / 100));
  if (Math.abs(old - o.price) >= 1) return null;
  return aePriceWithoutShipping(o.cost, o.marginPercent);
}

/**
 * Precio con el margen actual sobre el costo de AliExpress para un producto ya importado, o null si no cambia.
 * Sólo para ofertas con el envío ya separado (las otras van primero por "Quitar el envío del precio") y con costo válido.
 */
export function aeMarginCandidate(o: { price: number; cost: number; marginPercent: number; shippingSeparate: boolean }): number | null {
  if (!o.shippingSeparate || !(o.cost > 0)) return null;
  const next = aePriceWithoutShipping(o.cost, o.marginPercent);
  return Math.abs(next - o.price) >= 1 ? next : null;
}

export const aeDaysText = (c: { minDays: number | null; maxDays: number | null }) =>
  c.maxDays ? (c.minDays && c.minDays !== c.maxDays ? `${c.minDays}–${c.maxDays} días` : `${c.maxDays} días`) : "15–30 días";
