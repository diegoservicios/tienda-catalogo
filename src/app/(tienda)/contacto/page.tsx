import type { Metadata } from "next";
import { getCompany } from "@/lib/settings";
import { ActionForm, Submit } from "@/components/forms";
import { inputCls } from "@/components/input-class";
import { sendContactAction } from "@/modules/contact/actions";

export const metadata: Metadata = { title: "Contacto" };

export default async function ContactoPage() {
  const c = await getCompany();
  return (
    <div className="mx-auto grid max-w-5xl gap-10 px-4 py-12 md:grid-cols-[1fr_1.3fr]">
      <div>
        <h1 className="font-display text-4xl font-bold uppercase">Contacto</h1>
        <p className="mt-3 text-muted">
          ¿Necesitas ayuda para identificar una refacción? Escríbenos con la marca y el modelo de tu aparato.
        </p>
        <dl className="mt-6 space-y-3 text-sm">
          {[
            ["Teléfono", c.phone],
            ["WhatsApp", c.whatsapp],
            ["Correo", c.email],
            ["Dirección", c.address],
            ["Horario", c.hours],
          ].map(([k, v]) => (
            <div key={k}>
              <dt className="font-semibold">{k}</dt>
              <dd className={v ? "" : "italic text-muted"}>{v ?? "Por completar"}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="rounded-2xl border border-line p-6">
        <ActionForm action={sendContactAction}>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium">Nombre<input required name="name" autoComplete="name" className={inputCls} /></label>
            <label className="text-sm font-medium">Teléfono<input name="phone" type="tel" autoComplete="tel" className={inputCls} /></label>
          </div>
          <label className="block text-sm font-medium">Correo<input required name="email" type="email" autoComplete="email" className={inputCls} /></label>
          <label className="block text-sm font-medium">Marca y modelo del aparato<input name="model" className={inputCls} /></label>
          <label className="block text-sm font-medium">Mensaje<textarea required name="message" rows={5} className={inputCls} /></label>
          <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
          <Submit className="w-full">Enviar mensaje</Submit>
        </ActionForm>
      </div>
    </div>
  );
}
