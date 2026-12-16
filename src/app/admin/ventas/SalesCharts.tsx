"use client";

import { useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipContentProps } from "recharts";
import type { NameType, ValueType } from "recharts/types/component/DefaultTooltipContent";
import type { SalesReport } from "@/modules/reports/aggregate";

/**
 * Gráficas del panel de ventas. Un solo color por gráfica (una serie), sin doble eje:
 * cada medida (ventas, ganancia, pedidos, piezas) se elige con los botones y usa su propia escala.
 * Toda la información también está en las tablas de abajo.
 */
const SERIES = "#257de0"; // azul validado (contraste ≥ 3:1 sobre blanco)
const NEGATIVE = "#ec4647";
const GRID = "#e2e8f0";
const AXIS = "#5d687a";

const mxn = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 });
const mxn2 = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });
const compact = new Intl.NumberFormat("es-MX", { notation: "compact", maximumFractionDigits: 1 });

type Metric = "ventas" | "ganancia" | "pedidos" | "piezas";
const METRICS: { key: Metric; label: string; money: boolean }[] = [
  { key: "ventas", label: "Ventas", money: true },
  { key: "ganancia", label: "Ganancia", money: true },
  { key: "pedidos", label: "Pedidos", money: false },
  { key: "piezas", label: "Piezas", money: false },
];

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
function keyLabel(key: string, long = false) {
  const [y, m, d] = key.split("-").map(Number);
  if (!d) return long ? `${MONTHS[m - 1]} ${y}` : `${MONTHS[m - 1]} ${String(y).slice(2)}`;
  return long ? `${d} ${MONTHS[m - 1]} ${y}` : `${d} ${MONTHS[m - 1]}`;
}

function TipBox({ title, value, detail }: { title: string; value: string; detail?: string }) {
  return (
    <div className="rounded-lg border border-line bg-white px-3 py-2 text-sm shadow-lg">
      <p className="text-base font-bold tabular-nums text-ink">{value}</p>
      <p className="text-xs text-muted">{title}</p>
      {detail && <p className="mt-0.5 text-xs text-muted">{detail}</p>}
    </div>
  );
}

export function TrendChart({ report }: { report: SalesReport }) {
  const [metric, setMetric] = useState<Metric>("ventas");
  const m = METRICS.find((x) => x.key === metric)!;
  const fmt = (v: number) => (m.money ? mxn.format(v) : v.toLocaleString("es-MX"));
  const total = report.series.reduce((n, p) => n + p[metric], 0);
  const best = report.series.reduce<(typeof report.series)[number] | null>((a, b) => (!a || b[metric] > a[metric] ? b : a), null);
  const many = report.series.length > 45;

  return (
    <section className="rounded-2xl border border-line bg-white p-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold">{m.label} por {report.granularity === "day" ? "día" : "mes"}</h2>
          <p className="text-sm text-muted">
            Total del periodo: <strong className="tabular-nums text-ink">{m.money ? mxn2.format(total) : total.toLocaleString("es-MX")}</strong>
            {best && best[metric] > 0 && <> · Mejor {report.granularity === "day" ? "día" : "mes"}: {keyLabel(best.key, true)} ({fmt(best[metric])})</>}
          </p>
        </div>
        <div role="group" aria-label="Qué medir" className="flex rounded-lg border border-line p-0.5 text-sm">
          {METRICS.map((x) => (
            <button
              key={x.key}
              type="button"
              aria-pressed={metric === x.key}
              onClick={() => setMetric(x.key)}
              className={`rounded-md px-3 py-1 font-medium ${metric === x.key ? "bg-navy-900 text-white" : "text-muted hover:text-ink"}`}
            >
              {x.label}
            </button>
          ))}
        </div>
      </header>
      <div className="mt-4 h-72" role="img" aria-label={`Gráfica de ${m.label.toLowerCase()} por ${report.granularity === "day" ? "día" : "mes"}`}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={report.series} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} barCategoryGap={many ? 1 : "18%"}>
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis dataKey="key" tickFormatter={(k) => keyLabel(k)} tick={{ fill: AXIS, fontSize: 12 }} tickLine={false} axisLine={{ stroke: GRID }} minTickGap={16} />
            <YAxis tickFormatter={(v) => (m.money ? `$${compact.format(v)}` : compact.format(v))} tick={{ fill: AXIS, fontSize: 12 }} tickLine={false} axisLine={false} width={56} allowDecimals={m.money} />
            <Tooltip
              cursor={{ fill: "rgba(15,29,51,0.06)" }}
              content={({ active, payload }: TooltipContentProps<ValueType, NameType>) => {
                const p = active && payload?.[0]?.payload as (typeof report.series)[number] | undefined;
                if (!p) return null;
                return <TipBox title={keyLabel(p.key, true)} value={fmt(p[metric])} detail={`${p.pedidos} pedido${p.pedidos === 1 ? "" : "s"} · ${p.piezas} pieza${p.piezas === 1 ? "" : "s"}`} />;
              }}
            />
            <Bar dataKey={metric} radius={[4, 4, 0, 0]} isAnimationActive={false}>
              {report.series.map((p) => <Cell key={p.key} fill={p[metric] < 0 ? NEGATIVE : SERIES} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      {metric === "ganancia" && <p className="mt-2 text-xs text-muted">Las barras rojas son días con pérdida (reembolsos o ventas por debajo del costo).</p>}
    </section>
  );
}

interface RankRow {
  name: string;
  value: number;
  detail?: string;
}

/**
 * Barras horizontales ordenadas (top productos, categorías, forma de pago…).
 * En HTML para que los nombres largos se lean completos; al pasar el mouse o enfocar se ve el detalle.
 */
export function RankChart({ title, rows, money = true, empty = "Sin datos en este periodo." }: { title: string; rows: RankRow[]; money?: boolean; empty?: string }) {
  const data = rows.slice(0, 8);
  const max = Math.max(...data.map((r) => r.value), 0) || 1;
  const fmt = (v: number) => (money ? mxn.format(v) : v.toLocaleString("es-MX"));
  return (
    <section className="rounded-2xl border border-line bg-white p-5">
      <h2 className="font-semibold">{title}</h2>
      {data.length === 0 ? (
        <p className="mt-3 text-sm text-muted">{empty}</p>
      ) : (
        <ol className="mt-3 space-y-1">
          {data.map((r) => (
            <li key={r.name} tabIndex={0} className="group rounded-lg px-2 py-1.5 outline-none hover:bg-surface focus-visible:bg-surface focus-visible:ring-2 focus-visible:ring-sky-brand">
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="min-w-0 truncate" title={r.name}>{r.name}</span>
                <strong className="shrink-0 tabular-nums">{fmt(r.value)}</strong>
              </div>
              <div className="mt-1 h-2.5 rounded-r bg-surface" aria-hidden>
                <div className="h-full rounded-r transition-[filter] group-hover:brightness-110" style={{ width: `${Math.max(1.5, (Math.max(r.value, 0) / max) * 100)}%`, background: SERIES }} />
              </div>
              {r.detail && <p className="mt-0.5 hidden text-xs text-muted group-hover:block group-focus-visible:block">{r.detail}</p>}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
