"use client";

import { useEffect, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import { ShoppingCart } from "lucide-react";
import { useCart } from "./cart/CartProvider";
import { flyToCart } from "@/components/motion/flyToCart";
import { trackAddToCart } from "@/lib/track";
import { formatMXN } from "@/lib/format";
import type { Product, ProductVariant } from "@/modules/catalog/types";

/**
 * Barra fija abajo, sólo en celular: aparece cuando el botón principal de compra
 * ya no se ve en pantalla, para poder agregar al carrito sin regresar.
 */
export function StickyBuyBar({ product, variant: v, watch }: { product: Product; variant: ProductVariant; watch: RefObject<HTMLElement | null> }) {
  const { add } = useCart();
  const [show, setShow] = useState(false);
  const [added, setAdded] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    const el = watch.current;
    if (!el || !("IntersectionObserver" in window)) return;
    // Sólo cuando el botón quedó ARRIBA (ya lo pasaste), no antes de llegar a él
    const io = new IntersectionObserver(([e]) => setShow(!e.isIntersecting && e.boundingClientRect.top < 0), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, [watch]);

  // Sube el botón de ayuda para que no tape la barra
  useEffect(() => {
    document.documentElement.classList.toggle("has-buybar", show);
    return () => document.documentElement.classList.remove("has-buybar");
  }, [show]);

  if (v.stock <= 0 || !mounted) return null;

  const onAdd = (e: React.MouseEvent<HTMLButtonElement>) => {
    flyToCart(e.currentTarget, "cart");
    trackAddToCart({ sku: v.sku, title: product.title, price: v.price, quantity: 1 });
    add(
      {
        sku: v.sku,
        slug: product.slug,
        title: v.title && product.variants.length > 1 ? `${product.title} – ${v.title}` : product.title,
        price: v.price,
        maxQty: v.stock,
        origin: product.origin,
      },
      1,
    );
    setAdded(true);
    setTimeout(() => setAdded(false), 2000);
  };

  // Se monta directo en <body>: dentro de la ficha, las animaciones de entrada lo despegarían del borde de la pantalla
  return createPortal(
    <div
      aria-hidden={!show}
      className={`fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 shadow-[0_-10px_30px_-15px_rgb(14_34_65/0.35)] backdrop-blur transition-transform duration-300 md:hidden ${show ? "translate-y-0" : "pointer-events-none translate-y-full"}`}
    >
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs text-muted">{product.title}</p>
          <p className="text-lg font-bold tabular-nums text-navy-900">{formatMXN(v.price)}</p>
        </div>
        <button
          type="button"
          tabIndex={show ? 0 : -1}
          onClick={onAdd}
          className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-gradient-to-br from-brand-400 to-brand-600 px-4 font-semibold text-white shadow-lg shadow-brand-700/30"
        >
          <ShoppingCart className="size-5" /> {added ? "¡Agregado!" : "Agregar"}
        </button>
      </div>
    </div>,
    document.body,
  );
}
