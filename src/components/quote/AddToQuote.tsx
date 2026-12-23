"use client";

import { useState } from "react";
import { Check, FileText } from "lucide-react";
import type { Product, ProductVariant } from "@/modules/catalog/types";
import { QUOTE_MAX_LINES, useQuote } from "./QuoteProvider";
import { flyToCart } from "@/components/motion/flyToCart";

/** Agrega la pieza a la lista de cotización (también si está agotada) */
export function AddToQuote({ product, variant, compact = false }: { product: Product; variant?: ProductVariant; compact?: boolean }) {
  const { add, lines } = useQuote();
  const [state, setState] = useState<"idle" | "added" | "full">("idle");
  const v = variant ?? product.variants.find((x) => x.sku === product.sku) ?? product.variants[0];

  // En tarjetas con varias opciones, el cliente elige la variante en la ficha
  if (!v || (compact && product.variants.length > 1)) return null;

  const onAdd = (e: React.MouseEvent<HTMLButtonElement>) => {
    const btn = e.currentTarget;
    if (!lines.some((l) => l.sku === v.sku) && lines.length >= QUOTE_MAX_LINES) {
      setState("full");
    } else {
      add({
        sku: v.sku,
        slug: product.slug,
        title: v.title && product.variants.length > 1 ? `${product.title} – ${v.title}` : product.title,
        price: v.price,
      });
      flyToCart(btn, "quote");
      setState("added");
    }
    setTimeout(() => setState("idle"), 2500);
  };

  const label = state === "added" ? "Agregado a cotización" : state === "full" ? `Máximo ${QUOTE_MAX_LINES} piezas` : "Agregar a cotización";
  return (
    <button
      type="button"
      onClick={onAdd}
      className={`inline-flex w-full items-center justify-center gap-2 rounded-lg border border-navy-200/80 bg-white font-medium text-navy-700 transition hover:border-sky-brand hover:text-sky-brand hover:bg-white ${
        compact ? "px-3 py-2 text-sm" : "px-5 py-3"
      }`}
    >
      {state === "added" ? <Check className="size-4" aria-hidden /> : <FileText className="size-4" aria-hidden />}
      {compact && state === "idle" ? "Cotizar" : label}
    </button>
  );
}
