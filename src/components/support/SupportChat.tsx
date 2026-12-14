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
          className="fixed bottom-20 right-4 z-50 flex max-h-[min(36rem,75vh)] w-[min(23rem,calc(100vw-2rem))] origin-bottom-right animate-fade-up flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-2xl shadow-navy-900/25"
        >
          <div className="flex items-center justify-between bg-gradient-to-r from-navy-900 to-navy-700 px-4 py-3 text-white">
            <div>
              <p className="font-display text-lg font-bold uppercase leading-tight">¿En qué te ayudamos?</p>
              <p className="text-xs text-white/85">Respuestas al instante · Para lo demás, WhatsApp</p>
            </div>
            <button onClick={() => setOpen(false)} aria-label="Cerrar ayuda" className="rounded-full p-1 hover:bg-white/15">
              <X className="size-5" />
            </button>
          </div>

          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto bg-surface p-3 text-sm" aria-live="polite">
            <Bubble>
              Hola 👋 Elige un tema o escribe tu pregunta. También puedes escribir el <strong>número de parte</strong> o el nombre de la pieza.
            </Bubble>
            <div className="flex flex-wrap gap-1.5">
              {TOPICS.map((t) => (
                <button
                  key={t.id}
                  onClick={() => pickTopic(t.id, t.label)}
                  className="rounded-full border border-brand-500/40 bg-white px-3 py-1 text-xs font-medium text-brand-700 hover:bg-brand-50"
                >
                  {t.label}
                </button>
              ))}
            </div>

            {msgs.map((m, i) =>
              m.from === "user" ? (
                <p key={i} className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-brand-500 px-3 py-2 text-white">
                  {m.text}
                </p>
              ) : (
                <Bubble key={i}>
                  <p>{m.text}</p>
                  {m.products && (
                    <ul className="mt-2 space-y-1.5">
                      {m.products.map((p) => (
                        <li key={p.slug}>
                          <Link href={`/producto/${p.slug}`} onClick={() => setOpen(false)} className="block rounded-lg border border-line p-2 hover:border-brand-500">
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

          <form onSubmit={onSubmit} className="flex gap-2 border-t border-line p-2">
            <label htmlFor="support-q" className="sr-only">Escribe tu pregunta</label>
            <input
              id="support-q"
              ref={inputRef}
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={200}
              placeholder="Escribe tu pregunta o número de parte"
              className="min-w-0 flex-1 rounded-lg border border-line px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
            />
            <button disabled={!text.trim()} aria-label="Enviar" className="rounded-lg bg-brand-500 px-3 text-white hover:bg-brand-600 disabled:opacity-50">
              <Send className="size-4" />
            </button>
          </form>
        </div>
      )}

      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={open ? "Cerrar ayuda" : "Abrir ayuda"}
        className="fixed bottom-4 right-4 z-50 inline-flex items-center gap-2 rounded-full bg-brand-600 px-4 py-3 font-semibold text-white shadow-lg shadow-brand-700/30 hover:-translate-y-0.5 hover:bg-brand-700 hover:shadow-xl"
      >
        {open ? <X className="size-5" /> : <MessageCircle className="size-5" />}
        <span className="hidden sm:inline">{open ? "Cerrar" : "¿Ayuda?"}</span>
      </button>
    </>
  );
}

function Bubble({ children }: { children: React.ReactNode }) {
  return <div className="w-fit max-w-[90%] rounded-2xl rounded-bl-sm bg-white px-3 py-2 text-ink shadow-sm">{children}</div>;
}
