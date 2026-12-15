import { NextResponse } from "next/server";
import { listProducts } from "@/modules/catalog/repository";
import { getCategory } from "@/modules/catalog/categories";

/** Sugerencias del buscador mientras el cliente escribe (máx. 6) */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q")?.trim().slice(0, 80) ?? "";
  if (q.length < 2) return NextResponse.json({ items: [], total: 0 });
  const found = await listProducts({ q });
  return NextResponse.json(
    {
      total: found.length,
      items: found.slice(0, 6).map((p) => ({
        slug: p.slug,
        title: p.title,
        sku: p.sku,
        partNumber: p.partNumbers[0] ?? null,
        price: Math.min(...p.variants.map((v) => v.price)),
        category: getCategory(p.category)?.short ?? null,
        inStock: p.stock > 0,
        imported: p.origin === "ALIEXPRESS",
        image: p.images[0] ?? null,
      })),
    },
    { headers: { "Cache-Control": "public, max-age=60" } },
  );
}
