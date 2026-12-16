"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ProductOrigin } from "@/modules/catalog/types";
import { syncCartAction } from "@/modules/sales/actions";

/** Una línea por SKU (cada variante es una línea distinta) */
interface CartLine {
  sku: string;
  slug: string;
  title: string;
  price: number;
  qty: number;
  maxQty: number;
  origin: ProductOrigin;
}

interface CartCtx {
  lines: CartLine[];
  count: number;
  subtotal: number;
  ready: boolean;
  add: (line: Omit<CartLine, "qty">, qty?: number) => void;
  setQty: (sku: string, qty: number) => void;
  remove: (sku: string) => void;
  clear: () => void;
  /** Borra el carrito guardado en el navegador sin cambiar lo que se ve (al irse a pagar a Mercado Pago) */
  forgetSaved: () => void;
}

const Ctx = createContext<CartCtx | null>(null);
const KEY = "se-cart-v2";

/**
 * Carrito del navegador. En la Etapa 6 se sincroniza con la tabla Cart del servidor
 * y precios/existencias se vuelven a validar en el servidor antes de cobrar.
 */
export function CartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setLines(JSON.parse(raw));
      localStorage.removeItem("se-cart-v1");
    } catch {}
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) localStorage.setItem(KEY, JSON.stringify(lines));
  }, [lines, ready]);

  // Con sesión iniciada, el carrito también se guarda en el servidor (recordatorio de carrito abandonado).
  // Sin sesión el servidor no guarda nada. Se espera un momento para no mandar cada clic.
  const loaded = useRef(false);
  useEffect(() => {
    if (!ready) return;
    if (!loaded.current) {
      loaded.current = true; // al abrir la página no se manda nada: sólo cuando el carrito cambia
      return;
    }
    const t = setTimeout(() => {
      syncCartAction(lines.map((l) => ({ sku: l.sku, qty: l.qty }))).catch(() => {});
    }, 1500);
    return () => clearTimeout(t);
  }, [lines, ready]);

  const add = useCallback<CartCtx["add"]>((line, qty = 1) => {
    setLines((prev) => {
      const found = prev.find((l) => l.sku === line.sku);
      if (found) {
        return prev.map((l) => (l.sku === line.sku ? { ...l, qty: Math.min(l.qty + qty, l.maxQty) } : l));
      }
      return [...prev, { ...line, qty: Math.min(qty, line.maxQty) }];
    });
  }, []);

  const setQty = useCallback((sku: string, qty: number) => {
    setLines((prev) => prev.map((l) => (l.sku === sku ? { ...l, qty: Math.max(1, Math.min(qty, l.maxQty)) } : l)));
  }, []);

  const remove = useCallback((sku: string) => setLines((prev) => prev.filter((l) => l.sku !== sku)), []);
  const clear = useCallback(() => setLines([]), []);
  const forgetSaved = useCallback(() => {
    try {
      localStorage.removeItem(KEY);
    } catch {}
  }, []);

  const value = useMemo(
    () => ({
      lines,
      ready,
      count: lines.reduce((n, l) => n + l.qty, 0),
      subtotal: lines.reduce((n, l) => n + l.qty * l.price, 0),
      add,
      setQty,
      remove,
      clear,
      forgetSaved,
    }),
    [lines, ready, add, setQty, remove, clear, forgetSaved],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCart() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useCart debe usarse dentro de <CartProvider>");
  return ctx;
}
