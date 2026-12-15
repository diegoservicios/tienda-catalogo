import type { Product } from "./types";

/**
 * Cómo y cuándo llega un producto, para mostrarlo igual en tarjetas, ficha y buscador.
 * - Inventario propio con existencia: "Envío inmediato" (la fecha exacta la da la paquetería al pagar).
 * - AliExpress: "Sobre pedido" con rango de fechas según los días que da el proveedor.
 */
export type DeliveryKind = "immediate" | "on-order" | "sold-out";

export interface DeliveryInfo {
  kind: DeliveryKind;
  /** Texto corto para la etiqueta */
  label: string;
  /** Detalle: rango de fechas o de dónde sale */
  detail: string;
  /** Solo sobre pedido: rango estimado */
  window?: { from: Date; to: Date };
  shippingIncluded?: boolean;
}

const DEFAULT_IMPORT_DAYS: [number, number] = [15, 30];
const TZ = "America/Mexico_City";

const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86_400_000);

/** "5 ene" — o "5 ene 2027" si cae en otro año */
export function shortDate(d: Date, now: Date): string {
  const sameYear = d.toLocaleDateString("es-MX", { timeZone: TZ, year: "numeric" }) === now.toLocaleDateString("es-MX", { timeZone: TZ, year: "numeric" });
  return d
    .toLocaleDateString("es-MX", { timeZone: TZ, day: "numeric", month: "short", ...(sameYear ? {} : { year: "numeric" }) })
    .replace(".", "");
}

/** "entre el 5 y el 20 ene" / "entre el 28 dic y el 12 ene" */
export function dateRange(from: Date, to: Date, now: Date): string {
  const sameMonth =
    from.toLocaleDateString("es-MX", { timeZone: TZ, month: "numeric", year: "numeric" }) ===
    to.toLocaleDateString("es-MX", { timeZone: TZ, month: "numeric", year: "numeric" });
  const fromText = sameMonth ? from.toLocaleDateString("es-MX", { timeZone: TZ, day: "numeric" }) : shortDate(from, now);
  return `entre el ${fromText} y el ${shortDate(to, now)}`;
}

export function deliveryInfo(p: Pick<Product, "origin" | "stock" | "supplierEtaDays" | "aeShippingSeparate">, now = new Date()): DeliveryInfo {
  if (p.origin === "ALIEXPRESS") {
    const [a, b] = p.supplierEtaDays ?? DEFAULT_IMPORT_DAYS;
    const from = addDays(now, a);
    const to = addDays(now, b);
    return {
      kind: "on-order",
      label: "Sobre pedido",
      detail: `Llega ${dateRange(from, to, now)}`,
      window: { from, to },
      shippingIncluded: p.aeShippingSeparate === false,
    };
  }
  if (p.stock > 0) return { kind: "immediate", label: "Envío inmediato", detail: "Sale de Villahermosa, Tab." };
  return { kind: "sold-out", label: "Agotado", detail: "Pregúntanos cuándo vuelve" };
}
