"use client";

import Link from "next/link";
import { FileText } from "lucide-react";
import { useQuote } from "./QuoteProvider";

export function QuoteButton() {
  const { count, ready } = useQuote();
  return (
    <Link
      href="/cotizacion"
      data-fly-target="quote"
      className="relative inline-flex items-center gap-2 rounded-full px-3 py-2 font-medium text-ink hover:bg-white/80 hover:shadow-sm"
      aria-label={`Cotización, ${count} piezas`}
    >
      <FileText className="size-6" aria-hidden />
      <span className="hidden lg:inline">Cotización</span>
      {ready && count > 0 && (
        <span key={count} className="absolute -top-0.5 left-6 grid min-w-5 animate-bump place-items-center rounded-full bg-gradient-to-br from-cyan-pop to-sky-brand px-1 text-xs font-bold text-white shadow-md ring-2 ring-white">
          {count}
        </span>
      )}
    </Link>
  );
}
