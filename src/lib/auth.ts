import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createHash, randomBytes } from "node:crypto";
import { db } from "./db";
import type { Role } from "@/generated/prisma/client";

const COOKIE = "se_session";
const MAX_AGE_DAYS = 14;
const LOCK_WINDOW_MIN = 15;
const LOCK_MAX_FAILS = 5;

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const h = await headers();
  const expiresAt = new Date(Date.now() + MAX_AGE_DAYS * 86400_000);
  await db.session.create({
    data: {
      tokenHash: sha256(token),
      userId,
      expiresAt,
      userAgent: h.get("user-agent")?.slice(0, 250),
      ip: h.get("x-forwarded-for")?.split(",")[0]?.trim(),
    },
  });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db.session.deleteMany({ where: { tokenHash: sha256(token) } });
  jar.delete(COOKIE);
}

export type CurrentUser = { id: string; email: string; name: string | null; role: Role };

export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const session = await db.session.findUnique({
    where: { tokenHash: sha256(token) },
    include: { user: { select: { id: true, email: true, name: true, role: true, isActive: true } } },
  });
  if (!session || session.expiresAt < new Date() || !session.user.isActive) return null;
  const { isActive: _, ...user } = session.user;
  return user;
});

export async function requireUser(next = "/cuenta"): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect(`/ingresar?next=${encodeURIComponent(next)}`);
  return user;
}

/** Para todo /admin y sus acciones: STAFF o ADMIN */
export async function requireStaff(): Promise<CurrentUser> {
  const user = await requireUser("/admin");
  if (user.role === "CUSTOMER") redirect("/cuenta");
  return user;
}

export async function requireAdmin(): Promise<CurrentUser> {
  const user = await requireStaff();
  if (user.role !== "ADMIN") redirect("/admin?error=permiso");
  return user;
}

/** true si la cuenta/IP superó los intentos fallidos permitidos */
export async function isLockedOut(key: string): Promise<boolean> {
  const since = new Date(Date.now() - LOCK_WINDOW_MIN * 60_000);
  const fails = await db.loginAttempt.count({ where: { key, success: false, createdAt: { gte: since } } });
  return fails >= LOCK_MAX_FAILS;
}

export async function recordAttempt(key: string, success: boolean) {
  await db.loginAttempt.create({ data: { key, success } });
}

export async function audit(userId: string | null, action: string, entity: string, entityId?: string, before?: unknown, after?: unknown) {
  await db.auditLog.create({
    data: {
      userId,
      action,
      entity,
      entityId,
      before: before === undefined ? undefined : JSON.parse(JSON.stringify(before)),
      after: after === undefined ? undefined : JSON.parse(JSON.stringify(after)),
    },
  });
}
