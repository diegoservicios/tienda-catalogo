"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/password";
import { audit, clientIp, createSession, destroySession, isLockedOut, overRateLimit, recordAttempt, requireUser } from "@/lib/auth";

import type { FormState } from "@/components/forms";

/** Solo permite redirigir a rutas internas */
const safeNext = (v: FormDataEntryValue | null, fallback: string) => {
  const s = typeof v === "string" ? v : "";
  return s.startsWith("/") && !s.startsWith("//") ? s : fallback;
};

let _dummy: Promise<string> | null = null;
const dummyHash = () => (_dummy ??= hashPassword("relleno-para-igualar-tiempos"));

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Correo no válido"),
  password: z.string().min(1, "Escribe tu contraseña"),
});

export async function loginAction(_: FormState, fd: FormData): Promise<FormState> {
  const parsed = loginSchema.safeParse({ email: fd.get("email"), password: fd.get("password") });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { email, password } = parsed.data;

  // Por cuenta (5 fallos / 15 min) y por conexión (20 fallos / 15 min, contra quien prueba muchas cuentas)
  const ipKey = `ip:login:${await clientIp()}`;
  if ((await isLockedOut(email)) || (await isLockedOut(ipKey, 20))) {
    return { error: "Demasiados intentos. Espera 15 minutos e inténtalo de nuevo." };
  }
  const user = await db.user.findUnique({ where: { email } });
  // Si la cuenta no existe se verifica igual contra un hash de relleno: tarda lo mismo y no delata qué correos existen
  const valid = await verifyPassword(password, user?.passwordHash ?? (await dummyHash()));
  const ok = !!user && user.isActive && valid;
  await recordAttempt(email, ok);
  if (!ok) await recordAttempt(ipKey, false);
  if (!ok || !user) return { error: "Correo o contraseña incorrectos." };

  await createSession(user.id);
  redirect(safeNext(fd.get("next"), user.role === "CUSTOMER" ? "/cuenta" : "/admin"));
}

const registerSchema = z
  .object({
    name: z.string().trim().min(2, "Escribe tu nombre").max(80),
    email: z.string().trim().toLowerCase().email("Correo no válido"),
    phone: z.string().trim().max(20).optional(),
    password: z.string().min(10, "La contraseña debe tener al menos 10 caracteres").max(128),
    confirm: z.string(),
  })
  .refine((d) => d.password === d.confirm, { message: "Las contraseñas no coinciden", path: ["confirm"] });

export async function registerAction(_: FormState, fd: FormData): Promise<FormState> {
  if (await overRateLimit("register", 5, 60)) return { error: "Demasiados registros desde tu conexión. Inténtalo en una hora." };
  const parsed = registerSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { name, email, phone, password } = parsed.data;
  if (await db.user.findUnique({ where: { email } })) {
    return { error: "Ya existe una cuenta con ese correo. Inicia sesión." };
  }
  const user = await db.user.create({
    data: { name, email, phone: phone || null, passwordHash: await hashPassword(password), role: "CUSTOMER" },
  });
  await createSession(user.id);
  redirect(safeNext(fd.get("next"), "/cuenta"));
}

export async function logoutAction() {
  await destroySession();
  redirect("/");
}

const pwSchema = z
  .object({
    current: z.string().min(1, "Escribe tu contraseña actual"),
    password: z.string().min(10, "La nueva contraseña debe tener al menos 10 caracteres").max(128),
    confirm: z.string(),
  })
  .refine((d) => d.password === d.confirm, { message: "Las contraseñas no coinciden", path: ["confirm"] });

export async function changePasswordAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireUser("/cuenta/seguridad");
  const parsed = pwSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const user = await db.user.findUniqueOrThrow({ where: { id: me.id } });
  if (!(await verifyPassword(parsed.data.current, user.passwordHash))) return { error: "La contraseña actual no es correcta." };
  await db.user.update({ where: { id: me.id }, data: { passwordHash: await hashPassword(parsed.data.password) } });
  // Cierra las demás sesiones
  await db.session.deleteMany({ where: { userId: me.id } });
  await createSession(me.id);
  await audit(me.id, "password.change", "User", me.id);
  return { ok: "Contraseña actualizada. Se cerraron tus otras sesiones." };
}
