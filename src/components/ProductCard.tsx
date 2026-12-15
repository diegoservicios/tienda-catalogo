import Link from "next/link";
import { Stars } from "./reviews/Stars";
import type { Product } from "@/modules/catalog/types";
import { formatMXN } from "@/lib/format";
import { ProductImage } from "./ProductImage";
import { AddToCart } from "./cart/AddToCart";
import { AddToQuote } from "./quote/AddToQuote";
import { DeliveryBadge } from "./DeliveryBadge";

export function ProductCard({ product }: { product: Product }) {
  const soldOut = product.stock <= 0;
  return (
    <article data-reveal data-spotlight data-tilt className="glass group flex flex-col overflow-hidden rounded-2xl hover:shadow-2xl hover:shadow-navy-900/20">
      <Link href={`/producto/${product.slug}`} className="relative m-2 mb-0 block overflow-hidden rounded-xl bg-white">
        <ProductImage product={product} className="aspect-square transition-transform duration-700 ease-out group-hover:scale-110" />
        {product.compareAtPrice && product.compareAtPrice > product.price && (
          <span className="absolute left-2 top-2 animate-pop rounded-full bg-gradient-to-r from-alert to-coral-pop px-2.5 py-0.5 text-xs font-bold text-white shadow-lg shadow-alert/30">
            -{Math.round((1 - product.price / product.compareAtPrice) * 100)}%
          </span>
        )}
        {soldOut && (
          <span className="absolute right-2 top-2 rounded-full bg-ink/60 px-2.5 py-0.5 text-xs font-semibold text-white backdrop-blur-md">Agotado</span>
        )}
      </Link>
      <div className="relative z-[2] flex flex-1 flex-col gap-2 p-3">
        <p className="text-xs font-medium uppercase tracking-wide text-muted">
          {product.brand ?? "Refacción"} · <span className="normal-case">SKU {product.sku}</span>
        </p>
        <Link href={`/producto/${product.slug}`} className="line-clamp-2 min-h-10 text-sm font-semibold leading-5 text-navy-900 group-hover:text-navy-600">
          {product.title}
        </Link>
        {product.ratingCount > 0 && product.ratingAvg != null && (
          <Link href={`/producto/${product.slug}#resenas`} className="flex items-center gap-1 text-xs text-muted">
            <Stars value={product.ratingAvg} size="size-3.5" /> <span className="tabular-nums">({product.ratingCount})</span>
          </Link>
        )}
        <div className="mt-auto space-y-2">
          <div className="flex items-baseline gap-2">
            <span className="bg-gradient-to-r from-navy-900 to-navy-600 bg-clip-text text-xl font-bold tabular-nums text-transparent">
              {product.variants.length > 1 && <span className="text-xs font-normal text-muted">desde </span>}
              {formatMXN(Math.min(...product.variants.map((v) => v.price)))}
            </span>
            {product.compareAtPrice && (
              <span className="text-sm text-muted line-through">{formatMXN(product.compareAtPrice)}</span>
            )}
          </div>
          <DeliveryBadge product={product} />
          <AddToCart product={product} compact />
          <AddToQuote product={product} compact />
        </div>
      </div>
    </article>
  );
}
