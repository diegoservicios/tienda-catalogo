import ExcelJS from "exceljs";
import { getCurrentUser } from "@/lib/auth";
import { getCompany } from "@/lib/settings";
import { buildReport, dayKey, parsePeriod, PAYMENT_TYPE_ES, TZ } from "@/modules/reports/aggregate";
import { loadSales } from "@/modules/reports/sales";
import { ORDER_STATUS } from "@/app/admin/pedidos/labels";

export const dynamic = "force-dynamic";

const MONEY = '"$"#,##0.00;[Red]-"$"#,##0.00';
/** Excel no guarda zona horaria: se escribe la hora de México como si fuera UTC, igual en cualquier servidor */
const PARTS = new Intl.DateTimeFormat("en-US", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
function local(d: Date) {
  const p = Object.fromEntries(PARTS.formatToParts(d).map((x) => [x.type, x.value]));
  return new Date(Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second));
}

/** Descarga las ventas del periodo en Excel: resumen, pedidos, artículos y productos */
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user || user.role === "CUSTOMER") return new Response("No autorizado", { status: 401 });

  const sp = Object.fromEntries(new URL(req.url).searchParams) as Record<string, string>;
  const period = parsePeriod(sp);
  const [rows, company] = await Promise.all([loadSales(period.from, period.to), getCompany()]);
  const report = buildReport(rows, period.from, period.to);

  const wb = new ExcelJS.Workbook();
  wb.creator = company.name;
  wb.created = new Date();

  const style = (ws: ExcelJS.Worksheet, money: string[] = [], dates: string[] = []) => {
    const head = ws.getRow(1);
    head.font = { bold: true, color: { argb: "FFFFFFFF" } };
    head.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0E2241" } };
    head.alignment = { vertical: "middle" };
    head.height = 20;
    ws.views = [{ state: "frozen", ySplit: 1 }];
    if (ws.rowCount > 1) ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: ws.columnCount } };
    for (const k of money) ws.getColumn(k).numFmt = MONEY;
    for (const k of dates) ws.getColumn(k).numFmt = "dd/mm/yyyy hh:mm";
  };

  // Resumen
  const sum = wb.addWorksheet("Resumen");
  sum.columns = [{ header: "Concepto", key: "k", width: 34 }, { header: "Valor", key: "v", width: 20 }];
  const t = report.totals;
  sum.addRows([
    { k: "Periodo", v: `${dayKey(period.from)} a ${dayKey(period.to)}` },
    { k: "Pedidos pagados", v: t.pedidos },
    { k: "Piezas vendidas", v: t.piezas },
    { k: "Ventas (sin reembolsos)", v: t.ventas },
    { k: "Ticket promedio", v: t.ticketPromedio },
    { k: "Descuentos por cupón", v: t.descuentos },
    { k: "Envío cobrado a clientes", v: t.envioCobrado },
    { k: "Comisiones de Mercado Pago", v: t.comisiones },
    { k: "Ganancia real", v: t.ganancia },
    { k: "Margen", v: t.margen == null ? "—" : `${t.margen} %` },
    { k: "Nota", v: t.estimado ? "Algunos costos son aproximados (comisión, guía o piezas sin costo capturado)." : "Todos los costos son reales." },
  ]);
  style(sum);
  for (const r of [4, 5, 6, 7, 8, 9]) sum.getCell(`B${r + 1}`).numFmt = MONEY;

  // Pedidos
  const ped = wb.addWorksheet("Pedidos");
  ped.columns = [
    { header: "Pedido", key: "number", width: 22 },
    { header: "Fecha de pago", key: "paidAt", width: 18 },
    { header: "Estado", key: "status", width: 20 },
    { header: "Cliente", key: "customer", width: 26 },
    { header: "Correo", key: "email", width: 28 },
    { header: "Ciudad", key: "city", width: 18 },
    { header: "Estado (lugar)", key: "state", width: 16 },
    { header: "Entrega", key: "shipping", width: 16 },
    { header: "Forma de pago", key: "payment", width: 20 },
    { header: "Cupón", key: "coupon", width: 14 },
    { header: "Piezas", key: "pieces", width: 8 },
    { header: "Productos", key: "subtotal", width: 14 },
    { header: "Descuento", key: "discount", width: 13 },
    { header: "Envío cobrado", key: "ship", width: 14 },
    { header: "Total cobrado", key: "total", width: 14 },
    { header: "Comisión MP", key: "fee", width: 13 },
    { header: "Costo piezas", key: "cost", width: 14 },
    { header: "Costo envío", key: "shipCost", width: 13 },
    { header: "Reembolsos", key: "refunds", width: 13 },
    { header: "Ganancia", key: "profit", width: 14 },
    { header: "Margen %", key: "margin", width: 10 },
    { header: "¿Aproximado?", key: "estimated", width: 13 },
  ];
  for (const r of rows) {
    ped.addRow({
      number: r.number,
      paidAt: local(r.paidAt),
      status: ORDER_STATUS[r.status]?.label ?? r.status,
      customer: r.customer,
      email: r.email,
      city: r.city,
      state: r.state,
      shipping: r.shippingMethod === "pickup" ? "Recoger en tienda" : r.shippingMethod === "skydropx" ? "Paquetería" : "Envío",
      payment: PAYMENT_TYPE_ES[r.paymentType] ?? r.paymentType,
      coupon: r.coupon ?? "",
      pieces: r.items.reduce((n, i) => n + i.quantity, 0),
      subtotal: r.subtotal,
      discount: r.discount,
      ship: r.shipping,
      total: r.total,
      fee: r.profit.fee,
      cost: r.profit.productCost,
      shipCost: r.profit.shippingCost,
      refunds: r.profit.refunds,
      profit: r.profit.profit,
      margin: r.profit.margin ?? "",
      estimated: r.profit.estimated ? "Sí" : "No",
    });
  }
  if (rows.length) {
    const n = rows.length + 1;
    const totalRow = ped.addRow({ number: "TOTAL", pieces: { formula: `SUM(K2:K${n})` }, subtotal: { formula: `SUM(L2:L${n})` }, discount: { formula: `SUM(M2:M${n})` }, ship: { formula: `SUM(N2:N${n})` }, total: { formula: `SUM(O2:O${n})` }, fee: { formula: `SUM(P2:P${n})` }, cost: { formula: `SUM(Q2:Q${n})` }, shipCost: { formula: `SUM(R2:R${n})` }, refunds: { formula: `SUM(S2:S${n})` }, profit: { formula: `SUM(T2:T${n})` } });
    totalRow.font = { bold: true };
  }
  style(ped, ["subtotal", "discount", "ship", "total", "fee", "cost", "shipCost", "refunds", "profit"], ["paidAt"]);

  // Artículos
  const art = wb.addWorksheet("Artículos");
  art.columns = [
    { header: "Pedido", key: "number", width: 22 },
    { header: "Fecha de pago", key: "paidAt", width: 18 },
    { header: "SKU", key: "sku", width: 18 },
    { header: "Producto", key: "title", width: 44 },
    { header: "Categoría", key: "category", width: 18 },
    { header: "Origen", key: "origin", width: 14 },
    { header: "Cantidad", key: "qty", width: 9 },
    { header: "Precio unitario", key: "price", width: 14 },
    { header: "Costo unitario", key: "cost", width: 14 },
    { header: "Importe", key: "amount", width: 14 },
  ];
  for (const r of rows) {
    for (const i of r.items) {
      art.addRow({ number: r.number, paidAt: local(r.paidAt), sku: i.sku, title: i.title, category: i.category, origin: i.origin === "ALIEXPRESS" ? "AliExpress" : "Propio", qty: i.quantity, price: i.unitPrice, cost: i.unitCost ?? "", amount: i.unitPrice * i.quantity });
    }
  }
  style(art, ["price", "cost", "amount"], ["paidAt"]);

  // Productos (más vendidos)
  const prod = wb.addWorksheet("Productos");
  prod.columns = [
    { header: "SKU", key: "sku", width: 18 },
    { header: "Producto", key: "title", width: 44 },
    { header: "Piezas", key: "piezas", width: 9 },
    { header: "Ventas", key: "ventas", width: 14 },
    { header: "Ganancia (antes de comisión y envío)", key: "ganancia", width: 22 },
  ];
  const bySku = new Map<string, { title: string; piezas: number; ventas: number; ganancia: number; sinCosto: boolean }>();
  for (const r of rows) {
    // El descuento del cupón se reparte entre las piezas, en proporción a su precio
    const itemsTotal = r.items.reduce((n, i) => n + i.unitPrice * i.quantity, 0) || 1;
    for (const i of r.items) {
      const cur = bySku.get(i.sku) ?? { title: i.title, piezas: 0, ventas: 0, ganancia: 0, sinCosto: false };
      const sold = i.unitPrice * i.quantity * (1 - r.discount / itemsTotal);
      cur.piezas += i.quantity;
      cur.ventas += sold;
      if (i.unitCost == null) cur.sinCosto = true;
      else cur.ganancia += sold - i.unitCost * i.quantity;
      bySku.set(i.sku, cur);
    }
  }
  const r2 = (n: number) => Math.round(n * 100) / 100;
  for (const [sku, v] of [...bySku].sort((a, b) => b[1].ventas - a[1].ventas)) {
    prod.addRow({ sku, title: v.title, piezas: v.piezas, ventas: r2(v.ventas), ganancia: v.sinCosto ? "Falta costo" : r2(v.ganancia) });
  }
  style(prod, ["ventas", "ganancia"]);

  const buf = await wb.xlsx.writeBuffer();
  const name = `ventas_${dayKey(period.from)}_a_${dayKey(period.to)}.xlsx`;
  return new Response(buf as ArrayBuffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "no-store",
    },
  });
}
