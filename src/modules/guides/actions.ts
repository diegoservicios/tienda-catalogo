"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit, requireStaff } from "@/lib/auth";
import type { FormState } from "@/components/forms";
import { guideSlug, parseSkus } from "./format";

const guideSchema = z.object({
  id: z.string().optional(),
  title: z.string().trim().min(8, "El título debe tener al menos 8 letras.").max(120),
  slug: z.string().trim().max(80).optional(),
  summary: z.string().trim().min(20, "Escribe un resumen de al menos 20 letras (se muestra en Google).").max(300),
  body: z.string().trim().min(80, "La guía es muy corta.").max(30_000),
  category: z.string().trim().max(40).optional(),
  productSkus: z.string().max(1000).optional(),
  published: z.preprocess((v) => v === "on", z.boolean()),
});

export async function saveGuideAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireStaff();
  const parsed = guideSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  const slug = guideSlug(d.slug || d.title);
  if (!slug) return { error: "Escribe un título." };
  const clash = await db.repairGuide.findUnique({ where: { slug } });
  if (clash && clash.id !== d.id) return { error: `Ya hay otra guía con la dirección /guias/${slug}. Cambia el título o la dirección.` };
  const data = { title: d.title, slug, summary: d.summary, body: d.body, category: d.category || null, productSkus: parseSkus(d.productSkus ?? ""), published: d.published };
  const g = d.id ? await db.repairGuide.update({ where: { id: d.id }, data }) : await db.repairGuide.create({ data });
  await audit(me.id, d.id ? "guide.update" : "guide.create", "RepairGuide", g.id, undefined, { slug, published: d.published });
  revalidatePath("/guias", "layout");
  revalidatePath("/admin/guias");
  if (!d.id) redirect(`/admin/guias/${g.id}?guardada=1`);
  return { ok: d.published ? "Guía guardada y publicada." : "Guía guardada como borrador." };
}

export async function deleteGuideAction(fd: FormData) {
  const me = await requireStaff();
  const id = String(fd.get("id"));
  await db.repairGuide.delete({ where: { id } });
  await audit(me.id, "guide.delete", "RepairGuide", id);
  revalidatePath("/guias", "layout");
  redirect("/admin/guias");
}
