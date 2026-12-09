import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { ActionForm, Submit } from "@/components/forms";
import { inputCls } from "@/components/input-class";
import { registerAction } from "@/modules/auth/actions";

export const metadata: Metadata = { title: "Crear cuenta" };

export default async function RegistroPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  if (await getCurrentUser()) redirect("/cuenta");

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <h1 className="font-display text-4xl font-bold uppercase">Crear cuenta</h1>
      <p className="mt-1 text-muted">Guarda tus direcciones y sigue todos tus pedidos en un solo lugar.</p>
      <div className="mt-6 rounded-2xl border border-line p-6">
        <ActionForm action={registerAction}>
          <input type="hidden" name="next" value={next ?? ""} />
          <label className="block text-sm font-medium">Nombre completo
            <input name="name" autoComplete="name" required className={inputCls} />
          </label>
          <label className="block text-sm font-medium">Correo
            <input name="email" type="email" autoComplete="email" required className={inputCls} />
          </label>
          <label className="block text-sm font-medium">Teléfono (opcional)
            <input name="phone" type="tel" autoComplete="tel" className={inputCls} />
          </label>
          <label className="block text-sm font-medium">Contraseña (mínimo 10 caracteres)
            <input name="password" type="password" autoComplete="new-password" minLength={10} required className={inputCls} />
          </label>
          <label className="block text-sm font-medium">Confirmar contraseña
            <input name="confirm" type="password" autoComplete="new-password" required className={inputCls} />
          </label>
          <Submit className="w-full">Crear cuenta</Submit>
          <p className="text-xs text-muted">Al crear tu cuenta aceptas el <Link href="/politicas/aviso-de-privacidad" className="underline">aviso de privacidad</Link>.</p>
        </ActionForm>
      </div>
      <p className="mt-4 text-center text-sm">
        ¿Ya tienes cuenta? <Link href="/ingresar" className="font-semibold text-sky-brand hover:underline">Inicia sesión</Link>
      </p>
    </div>
  );
}
