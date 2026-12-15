/**
 * Ganancia por pieza antes de comisiones de cobro y del envío al cliente.
 * Importados: costo del proveedor + su envío (si el envío no se cobra aparte, sale de tu ganancia).
 */
export interface MarginInput {
  price: number; // precio de venta, IVA incluido
  cost: number | null; // costo propio o del proveedor
  supplierShipping?: number; // envío del proveedor
  shippingSeparate?: boolean; // true = el cliente paga el envío internacional aparte
}

export const LOW_MARGIN_PERCENT = 15;

export function margin(m: MarginInput): { profit: number; percent: number } | null {
  if (m.cost == null || m.price <= 0) return null;
  const totalCost = m.cost + (m.shippingSeparate ? 0 : (m.supplierShipping ?? 0));
  const profit = Math.round((m.price - totalCost) * 100) / 100;
  return { profit, percent: Math.round((profit / m.price) * 1000) / 10 };
}

export interface LowMarginRow {
  productId: string;
  title: string;
  sku: string;
  price: number;
  profit: number;
  percent: number;
  imported: boolean;
}

/** Piezas con ganancia menor al límite, de la peor a la mejor */
export function lowMargins<T extends MarginInput & Omit<LowMarginRow, "profit" | "percent">>(rows: T[], limit = LOW_MARGIN_PERCENT): LowMarginRow[] {
  return rows
    .map((r) => ({ r, m: margin(r) }))
    .filter((x): x is { r: T; m: { profit: number; percent: number } } => !!x.m && x.m.percent < limit)
    .sort((a, b) => a.m.percent - b.m.percent)
    .map(({ r, m }) => ({ productId: r.productId, title: r.title, sku: r.sku, price: r.price, imported: r.imported, ...m }));
}
