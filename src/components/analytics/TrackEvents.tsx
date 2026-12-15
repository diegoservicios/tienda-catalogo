"use client";

import { useEffect } from "react";
import { trackPurchase, trackViewItem } from "@/lib/track";

type Item = { sku: string; title: string; price: number; quantity?: number };

/** Registra que se vio un producto (una vez al abrir la ficha) */
export function TrackViewItem({ item }: { item: Item }) {
  useEffect(() => {
    // Espera a que carguen los scripts de medición
    const t = window.setTimeout(() => trackViewItem(item), 1500);
    return () => window.clearTimeout(t);
  }, [item]);
  return null;
}

/** Registra la compra cuando el pedido ya está pagado (una sola vez por pedido) */
export function TrackPurchase({ orderNumber, value, items }: { orderNumber: string; value: number; items: Item[] }) {
  useEffect(() => {
    const t = window.setTimeout(() => trackPurchase(orderNumber, value, items), 1500);
    return () => window.clearTimeout(t);
  }, [orderNumber, value, items]);
  return null;
}
