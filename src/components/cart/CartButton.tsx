"use client";

import Link from "next/link";
import { ShoppingCart } from "lucide-react";
import { useCart } from "./CartProvider";

export function CartButton() {
  const { count, ready } = useCart();
  return (
    <Link
      href="/carrito"
      data-fly-target="cart"
      className="relative inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full px-2 text-sm text-ink hover:bg-surface sm:px-3"
      aria-label={`Carrito, ${count} artículos`}
    >
      <ShoppingCart className="size-5" strokeWidth={1.5} aria-hidden />
      <span className="hidden lg:inline">Carrito</span>
      {ready && count > 0 && (
        <span key={count} className="absolute -top-0.5 left-6 grid min-w-5 animate-bump place-items-center rounded-full bg-brand-500 px-1 text-[11px] font-medium text-white ring-2 ring-white">
          {count}
        </span>
      )}
    </Link>
  );
}
