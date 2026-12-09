"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import type { FormState } from "@/components/forms";

const ESTADOS = [
  "Aguascalientes", "Baja California", "Baja California Sur", "Campeche", "Chiapas", "Chihuahua", "Ciudad de México",
  "Coahuila", "Colima", "Durango", "Estado de México", "Guanajuato", "Guerrero", "Hidalgo", "Jalisco", "Michoacán",
  "Morelos", "Nayarit", "Nuevo León", "Oaxaca", "Puebla", "Querétaro", "Quintana Roo", "San Luis Potosí", "Sinaloa",
  "Sonora", "Tabasco", "Tamaulipas", "Tlaxcala", "Veracruz", "Yucatán", "Zacatecas",
] as const;
export const listEstados = async () => [...ESTADOS];

const addressSchema = z.object({
  recipient: z.string().trim().min(3, "Nombre de quien recibe").max(80),
  phone: z.string().trim().regex(/^\+?\d[\d\s-]{8,15}$/, "Teléfono no válido"),
  street: z.string().trim().min(2, "Calle").max(120),
  extNumber: z.string().trim().min(1, "Número exterior").max(20),
  intNumber: z.string().trim().max(20).optional(),
  neighborhood: z.string().trim().min(2, "Colonia").max(80),
  postalCode: z.string().trim().regex(/^\d{5}$/, "El código postal debe tener 5 dígitos"),
  city: z.string().trim().min(2, "Ciudad o municipio").max(80),
  state: z.enum(ESTADOS, { message: "Selecciona un estado" }),
  references: z.string().trim().max(200).optional(),
});

export async function addAddressAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireUser("/cuenta/direcciones");
  const parsed = addressSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const count = await db.address.count({ where: { userId: me.id } });
  if (count >= 10) return { error: "Máximo 10 direcciones." };
  await db.address.create({
    data: { ...parsed.data, intNumber: parsed.data.intNumber || null, references: parsed.data.references || null, userId: me.id, isDefault: count === 0 },
  });
  revalidatePath("/cuenta/direcciones");
  return { ok: "Dirección guardada." };
}

export async function deleteAddressAction(fd: FormData) {
  const me = await requireUser("/cuenta/direcciones");
  // deleteMany con userId: impide borrar direcciones de otros usuarios
  await db.address.deleteMany({ where: { id: String(fd.get("id")), userId: me.id } });
  revalidatePath("/cuenta/direcciones");
}

export async function setDefaultAddressAction(fd: FormData) {
  const me = await requireUser("/cuenta/direcciones");
  const id = String(fd.get("id"));
  const owned = await db.address.findFirst({ where: { id, userId: me.id } });
  if (!owned) return;
  await db.$transaction([
    db.address.updateMany({ where: { userId: me.id }, data: { isDefault: false } }),
    db.address.update({ where: { id }, data: { isDefault: true } }),
  ]);
  revalidatePath("/cuenta/direcciones");
}
