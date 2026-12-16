import Link from "next/link";
import type { Metadata } from "next";
import { Wrench } from "lucide-react";
import { db } from "@/lib/db";
import { CATEGORIES } from "@/modules/catalog/categories";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Guías de reparación",
  description: "Guías sencillas para encontrar la falla de tu lavadora, refrigerador, estufa o microondas y la refacción que necesitas.",
  alternates: { canonical: "/guias" },
};

export default async function GuiasPage() {
  const guides = await db.repairGuide.findMany({ where: { published: true }, orderBy: { updatedAt: "desc" } });
  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="font-display text-4xl font-bold uppercase">Guías de reparación</h1>
      <p className="mt-2 max-w-2xl text-muted">Encuentra qué pieza revisar según la falla de tu aparato. Si tienes dudas, escríbenos y te ayudamos a identificar tu refacción.</p>
      {guides.length === 0 ? (
        <p className="mt-8 rounded-2xl border border-dashed border-line p-10 text-center text-muted">Muy pronto publicaremos guías aquí.</p>
      ) : (
        <ul className="mt-8 grid gap-4 sm:grid-cols-2">
          {guides.map((g) => (
            <li key={g.id}>
              <Link href={`/guias/${g.slug}`} className="glass block h-full rounded-2xl p-5 transition hover:-translate-y-0.5 hover:shadow-xl">
                <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-sky-brand">
                  <Wrench className="size-4" aria-hidden /> {CATEGORIES.find((c) => c.slug === g.category)?.name ?? "Guía"}
                </p>
                <h2 className="mt-2 text-lg font-bold leading-snug">{g.title}</h2>
                <p className="mt-1 text-sm text-muted">{g.summary}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
