/**
 * Ganancia real de un pedido = lo que pagó el cliente
 *   − comisión de Mercado Pago (la real si Mercado Pago la reporta; si no, estimada)
 *   − costo de las piezas (propias: costo capturado; AliExpress: lo que pagaste al proveedor)
 *   − lo que pagaste por la guía de paquetería (si aún no hay guía, se estima con lo que cobró al cliente)
 *   − reembolsos.
 * Los montos son con IVA incluido (como se capturan precios y costos).
 */

/** Tarifa estándar de Mercado Pago México (acreditación inmediata): 3.49 % + $4, más IVA de la comisión */
export const MP_FEE_RATE = 0.0349;
export const MP_FEE_FIXED = 4;
const IVA = 0.16;

const r2 = (n: number) => Math.round(n * 100) / 100;

export const estimateMpFee = (amount: number) => (amount > 0 ? r2((amount * MP_FEE_RATE + MP_FEE_FIXED) * (1 + IVA)) : 0);

/** Suma de fee_details del pago de Mercado Pago (null si no viene) */
export function feeFromPaymentRaw(raw: unknown): number | null {
  const d = (raw as { fee_details?: { amount?: number }[] } | null)?.fee_details;
  if (!Array.isArray(d) || !d.length) return null;
  return r2(d.reduce((n, f) => n + (Number(f.amount) || 0), 0));
}

export interface ProfitInput {
  total: number;
  items: { origin: string; unitPrice: number; unitCost: number | null; quantity: number }[];
  /** Comisión real de Mercado Pago (de los pagos aprobados) o null para estimarla */
  paymentFee: number | null;
  /** Lo que pagaste al proveedor de AliExpress por este pedido (incluye su envío) o null si aún no se compra */
  supplierCost: number | null;
  /** Lo que pagaste por guías de paquetería propias o null si aún no hay guía */
  labelCost: number | null;
  /** Lo que cobró al cliente por el envío desde tu almacén (para estimar si no hay guía) */
  ownShippingCharge: number;
  /** Lo que cobró al cliente por el envío internacional (para estimar si no se ha comprado al proveedor) */
  aeShippingCharge: number;
  refunds: number;
}

export interface Profit {
  revenue: number;
  fee: number;
  feeEstimated: boolean;
  productCost: number;
  shippingCost: number;
  estimated: boolean; // algún costo es aproximado
  missingCost: number; // piezas sin costo capturado
  refunds: number;
  profit: number;
  margin: number | null; // % sobre lo cobrado
}

export function orderProfit(i: ProfitInput): Profit {
  const fee = i.paymentFee ?? estimateMpFee(i.total);
  const own = i.items.filter((x) => x.origin !== "ALIEXPRESS");
  const ae = i.items.filter((x) => x.origin === "ALIEXPRESS");
  const missingCost = own.filter((x) => x.unitCost == null).reduce((n, x) => n + x.quantity, 0) + (i.supplierCost == null ? ae.filter((x) => x.unitCost == null).reduce((n, x) => n + x.quantity, 0) : 0);

  let productCost = own.reduce((n, x) => n + (x.unitCost ?? 0) * x.quantity, 0);
  let shippingCost = 0;
  let estimated = i.paymentFee == null;

  if (ae.length) {
    if (i.supplierCost != null) productCost += i.supplierCost; // el pedido al proveedor ya incluye su envío
    else {
      productCost += ae.reduce((n, x) => n + (x.unitCost ?? 0) * x.quantity, 0);
      shippingCost += i.aeShippingCharge; // aproximado: lo que cobraste por el envío internacional
      estimated = true;
    }
  }
  if (own.length) {
    if (i.labelCost != null) shippingCost += i.labelCost;
    else if (i.ownShippingCharge > 0) {
      shippingCost += i.ownShippingCharge;
      estimated = true;
    }
  }
  const profit = r2(i.total - fee - productCost - shippingCost - i.refunds);
  const net = i.total - i.refunds;
  return {
    revenue: r2(i.total),
    fee: r2(fee),
    feeEstimated: i.paymentFee == null,
    productCost: r2(productCost),
    shippingCost: r2(shippingCost),
    estimated: estimated || missingCost > 0,
    missingCost,
    refunds: r2(i.refunds),
    profit,
    margin: net > 0 ? Math.round((profit / net) * 1000) / 10 : null,
  };
}
