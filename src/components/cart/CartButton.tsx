"use client";

import Link from "next/link";
import { ShoppingCart } from "lucide-react";
import { useCart } from "./CartProvider";

export function CartButton() {
  const { count, ready } = useCart();
  return (
    <Link
      href="/carrito"
      className="relative inline-flex items-center gap-2 rounded-lg px-3 py-2 font-medium text-ink hover:bg-brand-50"
      aria-label={`Carrito, ${count} artículos`}
    >
      <ShoppingCart className="size-6" aria-hidden />
      <span className="hidden lg:inline">Carrito</span>
      {ready && count > 0 && (
        <span className="absolute -top-0.5 left-6 grid min-w-5 place-items-center rounded-full bg-alert px-1 text-xs font-bold text-white">
          {count}
        </span>
      )}
    </Link>
  );
}
