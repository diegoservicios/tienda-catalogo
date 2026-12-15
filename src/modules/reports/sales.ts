import "server-only";
import { db } from "@/lib/db";
import { feeFromPaymentRaw, orderProfit } from "./profit";
import type { SaleRow } from "./aggregate";

/** Pedidos que cuentan como venta (se pagaron), incluidos los reembolsados para restar el reembolso */
export const SOLD_STATUSES = ["PAID", "PROCESSING", "PARTIALLY_SHIPPED", "SHIPPED", "DELIVERED", "COMPLETED", "REFUNDED", "RETURN_REQUESTED"] as const;

const orderInclude = {
  user: { select: { name: true } },
  coupon: { select: { code: true } },
  items: { include: { variant: { select: { product: { select: { category: { select: { name: true } } } } } } } },
  payments: true,
  returns: true,
  fulfillments: { include: { shipments: true, supplierOrder: true } },
} as const;

type OrderWithAll = NonNullable<Awaited<ReturnType<typeof loadOrder>>>;
const loadOrder = (id: string) => db.order.findUnique({ where: { id }, include: orderInclude });

/** Convierte un pedido (con pagos, envíos y devoluciones) en una fila de venta con su ganancia real */
export function toSaleRow(o: OrderWithAll): SaleRow {
  const approved = o.payments.filter((p) => p.status === "APPROVED" || p.status === "REFUNDED");
  const fees = approved.map((p) => feeFromPaymentRaw(p.raw));
  const paymentFee = fees.length && fees.every((f) => f != null) ? fees.reduce((n, f) => n! + f!, 0)! : null;
  const paymentType = (approved[0]?.raw as { payment_type_id?: string } | null)?.payment_type_id ?? approved[0]?.method ?? "";

  const own = o.fulfillments.filter((f) => f.origin !== "ALIEXPRESS");
  const ae = o.fulfillments.filter((f) => f.origin === "ALIEXPRESS");
  const skyShipments = own.flatMap((f) => f.shipments).filter((s) => s.provider === "skydropx" && s.status !== "CANCELLED" && s.cost != null);
  const labels = skyShipments.filter((s) => s.status !== "QUOTED");
  const quoted = skyShipments.filter((s) => s.status === "QUOTED");
  const supplierCosts = ae.map((f) => f.supplierOrder?.costTotal);
  const supplierCost = ae.length && supplierCosts.every((c) => c != null) ? supplierCosts.reduce((n, c) => n + Number(c), 0) : null;

  const returned = o.returns.filter((r) => r.status === "REFUNDED").reduce((n, r) => n + Number(r.refundAmount ?? 0), 0);
  const refunds = o.status === "REFUNDED" && returned === 0 ? Number(o.total) : returned;

  const items = o.items.map((i) => ({
    sku: i.skuSnapshot,
    title: i.titleSnapshot,
    category: i.variant.product.category?.name ?? "Sin categoría",
    origin: i.origin,
    quantity: i.quantity,
    unitPrice: Number(i.unitPrice),
    unitCost: i.unitCost == null ? null : Number(i.unitCost),
  }));
  const addr = (o.shippingAddress ?? {}) as Record<string, string | null | boolean>;
  const str = (v: unknown) => (typeof v === "string" ? v : "");

  return {
    id: o.id,
    number: o.number,
    paidAt: o.paidAt ?? o.createdAt,
    status: o.status,
    customer: str(addr.recipient) || o.user?.name || "",
    email: o.email,
    city: str(addr.city),
    state: str(addr.state),
    shippingMethod: o.shippingMethod ?? "",
    paymentType,
    coupon: o.coupon?.code ?? null,
    subtotal: Number(o.subtotal),
    discount: Number(o.discount),
    shipping: Number(o.shippingTotal),
    total: Number(o.total),
    items,
    profit: orderProfit({
      total: Number(o.total),
      items,
      paymentFee,
      supplierCost,
      labelCost: labels.length ? labels.reduce((n, s) => n + Number(s.cost), 0) : null,
      // Sin guía: el costo que cotizó la paquetería al cobrar; si no, lo que pagó el cliente por el envío
      ownShippingCharge: quoted.length ? quoted.reduce((n, s) => n + Number(s.cost), 0) : own.reduce((n, f) => n + Number(f.shippingCharge), 0),
      aeShippingCharge: ae.reduce((n, f) => n + Number(f.shippingCharge), 0),
      refunds,
    }),
  };
}

/** Ventas pagadas dentro del periodo (por fecha de pago), de la más reciente a la más antigua */
export async function loadSales(from: Date, to: Date): Promise<SaleRow[]> {
  const orders = await db.order.findMany({
    where: { status: { in: [...SOLD_STATUSES] }, paidAt: { gte: from, lte: to } },
    include: orderInclude,
    orderBy: { paidAt: "desc" },
    take: 20_000,
  });
  return orders.map(toSaleRow);
}

export async function loadSaleRow(orderId: string) {
  const o = await loadOrder(orderId);
  return o && o.paidAt ? toSaleRow(o) : null;
}
