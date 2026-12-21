import { db } from "@/lib/db";
import { setMessageStatusAction } from "@/modules/admin/actions";
import { customerWhatsapp } from "@/modules/quotes/message";
import { PageTitle, Pill } from "../ui";
import { requireStaff } from "@/lib/auth";

export const metadata = { title: "Mensajes" };

export default async function MensajesPage() {
  await requireStaff();
  const messages = await db.contactMessage.findMany({ orderBy: [{ status: "desc" }, { createdAt: "desc" }], take: 100 });
  return (
    <>
      <PageTitle title="Mensajes de contacto" />
      <div className="space-y-3">
        {messages.map((m) => (
          <article key={m.id} className={`rounded-2xl border bg-white p-5 ${m.status === "NEW" ? "border-brand-500" : "border-line opacity-75"}`}>
            <header className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-semibold">{m.name} {m.status === "NEW" && <Pill tone="brand">Nuevo</Pill>}</p>
                <p className="text-sm text-muted">
                  {m.phone && (
                    <a href={`https://wa.me/${customerWhatsapp(m.phone)}`} target="_blank" rel="noopener noreferrer" className="font-medium text-brand-700 hover:underline">
                      WhatsApp {m.phone}
                    </a>
                  )}
                  {m.email && <> · <a href={`mailto:${m.email}`} className="hover:underline">{m.email}</a></>}
                  {" · "}{m.createdAt.toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" })}
                </p>
              </div>
              <form action={setMessageStatusAction}>
                <input type="hidden" name="id" value={m.id} />
                <input type="hidden" name="status" value={m.status === "NEW" ? "DONE" : "NEW"} />
                <button className="rounded-lg border border-line px-3 py-1.5 text-sm font-medium hover:bg-surface">
                  {m.status === "NEW" ? "Marcar atendido" : "Marcar como nuevo"}
                </button>
              </form>
            </header>
            <p className="mt-3 whitespace-pre-line text-sm">{m.message}</p>
          </article>
        ))}
        {messages.length === 0 && <p className="rounded-2xl border border-dashed border-line bg-white p-10 text-center text-muted">Sin mensajes.</p>}
      </div>
    </>
  );
}
