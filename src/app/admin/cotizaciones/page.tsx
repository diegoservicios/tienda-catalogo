import { MessageCircle } from "lucide-react";
import { db } from "@/lib/db";
import { formatMXN } from "@/lib/format";
import { setQuoteStatusAction } from "@/modules/admin/actions";
import { customerWhatsapp, formatFolio, whatsappUrl } from "@/modules/quotes/message";
import { adminQuoteQueries } from "@/modules/quotes/admin-list";
import { QUOTE_STATUSES, QUOTE_STATUS_LABEL, parseQuoteStatus } from "@/modules/quotes/schema";
import { PageTitle, Pill } from "../ui";
import { requireStaff } from "@/lib/auth";

export const metadata = { title: "Cotizaciones" };

const TONE = { NEW: "brand", ANSWERED: "sky", WON: "brand", LOST: "muted" } as const;

export default async function CotizacionesPage() {
  await requireStaff();
  // Todas las nuevas primero (sin límite), luego las 100 atendidas más recientes
  const { newQuotes, otherQuotes } = adminQuoteQueries(100);
  const [fresh, rest] = await Promise.all([
    db.quoteRequest.findMany({ ...newQuotes, include: { items: true } }),
    db.quoteRequest.findMany({ ...otherQuotes, include: { items: true } }),
  ]);
  const quotes = [...fresh, ...rest];

  return (
    <>
      <PageTitle title="Cotizaciones" />
      <div className="space-y-3">
        {quotes.map((q) => {
          const folio = formatFolio(q.number);
          const status = parseQuoteStatus(q.status) ?? "NEW";
          const reply = whatsappUrl(customerWhatsapp(q.phone), `Hola ${q.name}, sobre tu cotización ${folio}: `);
          return (
            <article key={q.id} className={`rounded-2xl border bg-white p-5 ${status === "NEW" ? "border-brand-500" : "border-line"}`}>
              <header className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">
                    {folio} · {q.name} <Pill tone={TONE[status]}>{QUOTE_STATUS_LABEL[status]}</Pill>
                  </p>
                  <p className="text-sm text-muted">
                    Tel. {q.phone}
                    {q.appliance && <> · Aparato: {q.appliance}</>}
                    {q.postalCode && <> · C.P. {q.postalCode}</>}
                    {" · "}
                    {q.createdAt.toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" })}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <a href={reply} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-lg bg-[#25D366] px-3 py-1.5 text-sm font-semibold text-white hover:brightness-95">
                    <MessageCircle className="size-4" aria-hidden /> Responder por WhatsApp
                  </a>
                  <form action={setQuoteStatusAction} className="flex items-center gap-1">
                    <input type="hidden" name="id" value={q.id} />
                    <label className="sr-only" htmlFor={`st-${q.id}`}>Estado</label>
                    <select id={`st-${q.id}`} name="status" defaultValue={status} className="rounded-lg border border-line px-2 py-1.5 text-sm">
                      {QUOTE_STATUSES.map((s) => <option key={s} value={s}>{QUOTE_STATUS_LABEL[s]}</option>)}
                    </select>
                    <button className="rounded-lg border border-line px-3 py-1.5 text-sm font-medium hover:bg-surface">Guardar</button>
                  </form>
                </div>
              </header>
              <table className="mt-3 w-full text-sm">
                <tbody className="divide-y divide-line">
                  {q.items.map((i) => (
                    <tr key={i.id}>
                      <td className="py-1.5 pr-2 tabular-nums">{i.qty} ×</td>
                      <td className="py-1.5 pr-2">{i.title} <span className="text-muted">· {i.sku}</span></td>
                      <td className="py-1.5 text-right tabular-nums">{formatMXN(Number(i.price) * i.qty)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="font-bold">
                    <td colSpan={2} className="pt-2">Total aprox.</td>
                    <td className="pt-2 text-right tabular-nums">{formatMXN(Number(q.total))}</td>
                  </tr>
                </tfoot>
              </table>
              {q.notes && <p className="mt-3 whitespace-pre-line rounded-lg bg-surface p-3 text-sm">{q.notes}</p>}
            </article>
          );
        })}
        {quotes.length === 0 && <p className="rounded-2xl border border-dashed border-line bg-white p-10 text-center text-muted">Sin cotizaciones.</p>}
      </div>
    </>
  );
}
