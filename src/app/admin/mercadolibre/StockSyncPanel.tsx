"use client";

import { useState, useTransition } from "react";
import { applyStockSyncAction, previewStockSyncAction } from "@/modules/mercadolibre/actions";
import type { SyncSummary } from "@/modules/mercadolibre/stock-sync";

export function StockSyncPanel() {
  const [summary, setSummary] = useState<SyncSummary | null>(null);
  const [applied, setApplied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const run = (apply: boolean) =>
    start(async () => {
      setError(null);
      const r = apply ? await applyStockSyncAction() : await previewStockSyncAction();
      if (r.error) return setError(r.error);
      setSummary(r.summary ?? null);
      setApplied(apply);
    });

  return (
    <section className="mb-6 rounded-2xl border border-line bg-white p-5">
      <h2 className="mb-1 font-semibold">Sincronizar estado y existencia con Mercado Libre</h2>
      <p className="mb-4 max-w-3xl text-sm text-muted">
        Deja <strong>activos solo</strong> los productos cuya publicación está activa y con existencia en Mercado Libre, y copia esa existencia.
        Las publicaciones en <strong>Full</strong> quedan con <strong>5 piezas</strong>. Los activos que ya no cumplen se <em>pausan</em> (no se borran).
        Los productos de AliExpress que no están en Mercado Libre no se tocan. No cambia nada en Mercado Libre.
      </p>
      {error && <p role="alert" className="mb-3 rounded-lg bg-alert-50 px-3 py-2 text-sm text-alert">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button onClick={() => run(false)} disabled={pending} className="rounded-lg border border-line px-4 py-2 text-sm font-semibold hover:bg-surface disabled:opacity-60">
          {pending ? "Leyendo Mercado Libre…" : "1. Revisar cambios"}
        </button>
        {summary && !applied && (
          <button onClick={() => run(true)} disabled={pending} className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-600 disabled:opacity-60">
            2. Aplicar {summary.cambios.length} cambios
          </button>
        )}
      </div>

      {summary && (
        <div className="mt-4 space-y-3 text-sm">
          <p className={applied ? "rounded-lg bg-brand-50 px-3 py-2 text-brand-700" : "text-muted"}>
            {applied ? "Listo. " : "Vista previa (aún no se aplica). "}
            {summary.publicaciones} publicaciones leídas · <strong>{summary.quedanActivos} productos activos</strong> · {summary.activar} se activan ·{" "}
            {summary.pausar} se pausan · {summary.cambiosStock} cambios de existencia · {summary.full} en Full (5 piezas) · {summary.aliexpressSinTocar} de AliExpress sin tocar
          </p>
          {summary.cambios.length > 0 && (
            <div className="max-h-96 overflow-auto rounded-lg border border-line">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-surface">
                  <tr><th className="p-2">Producto</th><th className="p-2">Estado</th><th className="p-2">Existencia</th></tr>
                </thead>
                <tbody>
                  {summary.cambios.map((c, i) => (
                    <tr key={i} className="border-t border-line">
                      <td className="p-2">{c.title}</td>
                      <td className="whitespace-nowrap p-2">{c.status}</td>
                      <td className="p-2">{c.stock || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
