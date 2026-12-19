import { MessageCircle } from "lucide-react";
import { CategoryIcon } from "@/components/CategoryIcon";
import { CATEGORIES } from "@/modules/catalog/categories";
import { compatLabel, type BookEntry, type BookPage } from "@/modules/catalog/book";
import type { CategoryKey } from "@/modules/catalog/types";

export type BookContext = {
  company: string;
  whatsapp: string | null; // URL wa.me ya armada para el pie; null si no hay número
  whatsappLabel: string | null;
  askHref: (e: BookEntry) => string | null;
  goTo: (page: number) => void;
};

const isCategory = (slug: string): slug is CategoryKey => CATEGORIES.some((c) => c.slug === slug);

function Footer({ n, ctx }: { n: number; ctx: BookContext }) {
  return (
    <div className="mt-auto flex items-center justify-between border-t border-line pt-1.5 text-[9px] text-muted sm:text-[10px]">
      <span className="font-display font-semibold uppercase tracking-wide text-navy-700">{ctx.company}</span>
      {ctx.whatsappLabel && <span>WhatsApp {ctx.whatsappLabel}</span>}
      <span>{n}</span>
    </div>
  );
}

function Entry({ e, ctx }: { e: BookEntry; ctx: BookContext }) {
  const href = ctx.askHref(e);
  const models = compatLabel(e.models);
  return (
    <li className="flex min-w-0 flex-col rounded-lg border border-line bg-white p-1 sm:p-1.5">
      <div className="relative aspect-square overflow-hidden rounded-md bg-white">
        {/* eslint-disable-next-line @next/next/no-img-element -- fotos de ML/AE y Cloudinary, sin optimizar en el libro */}
        <img src={e.image} alt={e.title} loading="lazy" referrerPolicy="no-referrer" className="size-full object-contain" />
      </div>
      <p className="mt-1 line-clamp-2 text-[9px] font-semibold leading-tight text-ink sm:text-[11px]">{e.title}</p>
      {e.partNumbers[0] && <p className="truncate text-[8px] text-muted sm:text-[10px]">No. parte {e.partNumbers[0]}</p>}
      {models && <p className="truncate text-[8px] text-sky-brand sm:text-[10px]">Modelos: {models}</p>}
      {href && (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-auto inline-flex items-center justify-center gap-1 rounded-md bg-brand-500 px-1 py-0.5 text-[8px] font-semibold text-white hover:bg-brand-600 sm:text-[10px]"
        >
          <MessageCircle className="size-3" aria-hidden /> Preguntar
        </a>
      )}
    </li>
  );
}

/** Una página del libro. `n` es su número (1-based). */
export function BookPageView({ page, n, ctx }: { page: BookPage; n: number; ctx: BookContext }) {
  const shell = "flex size-full flex-col overflow-hidden bg-white p-3 sm:p-5";
  switch (page.kind) {
    case "cover":
      return (
        <div className="relative flex size-full flex-col items-center justify-center overflow-hidden bg-navy-900 p-6 text-center text-white">
          <div className="absolute inset-x-0 top-0 h-2 bg-gradient-to-r from-brand-500 via-sky-brand-400 to-brand-500" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.jpg" alt={ctx.company} className="w-4/5 max-w-72 rounded-xl bg-white p-2 shadow-lg" />
          <h1 className="mt-8 font-display text-3xl font-bold uppercase tracking-wide sm:text-4xl">Catálogo de refacciones</h1>
          <p className="mt-2 text-navy-200">Piezas para línea blanca y electrodomésticos · {new Date().getFullYear()}</p>
          {ctx.whatsappLabel && (
            <p className="mt-8 inline-flex items-center gap-2 rounded-full bg-brand-500 px-4 py-2 font-semibold">
              <MessageCircle className="size-4" aria-hidden /> WhatsApp {ctx.whatsappLabel}
            </p>
          )}
          <div className="absolute inset-x-0 bottom-0 h-2 bg-gradient-to-r from-alert via-brand-500 to-sky-brand-400" />
        </div>
      );
    case "index":
      return (
        <div className={shell}>
          <h2 className="font-display text-2xl font-bold uppercase text-navy-900">Contenido</h2>
          <div className="mt-1 h-1 w-16 rounded bg-brand-500" />
          {page.chapters.length === 0 ? (
            <p className="mt-6 text-sm text-muted">Pronto agregaremos piezas a este catálogo.</p>
          ) : (
            <ol className="mt-4 space-y-1">
              {page.chapters.map((c) => (
                <li key={c.slug}>
                  <button type="button" onClick={() => ctx.goTo(c.page)} className="flex w-full items-center gap-2 rounded-md px-1 py-1.5 text-left text-sm hover:bg-brand-50">
                    <CategoryIcon category={isCategory(c.slug) ? c.slug : "insumos"} className="size-5 shrink-0 text-brand-600" />
                    <span className="font-medium text-navy-900">{c.name}</span>
                    <span className="mx-1 flex-1 border-b border-dotted border-navy-200" />
                    <span className="tabular-nums text-muted">{c.page}</span>
                  </button>
                </li>
              ))}
            </ol>
          )}
          <Footer n={n} ctx={ctx} />
        </div>
      );
    case "chapter":
      return (
        <div className="flex size-full flex-col overflow-hidden bg-gradient-to-br from-navy-800 to-navy-950 p-5 text-white">
          <div className="flex flex-1 flex-col items-center justify-center text-center">
            <div className="grid size-24 place-items-center rounded-full bg-white/10 ring-4 ring-brand-500/60">
              <CategoryIcon category={isCategory(page.chapter.slug) ? page.chapter.slug : "insumos"} className="size-12 text-brand-300" />
            </div>
            <h2 className="mt-5 font-display text-3xl font-bold uppercase tracking-wide">{page.chapter.name}</h2>
            <p className="mt-2 max-w-xs text-sm text-navy-200">{page.chapter.description}</p>
            <ul className="mt-5 flex max-w-sm flex-wrap justify-center gap-1.5">
              {page.chapter.brands.map((b) => (
                <li key={b} className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-medium">{b}</li>
              ))}
            </ul>
          </div>
          <p className="text-right text-[10px] text-navy-300">{n}</p>
        </div>
      );
    case "items":
      return (
        <div className={shell}>
          <div className="flex items-baseline justify-between gap-2 border-b-2 border-brand-500 pb-1">
            <h3 className="truncate font-display text-base font-bold uppercase text-navy-900 sm:text-lg">
              {page.brand}
              {page.continued && <span className="ml-1 text-xs font-normal normal-case text-muted">(continuación)</span>}
            </h3>
            <span className="shrink-0 text-[10px] uppercase tracking-wide text-sky-brand">{page.chapterName}</span>
          </div>
          <ul className="mt-2 grid flex-1 grid-cols-3 grid-rows-3 gap-1 sm:gap-2">
            {page.entries.map((e) => (
              <Entry key={e.id + page.brand} e={e} ctx={ctx} />
            ))}
          </ul>
          <Footer n={n} ctx={ctx} />
        </div>
      );
    case "back":
      return (
        <div className="flex size-full flex-col items-center justify-center gap-4 bg-navy-900 p-6 text-center text-white">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.jpg" alt={ctx.company} className="w-3/5 max-w-56 rounded-xl bg-white p-2" />
          <p className="max-w-xs text-sm text-navy-200">¿No encuentras tu pieza? Mándanos el modelo de tu aparato y te ayudamos a encontrarla.</p>
          {ctx.whatsapp && (
            <a href={ctx.whatsapp} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-full bg-brand-500 px-4 py-2 font-semibold hover:bg-brand-600">
              <MessageCircle className="size-4" aria-hidden /> WhatsApp {ctx.whatsappLabel}
            </a>
          )}
          <p className="text-xs text-navy-300">{n}</p>
        </div>
      );
  }
}
