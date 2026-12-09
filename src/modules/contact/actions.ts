"use server";

import { z } from "zod";
import { db } from "@/lib/db";
import type { FormState } from "@/components/forms";

const schema = z.object({
  name: z.string().trim().min(2, "Escribe tu nombre").max(80),
  email: z.string().trim().toLowerCase().email("Correo no válido"),
  phone: z.string().trim().max(20).optional(),
  model: z.string().trim().max(120).optional(),
  message: z.string().trim().min(5, "Escribe tu mensaje").max(3000),
});

export async function sendContactAction(_: FormState, fd: FormData): Promise<FormState> {
  // Campo trampa para bots: los humanos no lo ven
  if (fd.get("website")) return { ok: "Mensaje enviado." };
  const parsed = schema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { name, email, phone, model, message } = parsed.data;

  // Límite simple: máx. 3 mensajes por correo por hora
  const recent = await db.contactMessage.count({ where: { email, createdAt: { gte: new Date(Date.now() - 3600_000) } } });
  if (recent >= 3) return { error: "Ya recibimos tus mensajes. Te responderemos pronto." };

  await db.contactMessage.create({
    data: { name, email, phone: phone || null, message: model ? `Aparato: ${model}\n\n${message}` : message },
  });
  return { ok: "¡Gracias! Recibimos tu mensaje y te responderemos lo antes posible." };
}
