"use client";

import Link from "next/link";
import { FileText } from "lucide-react";
import { useQuote } from "./QuoteProvider";

export function QuoteButton() {
  const { count, ready } = useQuote();
  return (
    <Link
      href="/cotizacion"
      className="relative inline-flex items-center gap-2 rounded-lg px-3 py-2 font-medium text-ink hover:bg-brand-50"
      aria-label={`Cotización, ${count} piezas`}
    >
      <FileText className="size-6" aria-hidden />
      <span className="hidden lg:inline">Cotización</span>
      {ready && count > 0 && (
        <span className="absolute -top-0.5 left-6 grid min-w-5 place-items-center rounded-full bg-sky-brand px-1 text-xs font-bold text-white">
          {count}
        </span>
      )}
    </Link>
  );
}
