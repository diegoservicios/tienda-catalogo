"use server";

import { db } from "@/lib/db";
import type { FormState } from "@/components/forms";
import { contactSchema } from "./schema";

export async function sendContactAction(_: FormState, fd: FormData): Promise<FormState> {
  // Campo trampa para bots: los humanos no lo ven
  if (fd.get("website")) return { ok: "Mensaje enviado." };
  const parsed = contactSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { name, email, phone, model, message } = parsed.data;

  // Límite simple: máx. 3 mensajes por teléfono por hora
  const recent = await db.contactMessage.count({ where: { phone, createdAt: { gte: new Date(Date.now() - 3600_000) } } });
  if (recent >= 3) return { error: "Ya recibimos tus mensajes. Te responderemos pronto por WhatsApp." };

  await db.contactMessage.create({
    data: { name, email: email ?? null, phone, message: model ? `Aparato: ${model}\n\n${message}` : message },
  });
  return { ok: "¡Gracias! Recibimos tu mensaje y te responderemos por WhatsApp lo antes posible." };
}
