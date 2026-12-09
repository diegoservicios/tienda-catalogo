"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { finishImportAction, importBatchAction } from "@/modules/mercadolibre/actions";

export interface Row {
  itemId: string;
  title: string;
  sku: string | null;
  price: number;
  available: number;
  status: string;
  permalink: string | null;
  thumbnail: string | null;
  pictures: number;
  variations: number;
  productId: string | null;
  error: string | null;
  inStore: boolean;
  isFull: boolean;
}

type Tab = "pendientes" | "importadas" | "errores" | "todas";
const STATUS_ES: Record<string, string> = { active: "Activa", paused: "Pausada", closed: "Finalizada", under_review: "En revisión", inactive: "Inactiva" };
const BATCH = 5;

export function ImportPanel({ rows, connected }: { rows: Row[]; connected: boolean }) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("pendientes");
  const [q, setQ] = useState("");
  const [onlyActive, setOnlyActive] = useState(true);
  const [useStock, setUseStock] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [progress, setProgress] = useState<{ done: number; total: number; log: { itemId: string; status: string; message: string; productId?: string }[] } | null>(null);
  const running = !!progress && progress.done < progress.total;

  const counts = {
    pendientes: rows.filter((r) => !r.productId).length,
    importadas: rows.filter((r) => r.productId).length,
    errores: rows.filter((r) => r.error && !r.productId).length,
    todas: rows.length,
  };
  const visible = useMemo(() => {
    const t = q.trim().toLowerCase();
    return rows.filter((r) => {
      if (tab === "pendientes" && r.productId) return false;
      if (tab === "importadas" && !r.productId) return false;
      if (tab === "errores" && !(r.error && !r.productId)) return false;
      if (onlyActive && tab === "pendientes" && r.status !== "active") return false;
      return !t || r.title.toLowerCase().includes(t) || r.sku?.toLowerCase().includes(t) || r.itemId.toLowerCase().includes(t);
    });
  }, [rows, tab, q, onlyActive]);
  const selectable = visible.filter((r) => !r.productId);
  const allChecked = selectable.length > 0 && selectable.every((r) => selected.has(r.itemId));

  const toggle = (id: string) => setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const toggleAll = () => setSelected(allChecked ? new Set() : new Set(selectable.map((r) => r.itemId)));

  async function run() {
    const ids = [...selected];
    if (!ids.length) return;
    setProgress({ done: 0, total: ids.length, log: [] });
    for (let i = 0; i < ids.length; i += BATCH) {
      const chunk = ids.slice(i, i + BATCH);
      try {
        const r = await importBatchAction({ ids: chunk, useStock });
        const log = r.error ? chunk.map((itemId) => ({ itemId, status: "error", message: r.error! })) : r.results;
        setProgress((p) => p && { ...p, done: p.done + chunk.length, log: [...p.log, ...log] });
      } catch {
        setProgress((p) => p && { ...p, done: p.done + chunk.length, log: [...p.log, ...chunk.map((itemId) => ({ itemId, status: "error", message: "Sin respuesta del servidor" }))] });
      }
    }
    setSelected(new Set());
    await finishImportAction();
    router.refresh();
  }

  const tabBtn = (k: Tab, label: string) => (
    <button onClick={() => setTab(k)} className={`rounded-lg px-3 py-1.5 text-sm font-medium ${tab === k ? "bg-ink text-white" : "bg-surface hover:bg-line"}`}>
      {label} <span className="opacity-70">({counts[k]})</span>
    </button>
  );
  const summary = progress && {
    creados: progress.log.filter((l) => l.status === "creado").length,
    completados: progress.log.filter((l) => l.status === "completado").length,
    omitidos: progress.log.filter((l) => l.status === "omitido").length,
    errores: progress.log.filter((l) => l.status === "error").length,
  };

  return (
    <section className="rounded-2xl border border-line bg-white p-5">
      <div className="flex flex-wrap items-center gap-2">
        {tabBtn("pendientes", "Por importar")}
        {tabBtn("importadas", "Importadas")}
        {counts.errores > 0 && tabBtn("errores", "Con error")}
        {tabBtn("todas", "Todas")}
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar título, SKU o MLM…" className="ml-auto min-w-56 rounded-lg border border-line px-3 py-1.5 text-sm" />
      </div>

      {tab === "pendientes" && (
        <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 rounded-lg bg-surface p-3 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" checked={onlyActive} onChange={(e) => setOnlyActive(e.target.checked)} className="accent-brand-500" /> Solo publicaciones activas</label>
          <label className="flex items-center gap-2" title="Si no, entran con existencia 0 y la capturas tú (conteo o CSV)">
            <input type="checkbox" checked={useStock} onChange={(e) => setUseStock(e.target.checked)} className="accent-brand-500" />
            Usar la existencia de ML como conteo inicial <span className="text-xs text-muted">(excepto Full)</span>
          </label>
          <button
            onClick={run}
            disabled={!connected || running || selected.size === 0}
            className="ml-auto inline-flex items-center gap-2 rounded-lg bg-brand-500 px-4 py-2 font-semibold text-white hover:bg-brand-600 disabled:opacity-50"
          >
            {running && <Loader2 className="size-4 animate-spin" />}
            Importar {selected.size ? `${selected.size} seleccionadas` : ""}
          </button>
        </div>
      )}

      {progress && (
        <div className="mt-4 rounded-lg border border-line p-3 text-sm" role="status">
          <div className="mb-2 h-2 overflow-hidden rounded bg-line">
            <div className="h-full bg-brand-500 transition-all" style={{ width: `${(progress.done / progress.total) * 100}%` }} />
          </div>
          <p className="font-medium">
            {running ? `Importando… ${progress.done} de ${progress.total}` : `Listo: ${summary!.creados} creados como borrador, ${summary!.completados} completados, ${summary!.omitidos} ya estaban, ${summary!.errores} con error.`}
          </p>
          {!running && summary!.creados > 0 && <Link href="/admin/productos?estado=DRAFT" className="text-sky-brand underline">Revisar borradores →</Link>}
          {progress.log.some((l) => l.status === "error") && (
            <ul className="mt-2 max-h-40 overflow-auto text-xs text-alert">
              {progress.log.filter((l) => l.status === "error").map((l) => <li key={l.itemId}>{l.itemId}: {l.message}</li>)}
            </ul>
          )}
        </div>
      )}

      <div className="mt-4 max-h-[36rem] overflow-auto">
        <table className="w-full text-sm">
          <thead className="sticky top-0 z-10 bg-white text-left text-xs uppercase text-muted">
            <tr>
              <th className="w-8 py-2">{tab !== "importadas" && <input type="checkbox" aria-label="Seleccionar todas" checked={allChecked} onChange={toggleAll} className="accent-brand-500" />}</th>
              <th></th><th>Publicación</th><th>SKU</th><th className="text-right">Precio</th><th className="text-right">Exist. ML</th><th className="pl-3">Estado</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {visible.map((r) => (
              <tr key={r.itemId} className="align-middle">
                <td className="py-2">{!r.productId && <input type="checkbox" aria-label={`Seleccionar ${r.title}`} checked={selected.has(r.itemId)} onChange={() => toggle(r.itemId)} className="accent-brand-500" />}</td>
                <td className="pr-2">{/* eslint-disable-next-line @next/next/no-img-element */}{r.thumbnail ? <img src={r.thumbnail.replace(/^http:/, "https:")} alt="" className="size-10 rounded object-contain" loading="lazy" /> : null}</td>
                <td className="max-w-md">
                  <p className="line-clamp-1 font-medium">{r.title}</p>
                  <p className="text-xs text-muted">
                    {r.permalink ? <a href={r.permalink} target="_blank" rel="noreferrer" className="hover:underline">{r.itemId}</a> : r.itemId}
                    {` · ${r.pictures} fotos`}{r.variations ? ` · ${r.variations} variaciones` : ""}{r.isFull ? " · Full" : ""}
                  </p>
                  {r.error && !r.productId && <p className="text-xs text-alert">{r.error}</p>}
                </td>
                <td className="font-mono text-xs">{r.sku ?? <span className="text-muted">sin SKU</span>}</td>
                <td className="text-right tabular-nums">${r.price.toLocaleString("es-MX")}</td>
                <td className="text-right tabular-nums">{r.available}</td>
                <td className="pl-3 text-xs">
                  {r.productId ? (
                    <Link href={`/admin/productos/${r.productId}`} className="font-semibold text-brand-700 hover:underline">Importada →</Link>
                  ) : r.inStore ? (
                    <span className="text-sky-brand" title="El SKU ya existe en la tienda: solo se agregan fotos/descripción que falten">Completará existente</span>
                  ) : (
                    <span>{STATUS_ES[r.status] ?? r.status}</span>
                  )}
                </td>
              </tr>
            ))}
            {!visible.length && <tr><td colSpan={7} className="py-6 text-center text-muted">No hay publicaciones en esta vista.</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
  );
}
