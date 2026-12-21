import Link from "next/link";
import { db } from "@/lib/db";
import { Card, PageTitle, Pill } from "../ui";
import { GuideForm } from "./GuideForm";
import { requireStaff } from "@/lib/auth";

export const metadata = { title: "Guías de reparación" };

export default async function GuiasAdmin() {
  await requireStaff();
  const guides = await db.repairGuide.findMany({ orderBy: { updatedAt: "desc" } });
  return (
    <>
      <PageTitle title="Guías de reparación">
        <Link href="/guias" target="_blank" className="text-sm font-semibold text-sky-brand hover:underline">Ver en la tienda ↗</Link>
      </PageTitle>
      <p className="mb-6 max-w-3xl text-sm text-muted">
        Artículos sencillos del tipo “Mi lavadora no centrifuga: qué pieza revisar”. Atraen visitas gratis desde Google y llevan al cliente directo a la pieza.
        Escríbelas con tus palabras y tu experiencia: eso es lo que Google premia.
      </p>
      <div className="grid gap-6 lg:grid-cols-[1fr_1.3fr]">
        <Card title={`Guías (${guides.length})`} className="h-fit">
          {guides.length === 0 ? (
            <p className="text-sm text-muted">Aún no hay guías.</p>
          ) : (
            <ul className="divide-y divide-line text-sm">
              {guides.map((g) => (
                <li key={g.id} className="flex items-center justify-between gap-3 py-2">
                  <Link href={`/admin/guias/${g.id}`} className="min-w-0 truncate font-medium hover:underline">{g.title}</Link>
                  <Pill tone={g.published ? "brand" : "muted"}>{g.published ? "Publicada" : "Borrador"}</Pill>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Nueva guía"><GuideForm /></Card>
      </div>
    </>
  );
}
