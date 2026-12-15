"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { getCurrentUser, requireUser } from "@/lib/auth";
import type { FormState } from "@/components/forms";

/** "Avísame cuando haya existencia": guarda el correo; el aviso sale cuando la pieza vuelve a tener existencia */
export async function stockAlertAction(input: { sku: string; email?: string }): Promise<{ ok?: string; error?: string }> {
  const me = await getCurrentUser();
  const email = (me?.email ?? input.email ?? "").trim().toLowerCase();
  const parsed = z.object({ sku: z.string().min(1).max(60), email: z.string().email("Escribe un correo válido.").max(120) }).safeParse({ sku: input.sku, email });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const v = await db.variant.findFirst({ where: { sku: parsed.data.sku, isActive: true, product: { status: "ACTIVE" } }, select: { id: true } });
  if (!v) return { error: "Esta pieza ya no está disponible." };
  await db.stockAlert.upsert({
    where: { variantId_email: { variantId: v.id, email: parsed.data.email } },
    update: { notifiedAt: null },
    create: { variantId: v.id, email: parsed.data.email },
  });
  return { ok: `Listo: te escribimos a ${parsed.data.email} en cuanto haya existencia.` };
}

export async function toggleFavoriteAction(productId: string): Promise<{ favorite?: boolean; login?: boolean }> {
  const me = await getCurrentUser();
  if (!me) return { login: true };
  const id = z.string().min(1).max(40).parse(productId);
  const key = { userId_productId: { userId: me.id, productId: id } };
  const existing = await db.favorite.findUnique({ where: key });
  if (existing) await db.favorite.delete({ where: key });
  else {
    const p = await db.product.findUnique({ where: { id }, select: { id: true } });
    if (!p) return {};
    await db.favorite.create({ data: { userId: me.id, productId: id } });
  }
  revalidatePath("/cuenta/favoritos");
  return { favorite: !existing };
}

const applianceSchema = z.object({
  kind: z.string().trim().max(40).optional(),
  brand: z.string().trim().max(40).optional(),
  model: z.string().trim().min(3, "Escribe el modelo (viene en la etiqueta del aparato).").max(60),
});

export async function addApplianceAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireUser("/cuenta/aparatos");
  const parsed = applianceSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const count = await db.savedAppliance.count({ where: { userId: me.id } });
  if (count >= 20) return { error: "Puedes guardar hasta 20 aparatos." };
  const model = parsed.data.model.toUpperCase();
  await db.savedAppliance.upsert({
    where: { userId_model: { userId: me.id, model } },
    update: { kind: parsed.data.kind || null, brand: parsed.data.brand || null },
    create: { userId: me.id, model, kind: parsed.data.kind || null, brand: parsed.data.brand || null },
  });
  revalidatePath("/cuenta/aparatos");
  return { ok: `Guardamos tu aparato ${model}.` };
}

export async function deleteApplianceAction(fd: FormData) {
  const me = await requireUser("/cuenta/aparatos");
  await db.savedAppliance.deleteMany({ where: { id: String(fd.get("id")), userId: me.id } });
  revalidatePath("/cuenta/aparatos");
}
