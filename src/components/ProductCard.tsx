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
    <article data-reveal className="group flex flex-col overflow-hidden rounded-xl bg-white ring-1 ring-line transition-[box-shadow] duration-300 hover:shadow-[0_18px_40px_-24px_rgb(17_26_43/0.35)]">
      <Link href={`/producto/${product.slug}`} className="relative block overflow-hidden bg-white">
        <ProductImage product={product} className="aspect-square transition-transform duration-700 ease-out group-hover:scale-[1.03]" />
        {product.compareAtPrice && product.compareAtPrice > product.price && (
          <span className="absolute left-2 top-2 animate-pop rounded-full bg-alert px-2.5 py-0.5 text-xs font-semibold text-white">
            -{Math.round((1 - product.price / product.compareAtPrice) * 100)}%
          </span>
        )}
        {soldOut && (
          <span className="absolute right-2 top-2 rounded-full bg-ink/60 px-2.5 py-0.5 text-xs font-semibold text-white backdrop-blur-md">Agotado</span>
        )}
      </Link>
      <div className="relative z-[2] flex flex-1 flex-col gap-1.5 border-t border-line p-3 sm:gap-2 sm:p-4">
        <p className="truncate text-xs text-muted">
          {product.brand ?? "Refacción"} · SKU {product.sku}
        </p>
        <Link href={`/producto/${product.slug}`} className="line-clamp-2 min-h-10 text-sm font-medium leading-5 text-ink hover:underline hover:underline-offset-4">
          {product.title}
        </Link>
        {product.ratingCount > 0 && product.ratingAvg != null && (
          <Link href={`/producto/${product.slug}#resenas`} className="flex items-center gap-1 text-xs text-muted">
            <Stars value={product.ratingAvg} size="size-3.5" /> <span className="tabular-nums">({product.ratingCount})</span>
          </Link>
        )}
        <div className="mt-auto space-y-2">
          <div className="flex items-baseline gap-2">
            <span className="font-display text-lg font-medium tabular-nums text-ink sm:text-xl">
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
