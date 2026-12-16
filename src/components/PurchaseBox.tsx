"use client";

import { useRef, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import type { Product } from "@/modules/catalog/types";
import { formatMXN, ivaIncluido } from "@/lib/format";
import { AddToCart } from "./cart/AddToCart";
import { AddToQuote } from "./quote/AddToQuote";
import { DeliveryBadge } from "./DeliveryBadge";
import { StockAlertForm } from "./StockAlertForm";
import { OfferCountdown } from "./OfferCountdown";
import { msiOffer } from "@/modules/sales/rules";
import { StickyBuyBar } from "./StickyBuyBar";

/** Precio, selector de variante, existencia y botón de compra de la ficha */
export function PurchaseBox({ product, signedIn = false, msi = null }: { product: Product; signedIn?: boolean; msi?: { msiMonths: number | null; msiMinAmount: number } | null }) {
  const [sku, setSku] = useState(product.sku);
  const v = product.variants.find((x) => x.sku === sku) ?? product.variants[0];
  const inStock = v.stock > 0;
  const months = msi ? msiOffer(v.price, msi) : null;
  const buyRef = useRef<HTMLDivElement>(null);

  return (
    <>
      <div className="flex items-baseline gap-3">
        <span className="text-4xl font-bold tabular-nums">{formatMXN(v.price)}</span>
        {v.compareAtPrice && v.compareAtPrice > v.price && <span className="text-lg text-muted line-through">{formatMXN(v.compareAtPrice)}</span>}
      </div>
      {v.offerEndsAt && <OfferCountdown endsAt={v.offerEndsAt} />}
      {months && (
        <p className="mt-2 text-sm font-semibold text-brand-700">Hasta {months.months} meses sin intereses de {formatMXN(months.monthly)}</p>
      )}
      <p className="mt-1 text-xs text-muted">IVA incluido ({formatMXN(ivaIncluido(v.price))}). {product.origin === "ALIEXPRESS" ? (product.aeShippingSeparate === false ? "Envío internacional incluido." : "El envío internacional se suma en el pago.") : "Envío se calcula con tu código postal."}</p>

      {product.variants.length > 1 && (
        <fieldset className="mt-4">
          <legend className="mb-2 text-sm font-semibold">Elige una opción</legend>
          <div className="flex flex-wrap gap-2">
            {product.variants.map((x) => (
              <button
                key={x.sku}
                type="button"
                onClick={() => setSku(x.sku)}
                aria-pressed={x.sku === v.sku}
                className={`min-h-11 rounded-lg border px-3 py-2 text-sm font-medium transition ${
                  x.sku === v.sku ? "border-brand-500 bg-brand-50 text-brand-700" : "border-line hover:border-brand-500"
                } ${x.stock <= 0 ? "opacity-50" : ""}`}
              >
                {x.title ?? x.sku}
                <span className="block text-xs font-normal text-muted">{formatMXN(x.price)}{x.stock <= 0 ? " · agotado" : ""}</span>
              </button>
            ))}
          </div>
        </fieldset>
      )}

      <p className="mt-3 text-xs text-muted">SKU seleccionado: <span className="font-mono font-semibold text-ink">{v.sku}</span></p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <DeliveryBadge product={product} size="lg" />
        {(product.origin !== "ALIEXPRESS" || !inStock) && (
          <span className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium ${inStock ? "bg-brand-50 text-brand-700" : "bg-alert-50 text-alert"}`}>
            {inStock ? <><CheckCircle2 className="size-3.5" /> En existencia</> : "Agotado por ahora"}
          </span>
        )}
      </div>

      <div ref={buyRef} className="mt-5 space-y-2">
        <AddToCart key={v.sku} product={product} variant={v} />
        <AddToQuote key={`q-${v.sku}`} product={product} variant={v} />
        {!inStock && <StockAlertForm key={`a-${v.sku}`} sku={v.sku} signedIn={signedIn} />}
      </div>
      <StickyBuyBar product={product} variant={v} watch={buyRef} />
    </>
  );
}
