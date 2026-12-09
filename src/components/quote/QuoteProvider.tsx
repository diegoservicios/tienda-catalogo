"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

/** Una línea por SKU. Admite piezas agotadas: la existencia se confirma por WhatsApp. */
export interface QuoteLine {
  sku: string;
  slug: string;
  title: string;
  price: number;
  qty: number;
}

interface QuoteCtx {
  lines: QuoteLine[];
  count: number;
  total: number;
  ready: boolean;
  add: (line: Omit<QuoteLine, "qty">, qty?: number) => void;
  setQty: (sku: string, qty: number) => void;
  remove: (sku: string) => void;
  clear: () => void;
}

const Ctx = createContext<QuoteCtx | null>(null);
const KEY = "se-quote-v1";
const MAX_LINES = 30;
const MAX_QTY = 99;
const clampQty = (n: number) => Math.max(1, Math.min(MAX_QTY, Math.floor(n) || 1));

export function QuoteProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<QuoteLine[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setLines(JSON.parse(raw));
    } catch {}
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) localStorage.setItem(KEY, JSON.stringify(lines));
  }, [lines, ready]);

  const add = useCallback<QuoteCtx["add"]>((line, qty = 1) => {
    setLines((prev) => {
      const found = prev.find((l) => l.sku === line.sku);
      if (found) return prev.map((l) => (l.sku === line.sku ? { ...l, qty: clampQty(l.qty + qty) } : l));
      if (prev.length >= MAX_LINES) return prev;
      return [...prev, { ...line, qty: clampQty(qty) }];
    });
  }, []);

  const setQty = useCallback((sku: string, qty: number) => {
    setLines((prev) => prev.map((l) => (l.sku === sku ? { ...l, qty: clampQty(qty) } : l)));
  }, []);

  const remove = useCallback((sku: string) => setLines((prev) => prev.filter((l) => l.sku !== sku)), []);
  const clear = useCallback(() => setLines([]), []);

  const value = useMemo(
    () => ({
      lines,
      ready,
      count: lines.length,
      total: lines.reduce((n, l) => n + l.qty * l.price, 0),
      add,
      setQty,
      remove,
      clear,
    }),
    [lines, ready, add, setQty, remove, clear],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useQuote() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useQuote debe usarse dentro de <QuoteProvider>");
  return ctx;
}

export const QUOTE_MAX_LINES = MAX_LINES;
