"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { audit, requireStaff } from "@/lib/auth";
import { slugify } from "./import-utils";
import type { FormState } from "@/components/forms";
import { planBrands } from "./brand-plan";

/** Pone a cada producto las marcas que nombra su título (la primera queda como principal) */
export async function applyBrandsAction(_: FormState, _fd: FormData): Promise<FormState> {
  const me = await requireStaff();
  const { changes } = await planBrands();
  const ids = new Map<string, string>();
  const brandId = async (name: string) => {
    const slug = slugify(name);
    if (!ids.has(slug)) ids.set(slug, (await db.brand.upsert({ where: { slug }, update: { name }, create: { slug, name } })).id);
    return ids.get(slug)!;
  };
  for (const c of changes) {
    await db.product.update({
      where: { id: c.id },
      data: { brandNames: c.after, brandId: c.after[0] ? await brandId(c.after[0]) : null },
    });
  }
  await audit(me.id, "catalog.brands_by_title", "Product", "bulk", undefined, { changed: changes.length });
  revalidatePath("/admin/productos/marcas");
  revalidatePath("/productos");
  revalidatePath("/");
  return { ok: `${changes.length} producto(s) clasificados por marca.` };
}
