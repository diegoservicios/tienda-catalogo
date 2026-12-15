"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit, requireStaff } from "@/lib/auth";
import type { FormState } from "@/components/forms";
import { normalizeCode } from "./rules";

const optNum = z.preprocess((v) => (v === "" || v == null ? null : Number(v)), z.number().min(0).max(1_000_000).nullable());
const optInt = z.preprocess((v) => (v === "" || v == null ? null : Number(v)), z.number().int().min(1).max(1_000_000).nullable());
const optDate = z.preprocess((v) => (v === "" || v == null ? null : new Date(`${v}T00:00:00-06:00`)), z.date().nullable());

const couponSchema = z
  .object({
    code: z.string().transform(normalizeCode).pipe(z.string().regex(/^[A-Z0-9_-]{3,30}$/, "El código lleva de 3 a 30 letras, números, - o _ (sin espacios).")),
    type: z.enum(["PERCENT", "FIXED"]),
    value: z.preprocess((v) => Number(v), z.number().positive("El valor debe ser mayor a 0")),
    description: z.string().trim().max(200).optional(),
    minSubtotal: optNum,
    usageLimit: optInt,
    startsAt: optDate,
    endsAt: optDate,
    firstOrderOnly: z.preprocess((v) => v === "on", z.boolean()),
  })
  .refine((d) => d.type !== "PERCENT" || d.value <= 90, { message: "El porcentaje máximo es 90 %.", path: ["value"] })
  .refine((d) => !d.startsAt || !d.endsAt || d.endsAt >= d.startsAt, { message: "La fecha final es antes que la inicial.", path: ["endsAt"] });

export async function createCouponAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireStaff();
  const parsed = couponSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  // La fecha final cuenta todo ese día
  const endsAt = d.endsAt ? new Date(d.endsAt.getTime() + 24 * 3600_000 - 1) : null;
  if (await db.coupon.findUnique({ where: { code: d.code } })) return { error: `Ya existe el cupón ${d.code}.` };
  const c = await db.coupon.create({
    data: { code: d.code, type: d.type, value: d.value, description: d.description || null, minSubtotal: d.minSubtotal, usageLimit: d.usageLimit, startsAt: d.startsAt, endsAt, firstOrderOnly: d.firstOrderOnly },
  });
  await audit(me.id, "coupon.create", "Coupon", c.id, undefined, d);
  revalidatePath("/admin/cupones");
  return { ok: `Cupón ${d.code} creado.` };
}

export async function toggleCouponAction(fd: FormData) {
  const me = await requireStaff();
  const id = String(fd.get("id"));
  const c = await db.coupon.findUniqueOrThrow({ where: { id } });
  await db.coupon.update({ where: { id }, data: { isActive: !c.isActive } });
  await audit(me.id, c.isActive ? "coupon.pause" : "coupon.activate", "Coupon", id);
  revalidatePath("/admin/cupones");
}

/** Solo se borran cupones que nunca se usaron en un pedido (los usados se pausan para conservar el historial) */
export async function deleteCouponAction(fd: FormData) {
  const me = await requireStaff();
  const id = String(fd.get("id"));
  const used = await db.order.count({ where: { couponId: id } });
  if (used) return;
  await db.coupon.delete({ where: { id } });
  await audit(me.id, "coupon.delete", "Coupon", id);
  revalidatePath("/admin/cupones");
}
