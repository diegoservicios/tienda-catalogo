import Link from "next/link";
import Image from "next/image";
import { Clock, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { getCompany, POLICY_PAGES } from "@/lib/settings";
import { CATEGORIES } from "@/modules/catalog/categories";
import { NewsletterForm } from "./NewsletterForm";

/** Muestra el valor o un marcador visible "Por completar" (se edita en el panel, Etapa 4) */
function Field({ value }: { value: string | null }) {
  if (value) return <>{value}</>;
  return <span className="rounded border border-dashed border-white/40 px-1.5 text-white/60">Por completar</span>;
}

export async function Footer() {
  const c = await getCompany();
  const socials = Object.entries(c.social) as [string, string | null][];
  return (
    <footer className="relative mt-16 bg-gradient-to-b from-navy-900 to-navy-950 text-navy-100">
      <div aria-hidden className="h-1 bg-gradient-to-r from-brand-500 via-sky-brand-400 to-alert" />
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-2 sm:gap-10 sm:py-12 lg:grid-cols-4">
        <div className="space-y-4">
          <div className="inline-block rounded-lg bg-white p-2 shadow-lg shadow-navy-950/40">
            <Image src="/logo.jpg" alt={c.name} width={1080} height={460} className="h-12 w-auto" />
          </div>
          <p className="text-sm leading-relaxed"><Field value={c.description} /></p>
          <NewsletterForm />
        </div>

        <div>
          <h2 className="font-display text-lg font-bold uppercase tracking-wide text-white">Contacto</h2>
          <ul className="mt-4 space-y-3 text-sm">
            {c.address && <li className="flex gap-2"><MapPin className="size-4 shrink-0 text-brand-400" />{c.address}</li>}
            {c.phone && <li className="flex gap-2"><Phone className="size-4 shrink-0 text-brand-400" />{c.phone}</li>}
            {c.whatsapp && (
              <li className="flex gap-2">
                <MessageCircle className="size-4 shrink-0 text-brand-400" />
                <a className="hover:underline" href={`https://wa.me/${c.whatsapp}`}>WhatsApp</a>
              </li>
            )}
            {c.email && <li className="flex gap-2"><Mail className="size-4 shrink-0 text-brand-400" />{c.email}</li>}
            {c.hours && <li className="flex gap-2"><Clock className="size-4 shrink-0 text-brand-400" />{c.hours}</li>}
          </ul>
        </div>

        <div>
          <h2 className="font-display text-lg font-bold uppercase tracking-wide text-white">Categorías</h2>
          <ul className="mt-3 grid grid-cols-2 gap-x-4 text-sm sm:mt-4 sm:grid-cols-1 sm:gap-y-1.5">
            {CATEGORIES.slice(0, 7).map((cat) => (
              <li key={cat.slug}><Link className="inline-block py-1.5 hover:translate-x-0.5 hover:text-white sm:py-0.5" href={`/productos?categoria=${cat.slug}`}>{cat.name}</Link></li>
            ))}
          </ul>
        </div>

        <div>
          <h2 className="font-display text-lg font-bold uppercase tracking-wide text-white">Información</h2>
          <ul className="mt-3 text-sm sm:mt-4 sm:space-y-1.5">
            {POLICY_PAGES.map((p) => (
              <li key={p.slug}><Link className="inline-block py-1.5 hover:translate-x-0.5 hover:text-white sm:py-0.5" href={`/politicas/${p.slug}`}>{p.title}</Link></li>
            ))}
            <li><Link className="inline-block py-1.5 hover:translate-x-0.5 hover:text-white sm:py-0.5" href="/catalogo">Catálogo de refacciones</Link></li>
            <li><Link className="inline-block py-1.5 hover:translate-x-0.5 hover:text-white sm:py-0.5" href="/guias">Guías de reparación</Link></li>
            <li><Link className="inline-block py-1.5 hover:translate-x-0.5 hover:text-white sm:py-0.5" href="/contacto">Contacto</Link></li>
          </ul>
          <div className="mt-6 flex flex-wrap gap-2 text-xs">
            {socials.map(([name, url]) =>
              url ? (
                <a key={name} href={url} className="rounded-full bg-white/10 px-3.5 py-2 capitalize hover:bg-white/20" rel="noopener" target="_blank">{name}</a>
              ) : (
                <span key={name} className="rounded-full border border-dashed border-white/30 px-3 py-1 capitalize text-white/50">{name}</span>
              ),
            )}
          </div>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-5 text-xs text-white/60 sm:flex-row sm:justify-between">
          <span>© {new Date().getFullYear()} {c.name}. {c.tagline}.</span>
          <span>Precios en pesos mexicanos (MXN), IVA incluido.</span>
        </div>
      </div>
    </footer>
  );
}
