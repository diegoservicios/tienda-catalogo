"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MessageCircle, Send, X } from "lucide-react";
import { formatMXN } from "@/lib/format";
import { whatsappUrl } from "@/modules/quotes/message";
import {
  answerFor,
  handoffMessage,
  looksLikePartSearch,
  matchTopic,
  TOPICS,
  type BotAnswer,
  type SupportInfo,
  type TopicId,
} from "@/modules/support/bot";
import { chatSearchAction, type ChatProduct } from "@/modules/support/actions";

type Msg =
  | { from: "user"; text: string }
  | ({ from: "bot"; question?: string; products?: ChatProduct[]; more?: { total: number; q: string } } & BotAnswer);

const HIDDEN_ON = ["/checkout"];

export function SupportChat({ info, whatsapp }: { info: SupportInfo; whatsapp: string | null }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [pending, startTransition] = useTransition();
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [msgs, pending]);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (HIDDEN_ON.some((p) => pathname.startsWith(p))) return null;

  const handoffHref = (question?: string) => {
    if (!whatsapp) return "/contacto";
    const page = pathname.startsWith("/producto/") ? window.location.href : undefined;
    return whatsappUrl(whatsapp, handoffMessage(question, page));
  };

  const pickTopic = (id: TopicId, label: string) =>
    setMsgs((m) => [...m, { from: "user", text: label }, { from: "bot", ...answerFor(id, info) }]);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const q = text.trim().slice(0, 200);
    if (!q) return;
    setText("");
    setMsgs((m) => [...m, { from: "user", text: q }]);

    const topic = matchTopic(q);
    if (topic) {
      setMsgs((m) => [...m, { from: "bot", question: q, ...answerFor(topic, info) }]);
      return;
    }
    if (!looksLikePartSearch(q)) {
      setMsgs((m) => [
        ...m,
        { from: "bot", question: q, text: "Esa pregunta te la contesta mejor una persona. Te paso a WhatsApp con tu pregunta ya escrita.", handoff: true },
      ]);
      return;
    }
    startTransition(async () => {
      const r = await chatSearchAction(q).catch(() => ({ items: [], total: 0 }));
      setMsgs((m) => [
        ...m,
        r.items.length
          ? {
              from: "bot",
              question: q,
              text: r.total === 1 ? "Encontré esta pieza:" : `Encontré ${r.total} piezas. Estas son las más parecidas:`,
              products: r.items,
              more: r.total > r.items.length ? { total: r.total, q } : undefined,
            }
          : {
              from: "bot",
              question: q,
              text: "No la encontré en la tienda. Muchas las conseguimos por pedido: mándanos tu pregunta o una foto de la pieza por WhatsApp.",
              links: [{ label: "Enviar foto de la pieza", href: "/contacto#buscar-pieza" }],
              handoff: true,
            },
      ]);
    });
  }

  return (
    <>
      {open && (
        <div
          role="dialog"
          aria-label="Ayuda"
          className="fixed bottom-20 right-4 z-50 flex max-h-[min(36rem,75vh)] w-[min(23rem,calc(100vw-2rem))] origin-bottom-right animate-pop flex-col overflow-hidden rounded-3xl glass-strong"
        >
          <div className="flex items-center justify-between bg-gradient-to-r from-navy-900 via-navy-700 to-violet-pop/80 bg-[length:200%_100%] px-4 py-3 text-white animate-gradient">
            <div>
              <p className="font-display text-lg font-bold uppercase leading-tight">¿En qué te ayudamos?</p>
              <p className="text-xs text-white/85">Respuestas al instante · Para lo demás, WhatsApp</p>
            </div>
            <button onClick={() => setOpen(false)} aria-label="Cerrar ayuda" className="rounded-full p-1 hover:bg-white/15">
              <X className="size-5" />
            </button>
          </div>

          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto bg-white/30 p-3 text-sm" aria-live="polite">
            <Bubble>
              Hola 👋 Elige un tema o escribe tu pregunta. También puedes escribir el <strong>número de parte</strong> o el nombre de la pieza.
            </Bubble>
            <div className="flex flex-wrap gap-1.5">
              {TOPICS.map((t) => (
                <button
                  key={t.id}
                  onClick={() => pickTopic(t.id, t.label)}
                  className="rounded-full border border-brand-500/40 bg-white/80 px-3 py-1 text-xs font-medium text-brand-700 backdrop-blur-md hover:-translate-y-0.5 hover:bg-brand-50 hover:shadow-md"
                >
                  {t.label}
                </button>
              ))}
            </div>

            {msgs.map((m, i) =>
              m.from === "user" ? (
                <p key={i} className="ml-auto w-fit max-w-[85%] animate-pop rounded-2xl rounded-br-sm bg-gradient-to-br from-brand-400 to-brand-600 px-3 py-2 text-white shadow-md shadow-brand-700/25">
                  {m.text}
                </p>
              ) : (
                <Bubble key={i}>
                  <p>{m.text}</p>
                  {m.products && (
                    <ul className="mt-2 space-y-1.5">
                      {m.products.map((p) => (
                        <li key={p.slug}>
                          <Link href={`/producto/${p.slug}`} onClick={() => setOpen(false)} className="block rounded-xl border border-white/80 bg-white/70 p-2 hover:-translate-y-0.5 hover:border-brand-500 hover:shadow-md">
                            <span className="line-clamp-2 font-medium">{p.title}</span>
                            <span className="text-xs text-muted">
                              {formatMXN(p.price)} · {p.inStock ? "Disponible" : "Agotado (se puede cotizar)"}
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                  {(m.links?.length || m.more) && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {m.more && (
                        <Link href={`/productos?q=${encodeURIComponent(m.more.q)}`} onClick={() => setOpen(false)} className="font-semibold text-sky-brand hover:underline">
                          Ver las {m.more.total} →
                        </Link>
                      )}
                      {m.links?.map((l) => (
                        <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="font-semibold text-sky-brand hover:underline">
                          {l.label} →
                        </Link>
                      ))}
                    </div>
                  )}
                  {m.handoff && (
                    <a
                      href={handoffHref(m.question)}
                      className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-[#25D366] px-3 py-1.5 font-semibold text-white hover:brightness-95"
                    >
                      <MessageCircle className="size-4" /> Seguir por WhatsApp
                    </a>
                  )}
                </Bubble>
              ),
            )}
            {pending && <Bubble>Buscando…</Bubble>}
          </div>

          <form onSubmit={onSubmit} className="flex gap-2 border-t border-white/60 bg-white/40 p-2">
            <label htmlFor="support-q" className="sr-only">Escribe tu pregunta</label>
            <input
              id="support-q"
              ref={inputRef}
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={200}
              placeholder="Escribe tu pregunta o número de parte"
              className="min-w-0 flex-1 rounded-full border border-white/80 bg-white/80 px-4 py-2 text-sm focus:border-brand-500 focus:outline-none"
            />
            <button disabled={!text.trim()} aria-label="Enviar" className="grid size-10 place-items-center rounded-full bg-gradient-to-br from-brand-400 to-brand-600 text-white shadow-md hover:scale-105 disabled:opacity-50">
              <Send className="size-4" />
            </button>
          </form>
        </div>
      )}

      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={open ? "Cerrar ayuda" : "Abrir ayuda"}
        className="fixed bottom-4 right-4 z-50 inline-flex items-center gap-2 rounded-full bg-gradient-to-br from-brand-400 to-brand-700 px-4 py-3 font-semibold text-white shadow-xl shadow-brand-700/40 ring-4 ring-white/50 backdrop-blur hover:-translate-y-1 hover:scale-105 hover:shadow-2xl"
      >
        {open ? <X className="size-5" /> : <MessageCircle className="size-5" />}
        <span className="hidden sm:inline">{open ? "Cerrar" : "¿Ayuda?"}</span>
      </button>
    </>
  );
}

function Bubble({ children }: { children: React.ReactNode }) {
  return <div className="w-fit max-w-[90%] animate-pop rounded-2xl rounded-bl-sm bg-white/90 px-3 py-2 text-ink shadow-sm ring-1 ring-white">{children}</div>;
}
