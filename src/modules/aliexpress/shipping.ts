/**
 * Envío internacional de AliExpress, cobrado aparte del precio del producto.
 * Costo = tarifa de AliExpress a México (guardada al importar) × cantidad × (1 + margen).
 * Sin dependencias del servidor para poder probarlo.
 */

export interface AeShipLine {
  qty: number;
  shippingCost: number; // por pieza, MXN
  marginPercent: number | null;
  estDaysMin: number | null;
  estDaysMax: number | null;
}

export interface AeShipCharge { price: number; minDays: number | null; maxDays: number | null }

const max = (xs: (number | null)[]) => {
  const v = xs.filter((x): x is number => x != null);
  return v.length ? Math.max(...v) : null;
};

export function aeShippingCharge(lines: AeShipLine[]): AeShipCharge {
  const raw = lines.reduce((n, l) => n + l.shippingCost * l.qty * (1 + (l.marginPercent ?? 0) / 100), 0);
  // El paquete llega cuando llega lo más tardado del carrito
  return { price: raw > 0 ? Math.ceil(raw - 1e-9) : 0, minDays: max(lines.map((l) => l.estDaysMin)), maxDays: max(lines.map((l) => l.estDaysMax)) };
}

/** Precio de venta de un producto de AliExpress sin envío: producto × (1 + margen), redondeado al peso. */
export const aePriceWithoutShipping = (productCost: number, marginPercent: number) => Math.ceil(productCost * (1 + marginPercent / 100) - 1e-9);

export const aeDaysText = (c: { minDays: number | null; maxDays: number | null }) =>
  c.maxDays ? (c.minDays && c.minDays !== c.maxDays ? `${c.minDays}–${c.maxDays} días` : `${c.maxDays} días`) : "15–30 días";
