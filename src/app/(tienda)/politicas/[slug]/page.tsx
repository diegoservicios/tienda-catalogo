import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getPolicy, POLICY_PAGES } from "@/lib/settings";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  return { title: POLICY_PAGES.find((p) => p.slug === slug)?.title };
}

export default async function PoliticaPage({ params }: { params: Params }) {
  const { slug } = await params;
  const page = POLICY_PAGES.find((p) => p.slug === slug);
  if (!page) notFound();
  const body = await getPolicy(slug);
  return (
    <article className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="font-display text-4xl font-bold uppercase">{page.title}</h1>
      {body ? (
        <div className="mt-6 whitespace-pre-line leading-relaxed text-ink/90">{body}</div>
      ) : (
        <div className="mt-6 rounded-xl border border-dashed border-line p-6 text-muted">
          Contenido pendiente. Se redacta con información real de la empresa desde el panel (Configuración).
        </div>
      )}
    </article>
  );
}
