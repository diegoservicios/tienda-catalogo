"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { FileText, MessageCircle, Minus, Plus, Trash2 } from "lucide-react";
import { useQuote } from "@/components/quote/QuoteProvider";
import { Notice, type FormState } from "@/components/forms";
import { inputCls } from "@/components/input-class";
import { formatMXN } from "@/lib/format";
import { submitQuoteAction } from "@/modules/quotes/actions";

const text = (fd: FormData, k: string) => String(fd.get(k) ?? "");

export function QuoteForm({ hasWhatsapp }: { hasWhatsapp: boolean }) {
  const { lines, total, setQty, remove, clear, ready } = useQuote();
  const [state, setState] = useState<FormState>();
  const [pending, startTransition] = useTransition();
  const [sent, setSent] = useState(false);
  // Evita doble envío: el estado "pending" de React no cambia hasta el siguiente render
  const submitting = useRef(false);

  if (!ready) return <div className="mx-auto max-w-7xl px-4 py-16 text-muted">Cargando cotización…</div>;

  if (sent) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <MessageCircle className="mx-auto size-14 text-brand-500" />
        <h1 className="mt-4 font-display text-3xl font-bold uppercase">Abriendo WhatsApp…</h1>
        <p className="mt-2 text-muted">Solo toca enviar en WhatsApp. Te responderemos lo antes posible.</p>
      </div>
    );
  }

  if (lines.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <FileText className="mx-auto size-14 text-brand-500" />
        <h1 className="mt-4 font-display text-3xl font-bold uppercase">Tu cotización está vacía</h1>
        <p className="mt-2 text-muted">Agrega piezas con el botón “Cotizar” y te enviamos precio y existencia por WhatsApp.</p>
        <Link href="/productos" className="mt-6 inline-block rounded-lg bg-brand-500 px-6 py-3 font-semibold text-white hover:bg-brand-600">Ver productos</Link>
      </div>
    );
  }

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await submitQuoteAction({
        name: text(fd, "name"),
        phone: text(fd, "phone"),
        appliance: text(fd, "appliance"),
        postalCode: text(fd, "postalCode"),
        notes: text(fd, "notes"),
        website: text(fd, "website"),
        items: lines.map((l) => ({ sku: l.sku, qty: l.qty })),
      });
      if (!res.ok) {
        submitting.current = false;
        setState({ error: res.error });
        return;
      }
      setSent(true);
      clear();
      // Navegar en la misma pestaña evita el bloqueador de ventanas emergentes
      window.location.href = res.url;
    });
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <h1 className="font-display text-4xl font-bold uppercase">Cotización</h1>
      <p className="mt-2 text-muted">Revisa tus piezas, escribe tus datos y envíanos la lista por WhatsApp. Te confirmamos precio, existencia y envío.</p>

      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_400px]">
        <section className="h-fit rounded-2xl border border-line">
          <ul className="divide-y divide-line">
            {lines.map((l) => (
              <li key={l.sku} className="flex flex-wrap items-center gap-4 p-4">
                <div className="min-w-0 flex-1">
                  <Link href={`/producto/${l.slug}`} className="font-semibold hover:text-brand-700">{l.title}</Link>
                  <p className="text-xs text-muted">SKU {l.sku} · {formatMXN(l.price)} c/u aprox.</p>
                </div>
                <div className="inline-flex items-center rounded-lg border border-line">
                  <button type="button" className="p-2 hover:bg-surface" onClick={() => setQty(l.sku, l.qty - 1)} aria-label="Menos"><Minus className="size-4" /></button>
                  <span className="w-8 text-center tabular-nums">{l.qty}</span>
                  <button type="button" className="p-2 hover:bg-surface disabled:opacity-40" disabled={l.qty >= 99} onClick={() => setQty(l.sku, l.qty + 1)} aria-label="Más"><Plus className="size-4" /></button>
                </div>
                <span className="w-24 text-right font-bold tabular-nums">{formatMXN(l.price * l.qty)}</span>
                <button type="button" onClick={() => remove(l.sku)} className="rounded-lg p-2 text-muted hover:bg-alert-50 hover:text-alert" aria-label={`Quitar ${l.title}`}>
                  <Trash2 className="size-4" />
                </button>
              </li>
            ))}
          </ul>
          <p className="flex justify-between border-t border-line px-4 py-3 font-bold">
            <span>Total aprox. <span className="text-sm font-normal text-muted">(IVA incluido, sin envío)</span></span>
            <span className="tabular-nums">{formatMXN(total)}</span>
          </p>
        </section>

        <form onSubmit={onSubmit} className="h-fit space-y-4 rounded-2xl border border-line p-5 lg:sticky lg:top-40">
          <h2 className="font-display text-2xl font-bold uppercase">Tus datos</h2>
          <Notice state={state} />
          {!hasWhatsapp && (
            <p role="alert" className="rounded-lg bg-alert-50 px-3 py-2 text-sm text-alert">Por ahora no podemos recibir cotizaciones por WhatsApp.</p>
          )}
          <label className="block text-sm font-medium">Nombre *<input required name="name" autoComplete="name" minLength={2} maxLength={80} className={inputCls} /></label>
          <label className="block text-sm font-medium">WhatsApp o teléfono *<input required name="phone" type="tel" autoComplete="tel" className={inputCls} /></label>
          <label className="block text-sm font-medium">Marca y modelo del aparato<input name="appliance" maxLength={120} placeholder="Ej. LG WT13DPBK" className={inputCls} /></label>
          <label className="block text-sm font-medium">Código postal<input name="postalCode" inputMode="numeric" pattern="\d{5}" maxLength={5} placeholder="Para estimar el envío" className={inputCls} /></label>
          <label className="block text-sm font-medium">Comentarios<textarea name="notes" rows={3} maxLength={1000} className={inputCls} /></label>
          <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
          <button
            disabled={pending || !hasWhatsapp}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#25D366] px-5 py-3.5 text-lg font-semibold text-white hover:brightness-95 disabled:opacity-60"
          >
            <MessageCircle className="size-5" aria-hidden />
            {pending ? "Enviando…" : "Enviar por WhatsApp"}
          </button>
          <p className="text-xs text-muted">Los precios son aproximados; te confirmamos existencia y costo de envío por WhatsApp.</p>
        </form>
      </div>
    </div>
  );
}
