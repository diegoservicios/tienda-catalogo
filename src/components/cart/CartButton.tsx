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
      className="relative inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full px-2 font-medium text-ink hover:bg-surface sm:px-3"
      aria-label={`Carrito, ${count} artículos`}
    >
      <ShoppingCart className="size-6" aria-hidden />
      <span className="hidden lg:inline">Carrito</span>
      {ready && count > 0 && (
        <span key={count} className="absolute -top-0.5 left-6 grid min-w-5 animate-bump place-items-center rounded-full bg-gradient-to-br from-brand-400 to-brand-600 px-1 text-xs font-bold text-white shadow-md shadow-brand-700/40 ring-2 ring-white">
          {count}
        </span>
      )}
    </Link>
  );
}
