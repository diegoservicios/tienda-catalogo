"use server";

import { listProducts } from "@/modules/catalog/repository";

export interface ChatProduct {
  title: string;
  slug: string;
  price: number;
  inStock: boolean;
}

/** Búsqueda de piezas desde el chat: las 3 mejores y el total (solo lectura del catálogo público) */
export async function chatSearchAction(query: unknown): Promise<{ items: ChatProduct[]; total: number }> {
  if (typeof query !== "string") return { items: [], total: 0 };
  const q = query.trim().slice(0, 80);
  if (q.length < 2) return { items: [], total: 0 };
  const found = await listProducts({ q });
  return {
    total: found.length,
    items: found.slice(0, 3).map((p) => ({ title: p.title, slug: p.slug, price: p.price, inStock: p.stock > 0 })),
  };
}
