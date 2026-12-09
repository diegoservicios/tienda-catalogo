import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { ActionForm, Submit } from "@/components/forms";
import { inputCls } from "@/components/input-class";
import { loginAction } from "@/modules/auth/actions";

export const metadata: Metadata = { title: "Iniciar sesión" };

export default async function IngresarPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const user = await getCurrentUser();
  if (user) redirect(user.role === "CUSTOMER" ? "/cuenta" : "/admin");

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <h1 className="font-display text-4xl font-bold uppercase">Iniciar sesión</h1>
      <p className="mt-1 text-muted">Consulta tus pedidos, envíos y direcciones.</p>
      <div className="mt-6 rounded-2xl border border-line p-6">
        <ActionForm action={loginAction}>
          <input type="hidden" name="next" value={next ?? ""} />
          <label className="block text-sm font-medium">Correo
            <input name="email" type="email" autoComplete="email" required className={inputCls} />
          </label>
          <label className="block text-sm font-medium">Contraseña
            <input name="password" type="password" autoComplete="current-password" required className={inputCls} />
          </label>
          <Submit className="w-full">Entrar</Submit>
        </ActionForm>
      </div>
      <p className="mt-4 text-center text-sm">
        ¿No tienes cuenta?{" "}
        <Link href={`/registro${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-semibold text-sky-brand hover:underline">Crear cuenta</Link>
      </p>
    </div>
  );
}
