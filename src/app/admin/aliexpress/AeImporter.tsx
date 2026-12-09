"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Loader2, Search } from "lucide-react";
import { formatMXN } from "@/lib/format";
import { importAeAction, previewAeAction } from "@/modules/aliexpress/actions";
import type { Preview } from "@/modules/aliexpress/importer";

export function AeImporter({ categories, marginSet }: { categories: { slug: string; name: string }[]; marginSet: boolean }) {
  const [input, setInput] = useState("");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [category, setCategory] = useState("");
  const [logistics, setLogistics] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ productId: string; created: boolean } | null>(null);
  const [pending, start] = useTransition();

  const search = () =>
    start(async () => {
      setError(null);
      setDone(null);
      setPreview(null);
      const r = await previewAeAction(input);
      if (r.error || !r.preview) return setError(r.error ?? "Sin datos");
      setPreview(r.preview);
      setSelected(new Set(r.preview.skus.filter((s) => s.stock > 0).map((s) => s.skuId)));
      setCategory(r.preview.suggestedCategory ?? "");
      setLogistics(r.preview.shipping?.code ?? "");
    });

  const doImport = () =>
    start(async () => {
      if (!preview) return;
      setError(null);
      const r = await importAeAction({ productId: preview.productId, skuIds: [...selected], categorySlug: category || undefined, logistics: logistics || undefined });
      if (r.error || !r.productId) return setError(r.error ?? "No se importó");
      setDone({ productId: r.productId, created: !!r.created });
    });

  const toggle = (id: string) => setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const ship = preview?.shippingOptions.find((o) => o.code === logistics) ?? preview?.shipping;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && search()}
          placeholder="https://es.aliexpress.com/item/1005….html  o  1005…"
          className="min-w-72 flex-1 rounded-lg border border-line px-3 py-2"
        />
        <button onClick={search} disabled={pending || !input.trim()} className="inline-flex items-center gap-2 rounded-lg bg-brand-500 px-4 py-2 font-semibold text-white hover:bg-brand-600 disabled:opacity-50">
          {pending && !preview ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />} Consultar
        </button>
      </div>
      {error && <p role="alert" className="rounded-lg bg-alert-50 px-3 py-2 text-sm text-alert">{error}</p>}

      {preview && (
        <div className="rounded-xl border border-line p-4">
          <div className="flex gap-4">
            {preview.images[0] && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview.images[0]} alt="" className="size-24 shrink-0 rounded-lg object-cover" referrerPolicy="no-referrer" />
            )}
            <div className="min-w-0">
              <p className="font-semibold">{preview.title}</p>
              <p className="text-xs text-muted">
                #{preview.productId} {preview.storeName && `· Tienda: ${preview.storeName}`} · {preview.images.length} fotos · {preview.status === "onSelling" ? "a la venta" : preview.status}
              </p>
              {preview.alreadyImported && (
                <p className="mt-1 text-sm text-alert">
                  Ya importado como <Link href={`/admin/productos/${preview.alreadyImported.productId}`} className="underline">{preview.alreadyImported.title}</Link>.
                </p>
              )}
            </div>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-medium">Envío de AliExpress a México
              <select value={logistics} onChange={(e) => setLogistics(e.target.value)} className="mt-1 w-full rounded-lg border border-line px-3 py-2">
                {preview.shippingOptions.map((o) => (
                  <option key={o.code} value={o.code}>
                    {o.company} · {o.fee ? formatMXN(o.fee) : "gratis"} · {o.minDays ?? "?"}–{o.maxDays ?? "?"} días{o.tracking ? "" : " · sin rastreo"}
                  </option>
                ))}
                {!preview.shippingOptions.length && <option value="">Sin envío a México</option>}
              </select>
            </label>
            <label className="text-sm font-medium">Categoría en tu tienda
              <select value={category} onChange={(e) => setCategory(e.target.value)} className="mt-1 w-full rounded-lg border border-line px-3 py-2">
                <option value="">Insumos y herramientas</option>
                {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
              </select>
            </label>
          </div>

          <table className="mt-4 w-full text-sm">
            <thead className="text-left text-xs uppercase text-muted">
              <tr><th className="py-1" /><th>Variante</th><th className="text-right">Existencia</th><th className="text-right">Tu costo*</th><th className="text-right">Precio sugerido</th></tr>
            </thead>
            <tbody className="divide-y divide-line">
              {preview.skus.map((s) => (
                <tr key={s.skuId} className={s.stock ? "" : "opacity-50"}>
                  <td className="py-2"><input type="checkbox" className="accent-brand-500" checked={selected.has(s.skuId)} onChange={() => toggle(s.skuId)} /></td>
                  <td>{s.title}</td>
                  <td className="text-right tabular-nums">{s.stock}</td>
                  <td className="text-right tabular-nums">{formatMXN(s.cost)}</td>
                  <td className="text-right font-semibold tabular-nums">{s.suggested != null ? formatMXN(s.suggested) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-muted">
            * Producto + envío {ship ? `(${ship.company})` : ""}, en pesos según AliExpress hoy. El precio final se recalcula al importar con el envío elegido;
            puedes cambiarlo después en el producto.
          </p>

          {done ? (
            <p className="mt-4 rounded-lg bg-brand-50 px-3 py-2 text-sm text-brand-700">
              {done.created ? "Importado como borrador." : "Ya estaba importado."} <Link href={`/admin/productos/${done.productId}`} className="font-semibold underline">Revisar y activar →</Link>
            </p>
          ) : (
            <button
              onClick={doImport}
              disabled={pending || !selected.size || !marginSet || !preview.shippingOptions.length || !!preview.alreadyImported}
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-brand-500 px-5 py-2.5 font-semibold text-white hover:bg-brand-600 disabled:opacity-50"
            >
              {pending && <Loader2 className="size-4 animate-spin" />} Importar {selected.size} variante(s) como borrador
            </button>
          )}
          {!marginSet && <p className="mt-2 text-sm text-alert">Captura primero tu margen (arriba).</p>}
        </div>
      )}
    </div>
  );
}
