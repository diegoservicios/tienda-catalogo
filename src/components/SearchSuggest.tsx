"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Globe2, Loader2, Zap } from "lucide-react";
import { formatMXN } from "@/lib/format";

type Item = {
  slug: string;
  title: string;
  sku: string;
  partNumber: string | null;
  price: number;
  category: string | null;
  inStock: boolean;
  imported: boolean;
  image: string | null;
};

/**
 * Campo de búsqueda con sugerencias mientras se escribe.
 * Va dentro de un <form action="/productos"> normal: sin JavaScript sigue funcionando igual.
 * Flechas ↑↓ para moverse, Enter para abrir, Esc para cerrar.
 */
export function SearchSuggest({
  id,
  name = "q",
  placeholder,
  className = "",
  type = "search",
}: {
  id: string;
  name?: string;
  placeholder?: string;
  className?: string;
  type?: "search" | "text";
}) {
  const router = useRouter();
  const listId = useId();
  const [q, setQ] = useState("");
  const [items, setItems] = useState<Item[]>([]);
  const [total, setTotal] = useState(0);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(-1);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      setItems([]);
      setTotal(0);
      return;
    }
    const ctrl = new AbortController();
    const t = window.setTimeout(async () => {
      setLoading(true);
      try {
        const r = await fetch(`/api/buscar?q=${encodeURIComponent(term)}`, { signal: ctrl.signal });
        if (!r.ok) throw new Error(String(r.status));
        const data = (await r.json()) as { items: Item[]; total: number };
        setItems(data.items);
        setTotal(data.total);
        setActive(-1);
      } catch {
        // Si falla la sugerencia, el buscador normal (Enter) sigue funcionando
        if (!ctrl.signal.aborted) {
          setItems([]);
          setTotal(0);
        }
      } finally {
        if (!ctrl.signal.aborted) setLoading(false);
      }
    }, 180);
    return () => {
      ctrl.abort();
      window.clearTimeout(t);
    };
  }, [q]);

  // Cerrar al tocar fuera
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, []);

  const show = open && q.trim().length >= 2 && (loading || items.length > 0 || total === 0);

  const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((i) => Math.min(items.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(-1, i - 1));
    } else if (e.key === "Escape") {
      setOpen(false);
    } else if (e.key === "Enter" && active >= 0 && items[active]) {
      e.preventDefault();
      setOpen(false);
      router.push(`/producto/${items[active].slug}`);
    }
  };

  return (
    <div ref={box} className="relative flex-1">
      <input
        id={id}
        name={name}
        type={type}
        value={q}
        autoComplete="off"
        placeholder={placeholder}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKey}
        role="combobox"
        aria-expanded={show}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
        className={className}
      />
      {show && (
        <div className="glass-strong absolute inset-x-0 top-full z-50 mt-2 min-w-72 animate-pop overflow-hidden rounded-2xl bg-white/[0.97] text-left text-ink">
          {loading && items.length === 0 ? (
            <p className="flex items-center gap-2 px-4 py-3 text-sm text-muted"><Loader2 className="size-4 animate-spin" /> Buscando…</p>
          ) : items.length === 0 ? (
            <p className="px-4 py-3 text-sm text-muted">
              Sin coincidencias. Prueba con el número de parte o{" "}
              <a href="/contacto#buscar-pieza" className="font-semibold text-sky-brand hover:underline">mándanos una foto</a>.
            </p>
          ) : (
            <>
              <ul id={listId} role="listbox" className="max-h-[min(24rem,60vh)] overflow-y-auto p-1.5">
                {items.map((it, i) => (
                  <li key={it.slug} id={`${listId}-${i}`} role="option" aria-selected={i === active}>
                    <a
                      href={`/producto/${it.slug}`}
                      onMouseEnter={() => setActive(i)}
                      onClick={() => setOpen(false)}
                      className={`flex items-center gap-3 rounded-xl px-3 py-2 ${i === active ? "bg-brand-50" : "hover:bg-white/80"}`}
                    >
                      <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-lg bg-white ring-1 ring-line">
                        {it.image ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={it.image} alt="" referrerPolicy="no-referrer" className="size-full object-contain" loading="lazy" />
                        ) : (
                          <span className="text-[10px] font-bold text-navy-400">{it.category?.slice(0, 3).toUpperCase()}</span>
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-1 text-sm font-medium">{it.title}</span>
                        <span className="flex items-center gap-2 text-xs text-muted">
                          <span className="font-mono">{it.partNumber ?? it.sku}</span>
                          {it.imported ? (
                            <span className="inline-flex items-center gap-0.5 text-amber-700"><Globe2 className="size-3" /> Sobre pedido</span>
                          ) : it.inStock ? (
                            <span className="inline-flex items-center gap-0.5 text-brand-700"><Zap className="size-3" /> Inmediato</span>
                          ) : (
                            <span>Agotado</span>
                          )}
                        </span>
                      </span>
                      <span className="shrink-0 text-sm font-bold tabular-nums text-navy-900">{formatMXN(it.price)}</span>
                    </a>
                  </li>
                ))}
              </ul>
              <a
                href={`/productos?q=${encodeURIComponent(q.trim())}`}
                className="flex items-center justify-between border-t border-white/70 bg-white/50 px-4 py-2.5 text-sm font-semibold text-sky-brand hover:bg-white/80"
              >
                Ver los {total} resultados <ArrowRight className="size-4" />
              </a>
            </>
          )}
        </div>
      )}
    </div>
  );
}
