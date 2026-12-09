import Link from "next/link";
import type { Product } from "@/modules/catalog/types";
import { formatMXN } from "@/lib/format";
import { ProductImage } from "./ProductImage";
import { AddToCart } from "./cart/AddToCart";
import { AddToQuote } from "./quote/AddToQuote";
import { DeliveryBadge } from "./DeliveryBadge";

export function ProductCard({ product }: { product: Product }) {
  const soldOut = product.stock <= 0;
  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-line bg-white transition hover:-translate-y-0.5 hover:shadow-lg">
      <Link href={`/producto/${product.slug}`} className="relative block">
        <ProductImage product={product} className="aspect-square" />
        {product.compareAtPrice && product.compareAtPrice > product.price && (
          <span className="absolute left-2 top-2 rounded-md bg-alert px-2 py-0.5 text-xs font-bold text-white">
            -{Math.round((1 - product.price / product.compareAtPrice) * 100)}%
          </span>
        )}
        {soldOut && (
          <span className="absolute right-2 top-2 rounded-md bg-ink/80 px-2 py-0.5 text-xs font-semibold text-white">Agotado</span>
        )}
      </Link>
      <div className="flex flex-1 flex-col gap-2 p-3">
        <p className="text-xs font-medium uppercase tracking-wide text-muted">
          {product.brand ?? "Refacción"} · <span className="normal-case">SKU {product.sku}</span>
        </p>
        <Link href={`/producto/${product.slug}`} className="line-clamp-2 min-h-10 text-sm font-semibold leading-5 group-hover:text-brand-700">
          {product.title}
        </Link>
        <div className="mt-auto space-y-2">
          <div className="flex items-baseline gap-2">
            <span className="text-xl font-bold tabular-nums">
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
