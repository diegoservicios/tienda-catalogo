"use client";

import Link from "next/link";
import { ActionForm, Submit } from "@/components/forms";
import { subscribeAction } from "@/modules/newsletter/actions";

/** Suscripción al boletín (pie de página) */
export function NewsletterForm() {
  return (
    <ActionForm action={subscribeAction} className="space-y-2">
      <p className="text-sm font-semibold text-white">Ofertas y novedades en tu correo</p>
      <div className="flex gap-2">
        <label className="sr-only" htmlFor="nl-email">Correo</label>
        <input id="nl-email" name="email" type="email" required placeholder="tu@correo.com" autoComplete="email" className="min-w-0 flex-1 rounded-lg border border-white/20 bg-white/10 px-3 py-2 text-sm text-white placeholder:text-white/50 focus:border-brand-400 focus:outline-none" />
        <Submit className="!bg-white !px-4 !py-2 text-sm !text-ink hover:!bg-white/90">Suscribirme</Submit>
      </div>
      <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      <label className="flex items-start gap-2 text-xs text-white/70">
        <input type="checkbox" name="consent" required className="mt-0.5 accent-brand-500" />
        <span>Acepto recibir promociones por correo. Puedo darme de baja cuando quiera.</span>
      </label>
      <Link href="/politicas/aviso-de-privacidad" className="block text-xs text-white/70 underline">Aviso de privacidad</Link>
    </ActionForm>
  );
}
