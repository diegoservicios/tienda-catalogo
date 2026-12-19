"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Download, List } from "lucide-react";
import { whatsappUrl } from "@/modules/quotes/message";
import type { BookEntry, BookPage } from "@/modules/catalog/book";
import { BookPageView, type BookContext } from "./BookPageView";

/** "529931234567" → "993 123 4567" */
const prettyPhone = (n: string) => {
  const d = n.replace(/\D/g, "").replace(/^52(?=\d{10}$)/, "");
  return d.length === 10 ? `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}` : d;
};

/** Vistas: en celular una página; en computadora la portada sola y luego de dos en dos */
function buildViews(count: number, double: boolean): number[][] {
  if (!double) return Array.from({ length: count }, (_, i) => [i]);
  const views: number[][] = [[0]];
  for (let i = 1; i < count; i += 2) views.push(i + 1 < count ? [i, i + 1] : [i]);
  return views;
}

export function BookViewer({ pages, company, whatsapp, pdfHref }: { pages: BookPage[]; company: string; whatsapp: string | null; pdfHref: string }) {
  const [double, setDouble] = useState(false);
  const [view, setView] = useState(0);
  const [dir, setDir] = useState<"next" | "prev" | null>(null);
  const startX = useRef<number | null>(null);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const sync = () => setDouble(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const views = useMemo(() => buildViews(pages.length, double), [pages.length, double]);
  const current = Math.min(view, views.length - 1);

  const go = useCallback(
    (to: number) => {
      const next = Math.max(0, Math.min(views.length - 1, to));
      if (next === current) return;
      setDir(next > current ? "next" : "prev");
      setView(next);
    },
    [current, views.length],
  );
  const goToPage = useCallback((page: number) => go(views.findIndex((v) => v.includes(page - 1))), [go, views]);

  // Al cambiar entre una y dos páginas, conservar la página que se estaba viendo
  const firstPage = useRef(0);
  useEffect(() => {
    const i = views.findIndex((v) => v.includes(firstPage.current));
    if (i >= 0) setView(i);
  }, [views]);
  useEffect(() => {
    firstPage.current = views[current]?.[0] ?? 0;
  }, [views, current]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest("input, textarea, select")) return;
      if (e.key === "ArrowRight") go(current + 1);
      if (e.key === "ArrowLeft") go(current - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, current]);

  const ctx: BookContext = useMemo(
    () => ({
      company,
      whatsapp: whatsapp ? whatsappUrl(whatsapp, "Hola, vi su catálogo de refacciones y busco una pieza.") : null,
      whatsappLabel: whatsapp ? prettyPhone(whatsapp) : null,
      askHref: (e: BookEntry) =>
        whatsapp ? whatsappUrl(whatsapp, `Hola, ¿tienen disponible ${e.title}${e.partNumbers[0] ? ` (${e.partNumbers[0]})` : ""}?`) : null,
      goTo: goToPage,
    }),
    [company, whatsapp, goToPage],
  );

  const shown = views[current] ?? [0];
  const indexPage = pages.findIndex((p) => p.kind === "index") + 1;

  return (
    <div className="flex flex-col items-center gap-4">
      <div
        className="relative flex w-full touch-pan-y select-none justify-center overflow-hidden py-2"
        onPointerDown={(e) => (startX.current = e.clientX)}
        onPointerUp={(e) => {
          if (startX.current == null) return;
          const dx = e.clientX - startX.current;
          startX.current = null;
          if (Math.abs(dx) > 50) go(dx < 0 ? current + 1 : current - 1);
        }}
      >
        <div
          key={`${double}-${current}`}
          className={`flex w-full justify-center drop-shadow-xl ${dir === "next" ? "book-turn-next" : dir === "prev" ? "book-turn-prev" : ""}`}
          role="group"
          aria-roledescription="página del catálogo"
          aria-label={`Página ${shown.map((i) => i + 1).join(" y ")} de ${pages.length}`}
        >
          {shown.map((i, k) => (
            <div
              key={i}
              className={`aspect-[8.5/11] w-full max-w-[min(100%,calc((100dvh-20rem)*0.773))] overflow-hidden border border-line bg-white md:max-w-[min(50%,calc((100dvh-20rem)*0.773))] ${
                shown.length === 2 ? (k === 0 ? "rounded-l-xl md:border-r-0" : "rounded-r-xl") : "rounded-xl"
              }`}
            >
              <BookPageView page={pages[i]} n={i + 1} ctx={ctx} />
            </div>
          ))}
        </div>
      </div>

      <nav className="flex flex-wrap items-center justify-center gap-2" aria-label="Pasar páginas">
        <button type="button" onClick={() => go(current - 1)} disabled={current === 0} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-line bg-white text-navy-900 hover:bg-surface disabled:opacity-40" aria-label="Página anterior">
          <ChevronLeft className="size-5" aria-hidden />
        </button>
        <span className="min-w-24 text-center text-sm tabular-nums text-muted">
          {shown.map((i) => i + 1).join("–")} / {pages.length}
        </span>
        <button type="button" onClick={() => go(current + 1)} disabled={current >= views.length - 1} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-line bg-white text-navy-900 hover:bg-surface disabled:opacity-40" aria-label="Página siguiente">
          <ChevronRight className="size-5" aria-hidden />
        </button>
        {indexPage > 0 && (
          <button type="button" onClick={() => goToPage(indexPage)} className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-line bg-white px-4 text-sm font-medium text-navy-900 hover:bg-surface">
            <List className="size-4" aria-hidden /> Índice
          </button>
        )}
        <a href={pdfHref} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-brand-500 px-4 text-sm font-semibold text-white hover:bg-brand-600">
          <Download className="size-4" aria-hidden /> Descargar PDF
        </a>
      </nav>
    </div>
  );
}
