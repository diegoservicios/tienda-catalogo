"use client";

import { useState } from "react";
import Link from "next/link";
import { Minus, Plus, ShoppingCart } from "lucide-react";
import { useCart } from "./CartProvider";
import { flyToCart } from "@/components/motion/flyToCart";
import { LogoHand } from "@/components/motion/quetzal";
import { trackAddToCart } from "@/lib/track";
import type { Product, ProductVariant } from "@/modules/catalog/types";

export function AddToCart({ product, variant, compact = false }: { product: Product; variant?: ProductVariant; compact?: boolean }) {
  const { add } = useCart();
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const v = variant ?? product.variants.find((x) => x.sku === product.sku) ?? product.variants[0];
  const soldOut = !v || v.stock <= 0;

  const onAdd = (e: React.MouseEvent<HTMLButtonElement>) => {
    flyToCart(e.currentTarget, "cart");
    trackAddToCart({ sku: v.sku, title: product.title, price: v.price, quantity: qty });
    add(
      {
        sku: v.sku,
        slug: product.slug,
        title: v.title && product.variants.length > 1 ? `${product.title} – ${v.title}` : product.title,
        price: v.price,
        maxQty: v.stock,
        origin: product.origin,
      },
      qty,
    );
    setAdded(true);
    setTimeout(() => setAdded(false), 2500);
  };

  if (compact && product.variants.length > 1) {
    return (
      <Link href={`/producto/${product.slug}`} className="inline-flex w-full items-center justify-center rounded-xl border border-brand-500/60 bg-white/60 px-3 py-2.5 text-sm font-semibold text-brand-700 hover:bg-white">
        Ver opciones
      </Link>
    );
  }

  if (soldOut) {
    return (
      <button disabled className="w-full cursor-not-allowed rounded-lg bg-line px-4 py-3 font-semibold text-muted">
        Agotado
      </button>
    );
  }

  if (compact) {
    return (
      <button
        onClick={onAdd}
        className={`inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-br px-3 py-2.5 text-sm font-semibold text-white shadow-md shadow-brand-700/25 transition hover:-translate-y-0.5 hover:shadow-lg ${added ? "from-brand-600 to-brand-700" : "from-brand-400 to-brand-600"}`}
      >
        {added ? <LogoHand className="h-4 w-6 animate-pop" /> : <ShoppingCart className="size-4" />}
        {added ? "Agregado" : "Agregar"}
      </button>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <span className="text-sm text-muted">Cantidad</span>
        <div className="inline-flex items-center rounded-lg border border-line">
          <button className="grid size-11 place-items-center hover:bg-surface" onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Menos">
            <Minus className="size-4" />
          </button>
          <span className="w-10 text-center font-semibold tabular-nums" aria-live="polite">{Math.min(qty, v.stock)}</span>
          <button className="grid size-11 place-items-center hover:bg-surface" onClick={() => setQty((q) => Math.min(v.stock, q + 1))} aria-label="Más">
            <Plus className="size-4" />
          </button>
        </div>
        <span className="text-sm text-muted">{product.origin === "ALIEXPRESS" ? "Se pide al proveedor" : v.stock === 1 ? "Última pieza" : `${v.stock} disponibles`}</span>
      </div>
      <button
        onClick={onAdd}
        className={`btn-shine inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-br px-5 py-3.5 text-lg font-semibold text-white shadow-lg shadow-brand-700/30 transition hover:-translate-y-0.5 hover:shadow-xl ${added ? "from-brand-600 to-brand-700" : "from-brand-400 to-brand-600"}`}
      >
        {added ? <LogoHand className="h-5 w-8 animate-pop" /> : <ShoppingCart className="size-5" />}
        {added ? "Agregado al carrito" : "Agregar al carrito"}
      </button>
      {added && (
        <Link href="/carrito" className="block text-center text-sm font-semibold text-sky-brand hover:underline">
          Ver carrito y pagar →
        </Link>
      )}
    </div>
  );
}
