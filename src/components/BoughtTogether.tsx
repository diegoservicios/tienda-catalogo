"use client";

import Link from "next/link";
import { useState } from "react";
import { Plus, ShoppingCart } from "lucide-react";
import { useCart } from "@/components/cart/CartProvider";
import { formatMXN } from "@/lib/format";
import { trackAddToCart } from "@/lib/track";
import type { Product } from "@/modules/catalog/types";
import { ProductImage } from "./ProductImage";

/** Variante por defecto de un producto (la que muestra la ficha) */
const def = (p: Product) => p.variants.find((v) => v.sku === p.sku) ?? p.variants[0];

/** "Se compran juntos": piezas que otros clientes llevaron en el mismo pedido, con botón para agregarlas todas */
export function BoughtTogether({ base, items }: { base: Product; items: Product[] }) {
  const { add } = useCart();
  const all = [base, ...items].filter((p) => def(p)?.stock > 0);
  const [picked, setPicked] = useState<Set<string>>(() => new Set(all.map((p) => p.sku)));
  const [added, setAdded] = useState(false);
  if (all.length < 2) return null;
  const chosen = all.filter((p) => picked.has(p.sku));
  const total = chosen.reduce((n, p) => n + def(p).price, 0);

  const toggle = (sku: string) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(sku)) next.delete(sku);
      else next.add(sku);
      return next;
    });

  const addAll = () => {
    for (const p of chosen) {
      const v = def(p);
      trackAddToCart({ sku: v.sku, title: p.title, price: v.price, quantity: 1 });
      add({ sku: v.sku, slug: p.slug, title: v.title && p.variants.length > 1 ? `${p.title} – ${v.title}` : p.title, price: v.price, maxQty: v.stock, origin: p.origin }, 1);
    }
    setAdded(true);
    setTimeout(() => setAdded(false), 2500);
  };

  return (
    <section className="mt-14 rounded-3xl border border-line p-5">
      <h2 className="font-display text-2xl font-bold uppercase">Se compran juntos</h2>
      <p className="mt-1 text-sm text-muted">Otros clientes llevaron estas piezas en el mismo pedido.</p>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        {all.map((p, i) => (
          <div key={p.sku} className="flex items-center gap-3">
            {i > 0 && <Plus className="size-5 text-muted" />}
            <label className={`flex w-44 cursor-pointer flex-col gap-2 rounded-2xl border p-3 text-sm transition ${picked.has(p.sku) ? "border-brand-500 bg-brand-50/50" : "border-line opacity-60"}`}>
              <ProductImage product={p} className="aspect-square w-full overflow-hidden rounded-xl" />
              <span className="flex items-start gap-2">
                <input type="checkbox" checked={picked.has(p.sku)} onChange={() => toggle(p.sku)} className="mt-1 accent-brand-500" />
                <span className="line-clamp-2">{i === 0 ? <strong>Esta pieza: </strong> : null}{p.title}</span>
              </span>
              <span className="font-bold tabular-nums">{formatMXN(def(p).price)}</span>
              {i > 0 && <Link href={`/producto/${p.slug}`} className="text-xs text-sky-brand hover:underline">Ver pieza</Link>}
            </label>
          </div>
        ))}
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-4">
        <p className="text-lg">Total: <strong className="tabular-nums">{formatMXN(total)}</strong> <span className="text-sm text-muted">({chosen.length} pieza{chosen.length === 1 ? "" : "s"})</span></p>
        <button
          onClick={addAll}
          disabled={!chosen.length}
          className="inline-flex items-center gap-2 rounded-xl bg-brand-500 px-5 py-3 font-semibold text-white hover:bg-brand-600 disabled:opacity-50"
        >
          <ShoppingCart className="size-4" /> {added ? "¡Agregadas al carrito!" : "Agregar las seleccionadas"}
        </button>
      </div>
    </section>
  );
}
