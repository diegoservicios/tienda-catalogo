import type { Metadata } from "next";
import { getCompany } from "@/lib/settings";
import { ActionForm, Submit } from "@/components/forms";
import { inputCls } from "@/components/input-class";
import { sendContactAction } from "@/modules/contact/actions";
import { PhotoHelpForm } from "./PhotoHelpForm";

export const metadata: Metadata = { title: "Contacto" };

export default async function ContactoPage() {
  const c = await getCompany();
  return (
    <div className="mx-auto grid max-w-5xl gap-10 px-4 py-12 md:grid-cols-[1fr_1.3fr]">
      <div>
        <h1 className="font-display text-4xl font-bold uppercase">Contacto</h1>
        <p className="mt-3 text-muted">
          ¿Necesitas ayuda para identificar una refacción? Escríbenos con la marca y el modelo de tu aparato y te respondemos por WhatsApp.
        </p>
        <dl className="mt-6 space-y-3 text-sm">
          {c.whatsapp && (
            <div>
              <dt className="font-semibold">WhatsApp</dt>
              <dd><a href={`https://wa.me/${c.whatsapp}`} className="font-medium text-brand-700 hover:underline">Escríbenos por WhatsApp</a></dd>
            </div>
          )}
          {(
            [
              ["Dirección", c.address],
              ["Horario", c.hours],
            ] as const
          )
            .filter(([, v]) => v)
            .map(([k, v]) => (
              <div key={k}>
                <dt className="font-semibold">{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
        </dl>
      </div>

      <div className="space-y-6">
      {c.whatsapp && <PhotoHelpForm whatsapp={c.whatsapp} />}
      <div className="rounded-2xl border border-line p-6">
        <h2 className="mb-4 font-display text-xl font-bold uppercase">¿Otra consulta? Déjanos un mensaje</h2>
        <ActionForm action={sendContactAction}>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium">Nombre<input required name="name" autoComplete="name" className={inputCls} /></label>
            <label className="text-sm font-medium">WhatsApp o teléfono<input required name="phone" type="tel" autoComplete="tel" className={inputCls} /></label>
          </div>
          <label className="block text-sm font-medium">Marca y modelo del aparato<input name="model" className={inputCls} /></label>
          <label className="block text-sm font-medium">Mensaje<textarea required name="message" rows={5} className={inputCls} /></label>
          <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
          <Submit className="w-full">Enviar mensaje</Submit>
        </ActionForm>
      </div>
      </div>
    </div>
  );
}
