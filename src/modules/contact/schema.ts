import { z } from "zod";

/** Mensaje de contacto: el negocio responde por WhatsApp, así que el teléfono es obligatorio y el correo no */
export const contactSchema = z.object({
  name: z.string().trim().min(2, "Escribe tu nombre").max(80),
  phone: z
    .string({ error: "Escribe tu WhatsApp o teléfono" })
    .trim()
    .refine((v) => {
      const digits = v.replace(/\D/g, "").length;
      return digits >= 8 && digits <= 15;
    }, "Escribe un WhatsApp o teléfono válido")
    .transform((v) => v.replace(/\D/g, "")),
  email: z
    .union([z.literal(""), z.string().trim().toLowerCase().email("Correo no válido")])
    .optional()
    .transform((v) => v || undefined),
  model: z.string().trim().max(120).optional(),
  message: z.string().trim().min(5, "Escribe tu mensaje").max(3000),
});
