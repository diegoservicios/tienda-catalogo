import "server-only";
import { db } from "@/lib/db";
import { buildChapters, OTHER_BRANDS, type BookItem } from "./book";

/** Lo que se lee de la base por pieza. origin/status pueden venir, pero nunca pasan al libro. */
export type CatalogRow = {
  id: string;
  slug: string;
  title: string;
  origin?: string;
  status?: string;
  partNumbers: string[];
  category: { slug: string; parent: { slug: string } | null } | null;
  brand: { name: string } | null;
  brandNames?: string[];
  images: { url: string }[];
  compatible: { brand: string | null; model: string }[];
};

export function toBookItem(row: CatalogRow): BookItem | null {
  const image = row.images[0]?.url;
  if (!image) return null;
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    image,
    partNumbers: row.partNumbers,
    categorySlug: row.category ? (row.category.parent?.slug ?? row.category.slug) : null,
    productBrand: row.brand?.name ?? null,
    brandNames: row.brandNames ?? [],
    compatible: row.compatible.map((c) => ({ brand: c.brand, model: c.model })),
  };
}

/** Piezas publicadas y marcadas para el catálogo, con o sin existencia */
export async function loadBookItems(): Promise<BookItem[]> {
  const rows = await db.product.findMany({
    where: { status: "ACTIVE", inCatalog: true },
    select: {
      id: true,
      slug: true,
      title: true,
      partNumbers: true,
      category: { select: { slug: true, parent: { select: { slug: true } } } },
      brand: { select: { name: true } },
      brandNames: true,
      images: { select: { url: true }, orderBy: { sortOrder: "asc" }, take: 1 },
      compatible: { select: { brand: true, model: true } },
    },
  });
  return rows.map(toBookItem).filter((x): x is BookItem => x !== null);
}

/** Cuántas piezas del libro caen en "Otras refacciones" (sin aparato) o en "Otras marcas" */
export async function catalogIssues(): Promise<{ noCategory: number; noBrand: number; total: number }> {
  const items = await loadBookItems();
  const chapters = buildChapters(items);
  const ids = (pred: (chapter: string, brand: string) => boolean) =>
    new Set(chapters.flatMap((c) => c.sections.filter((s) => pred(c.slug, s.brand)).flatMap((s) => s.entries.map((e) => e.id)))).size;
  return { noCategory: ids((c) => c === "otras"), noBrand: ids((_, b) => b === OTHER_BRANDS), total: items.length };
}
