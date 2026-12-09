import type { Metadata } from "next";
import { ActionForm, Submit } from "@/components/forms";
import { inputCls } from "@/components/input-class";
import { changePasswordAction } from "@/modules/auth/actions";

export const metadata: Metadata = { title: "Contraseña" };

export default function Seguridad() {
  return (
    <section className="max-w-md rounded-2xl border border-line p-5">
      <h2 className="mb-3 font-semibold">Cambiar contraseña</h2>
      <ActionForm action={changePasswordAction}>
        <label className="block text-sm font-medium">Contraseña actual<input name="current" type="password" autoComplete="current-password" required className={inputCls} /></label>
        <label className="block text-sm font-medium">Nueva contraseña (mínimo 10)<input name="password" type="password" autoComplete="new-password" minLength={10} required className={inputCls} /></label>
        <label className="block text-sm font-medium">Confirmar<input name="confirm" type="password" autoComplete="new-password" required className={inputCls} /></label>
        <Submit className="w-full">Actualizar</Submit>
      </ActionForm>
    </section>
  );
}
