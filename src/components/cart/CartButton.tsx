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
      className="relative inline-flex items-center gap-2 rounded-full px-3 py-2 font-medium text-ink hover:bg-white/80 hover:shadow-sm"
      aria-label={`Carrito, ${count} artículos`}
    >
      <ShoppingCart className="size-6" aria-hidden />
      <span className="hidden lg:inline">Carrito</span>
      {ready && count > 0 && (
        <span key={count} className="absolute -top-0.5 left-6 grid min-w-5 animate-bump place-items-center rounded-full bg-gradient-to-br from-coral-pop to-alert px-1 text-xs font-bold text-white shadow-md shadow-alert/40 ring-2 ring-white">
          {count}
        </span>
      )}
    </Link>
  );
}
