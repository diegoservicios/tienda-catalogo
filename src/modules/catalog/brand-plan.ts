import "server-only";
import { db } from "@/lib/db";
import { classifyBrands } from "./brand-detect";

export type BrandChange = {
  id: string;
  title: string;
  status: string;
  before: string[];
  after: string[];
};

const same = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i]);

/** Qué marcas le tocan a cada producto según su título, y cuáles cambian */
export async function planBrands(): Promise<{ total: number; changes: BrandChange[] }> {
  const rows = await db.product.findMany({
    where: { status: { not: "ARCHIVED" } },
    select: { id: true, title: true, status: true, brandNames: true, brand: { select: { name: true } } },
    orderBy: { title: "asc" },
  });
  const changes: BrandChange[] = [];
  for (const r of rows) {
    const before = r.brandNames.length ? r.brandNames : r.brand ? [r.brand.name] : [];
    const after = classifyBrands(r.title, before.join(" "));
    if (!same(before, after) || (r.brand?.name ?? null) !== (after[0] ?? null)) changes.push({ id: r.id, title: r.title, status: r.status, before, after });
  }
  return { total: rows.length, changes };
}
