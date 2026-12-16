/**
 * Reportes de ventas (sin base de datos, para poder probarlos): series por día o mes,
 * productos más vendidos, ventas por categoría, origen y forma de pago.
 */
import type { Profit } from "./profit";

export interface SaleItem {
  sku: string;
  title: string;
  category: string;
  origin: string;
  quantity: number;
  unitPrice: number;
  unitCost: number | null;
}

export interface SaleRow {
  id: string;
  number: string;
  paidAt: Date;
  status: string;
  customer: string;
  email: string;
  city: string;
  state: string;
  shippingMethod: string;
  paymentType: string;
  coupon: string | null;
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
  items: SaleItem[];
  profit: Profit;
}

export const TZ = "America/Mexico_City";
/** "2026-12-15" en hora de México */
export const dayKey = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: TZ });
export const monthKey = (d: Date) => dayKey(d).slice(0, 7);

export const PAYMENT_TYPE_ES: Record<string, string> = {
  credit_card: "Tarjeta de crédito",
  debit_card: "Tarjeta de débito",
  prepaid_card: "Tarjeta prepagada",
  ticket: "OXXO / efectivo",
  atm: "Efectivo (cajero)",
  bank_transfer: "Transferencia SPEI",
  account_money: "Saldo Mercado Pago",
  digital_currency: "Mercado Crédito",
  consumer_credits: "Mercado Crédito",
};

const r2 = (n: number) => Math.round(n * 100) / 100;

export type Granularity = "day" | "month";
export const pickGranularity = (from: Date, to: Date): Granularity => ((to.getTime() - from.getTime()) / 86_400_000 > 92 ? "month" : "day");

/** Todas las fechas del periodo, aunque no tengan ventas (la gráfica no se salta días) */
export function periodKeys(from: Date, to: Date, g: Granularity): string[] {
  const keys: string[] = [];
  const seen = new Set<string>();
  for (let t = from.getTime(); t <= to.getTime() + 3600_000; t += g === "day" ? 86_400_000 / 2 : 86_400_000 * 10) {
    const k = g === "day" ? dayKey(new Date(t)) : monthKey(new Date(t));
    if (!seen.has(k)) {
      seen.add(k);
      keys.push(k);
    }
  }
  const last = g === "day" ? dayKey(to) : monthKey(to);
  return keys.filter((k) => k <= last);
}

export interface SeriesPoint {
  key: string;
  ventas: number;
  pedidos: number;
  ganancia: number;
  piezas: number;
}

export interface SalesReport {
  granularity: Granularity;
  totals: { ventas: number; pedidos: number; piezas: number; ganancia: number; comisiones: number; descuentos: number; envioCobrado: number; ticketPromedio: number; margen: number | null; estimado: boolean };
  series: SeriesPoint[];
  topProducts: { sku: string; title: string; piezas: number; ventas: number; ganancia: number | null }[];
  byCategory: { name: string; ventas: number; piezas: number }[];
  byOrigin: { name: string; ventas: number; pedidos: number }[];
  byPayment: { name: string; ventas: number; pedidos: number }[];
  byState: { name: string; ventas: number; pedidos: number }[];
  coupons: { code: string; pedidos: number; descuento: number }[];
}

const ORIGIN_ES: Record<string, string> = { OWN: "Inventario propio", MERCADOLIBRE: "Inventario propio", ALIEXPRESS: "AliExpress" };

function bump<T extends Record<string, number>>(map: Map<string, T>, key: string, init: () => T, add: Partial<T>) {
  const cur = map.get(key) ?? init();
  for (const [k, v] of Object.entries(add)) (cur as Record<string, number>)[k] += v as number;
  map.set(key, cur);
}

const sortDesc = <T extends { ventas: number }>(rows: T[]) => rows.sort((a, b) => b.ventas - a.ventas);

export function buildReport(rows: SaleRow[], from: Date, to: Date): SalesReport {
  const g = pickGranularity(from, to);
  const keyOf = g === "day" ? dayKey : monthKey;
  const series = new Map<string, SeriesPoint>(periodKeys(from, to, g).map((k) => [k, { key: k, ventas: 0, pedidos: 0, ganancia: 0, piezas: 0 }]));
  const products = new Map<string, { ventas: number; piezas: number; ganancia: number; noCost: number; title: string }>();
  const cats = new Map<string, { ventas: number; piezas: number }>();
  const origins = new Map<string, { ventas: number; pedidos: number }>();
  const pays = new Map<string, { ventas: number; pedidos: number }>();
  const states = new Map<string, { ventas: number; pedidos: number }>();
  const coupons = new Map<string, { pedidos: number; descuento: number }>();

  let ventas = 0, piezas = 0, ganancia = 0, comisiones = 0, descuentos = 0, envio = 0, estimado = false;

  for (const r of rows) {
    const net = r.total - r.profit.refunds;
    const qty = r.items.reduce((n, i) => n + i.quantity, 0);
    ventas += net;
    piezas += qty;
    ganancia += r.profit.profit;
    comisiones += r.profit.fee;
    descuentos += r.discount;
    envio += r.shipping;
    estimado ||= r.profit.estimated;

    const k = keyOf(r.paidAt);
    const pt = series.get(k) ?? { key: k, ventas: 0, pedidos: 0, ganancia: 0, piezas: 0 };
    pt.ventas += net;
    pt.pedidos += 1;
    pt.ganancia += r.profit.profit;
    pt.piezas += qty;
    series.set(k, pt);

    // Se reparte el descuento del cupón entre las piezas, en proporción a su precio
    const itemsTotal = r.items.reduce((n, i) => n + i.unitPrice * i.quantity, 0) || 1;
    for (const i of r.items) {
      const sold = i.unitPrice * i.quantity * (1 - r.discount / itemsTotal);
      const cur = products.get(i.sku) ?? { ventas: 0, piezas: 0, ganancia: 0, noCost: 0, title: i.title };
      cur.ventas += sold;
      cur.piezas += i.quantity;
      if (i.unitCost == null) cur.noCost += i.quantity;
      else cur.ganancia += sold - i.unitCost * i.quantity;
      products.set(i.sku, cur);
      bump(cats, i.category, () => ({ ventas: 0, piezas: 0 }), { ventas: sold, piezas: i.quantity });
    }
    const origin = [...new Set(r.items.map((i) => ORIGIN_ES[i.origin] ?? i.origin))];
    const originKey = origin.length > 1 ? "Mixto" : origin[0] ?? "—";
    bump(origins, originKey, () => ({ ventas: 0, pedidos: 0 }), { ventas: net, pedidos: 1 });
    bump(pays, PAYMENT_TYPE_ES[r.paymentType] ?? (r.paymentType || "Otro"), () => ({ ventas: 0, pedidos: 0 }), { ventas: net, pedidos: 1 });
    bump(states, r.shippingMethod === "pickup" ? "Recoger en tienda" : r.state || "Sin estado", () => ({ ventas: 0, pedidos: 0 }), { ventas: net, pedidos: 1 });
    if (r.coupon) bump(coupons, r.coupon, () => ({ pedidos: 0, descuento: 0 }), { pedidos: 1, descuento: r.discount });
  }

  const round = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === "number" ? r2(v) : v])) as T;
  const named = (m: Map<string, Record<string, number>>) => [...m].map(([name, v]) => round({ name, ...v }));

  return {
    granularity: g,
    totals: {
      ventas: r2(ventas),
      pedidos: rows.length,
      piezas,
      ganancia: r2(ganancia),
      comisiones: r2(comisiones),
      descuentos: r2(descuentos),
      envioCobrado: r2(envio),
      ticketPromedio: rows.length ? r2(ventas / rows.length) : 0,
      margen: ventas > 0 ? Math.round((ganancia / ventas) * 1000) / 10 : null,
      estimado,
    },
    series: [...series.values()].sort((a, b) => a.key.localeCompare(b.key)).map(round),
    topProducts: [...products]
      .map(([sku, v]) => ({ sku, title: v.title, piezas: v.piezas, ventas: r2(v.ventas), ganancia: v.noCost === v.piezas ? null : r2(v.ganancia) }))
      .sort((a, b) => b.ventas - a.ventas)
      .slice(0, 10),
    byCategory: sortDesc(named(cats) as { name: string; ventas: number; piezas: number }[]),
    byOrigin: sortDesc(named(origins) as { name: string; ventas: number; pedidos: number }[]),
    byPayment: sortDesc(named(pays) as { name: string; ventas: number; pedidos: number }[]),
    byState: sortDesc(named(states) as { name: string; ventas: number; pedidos: number }[]).slice(0, 10),
    coupons: [...coupons].map(([code, v]) => ({ code, pedidos: v.pedidos, descuento: r2(v.descuento) })).sort((a, b) => b.descuento - a.descuento),
  };
}

/** Periodo desde los parámetros de la página (?dias=30 o ?desde=2026-01-01&hasta=2026-01-31), en hora de México */
export function parsePeriod(sp: { dias?: string; desde?: string; hasta?: string }, now = new Date()): { from: Date; to: Date; dias: number | null; label: string } {
  const valid = (s?: string) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null);
  const desde = valid(sp.desde);
  const hasta = valid(sp.hasta);
  if (desde && hasta && desde <= hasta) {
    return { from: new Date(`${desde}T00:00:00-06:00`), to: new Date(`${hasta}T23:59:59.999-06:00`), dias: null, label: `${desde} a ${hasta}` };
  }
  const dias = [7, 30, 90, 365].includes(Number(sp.dias)) ? Number(sp.dias) : 30;
  const today = dayKey(now);
  const to = new Date(`${today}T23:59:59.999-06:00`);
  const from = new Date(to.getTime() - dias * 86_400_000 + 1);
  return { from, to, dias, label: `Últimos ${dias} días` };
}
