"use client";

import { useState } from "react";
import { Camera, MessageCircle } from "lucide-react";
import { CATEGORIES } from "@/modules/catalog/categories";
import { searchHelpMessage } from "@/modules/catalog/finder";
import { whatsappUrl } from "@/modules/quotes/message";
import { inputCls } from "@/components/input-class";

/**
 * "Busca tu pieza con foto": arma el mensaje de WhatsApp con los datos del aparato.
 * La foto se adjunta en el chat; la página no sube ni guarda nada.
 */
export function PhotoHelpForm({ whatsapp }: { whatsapp: string }) {
  const [opening, setOpening] = useState(false);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const get = (k: string) => String(f.get(k) ?? "").trim().slice(0, 120) || undefined;
    const category = CATEGORIES.find((c) => c.slug === get("categoria"));
    const text = searchHelpMessage({
      applianceName: category?.name,
      brand: get("marca"),
      model: get("modelo"),
      part: get("parte"),
      piece: get("pieza"),
      name: get("nombre"),
    });
    setOpening(true);
    window.location.href = whatsappUrl(whatsapp, text);
  }

  return (
    <section id="buscar-pieza" className="scroll-mt-40 rounded-2xl border-2 border-brand-500 bg-brand-50/40 p-6">
      <h2 className="flex items-center gap-2 font-display text-2xl font-bold uppercase">
        <Camera className="size-6 text-brand-600" /> Busca tu pieza con foto
      </h2>
      <ol className="mt-2 list-decimal space-y-0.5 pl-5 text-sm text-muted">
        <li>Llena lo que sepas de tu aparato.</li>
        <li>Se abre WhatsApp con el mensaje listo.</li>
        <li>
          <strong className="text-ink">Adjunta en el chat la foto</strong> de la etiqueta del aparato o de la pieza.
        </li>
      </ol>
      <form onSubmit={onSubmit} className="mt-4 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium">
            Aparato
            <select name="categoria" defaultValue="" className={inputCls}>
              <option value="">Elige uno</option>
              {CATEGORIES.map((c) => (
                <option key={c.slug} value={c.slug}>{c.name}</option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium">Marca<input name="marca" maxLength={60} placeholder="Ej. Mabe" className={inputCls} /></label>
          <label className="text-sm font-medium">Modelo del aparato<input name="modelo" maxLength={60} placeholder="Viene en la etiqueta" className={inputCls} /></label>
          <label className="text-sm font-medium">Número de parte <span className="font-normal text-muted">(si lo tienes)</span><input name="parte" maxLength={60} className={inputCls} /></label>
        </div>
        <label className="block text-sm font-medium">
          ¿Qué pieza buscas?
          <input required name="pieza" maxLength={120} placeholder="Ej. bomba de desagüe, perilla, termostato…" className={inputCls} />
        </label>
        <label className="block text-sm font-medium">Tu nombre<input name="nombre" maxLength={80} autoComplete="name" className={inputCls} /></label>
        <button
          disabled={opening}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#25D366] px-5 py-3 font-semibold text-white hover:brightness-95 disabled:opacity-60"
        >
          <MessageCircle className="size-5" /> {opening ? "Abriendo WhatsApp…" : "Continuar en WhatsApp"}
        </button>
      </form>
    </section>
  );
}
