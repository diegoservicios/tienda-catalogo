import type { Metadata } from "next";
import { BookViewer } from "@/components/book/BookViewer";
import { buildChapters, paginate } from "@/modules/catalog/book";
import { loadBookItems } from "@/modules/catalog/book-data";
import { getCompany } from "@/lib/settings";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Catálogo de refacciones",
  description: "Hojea todas las refacciones que manejamos, ordenadas por aparato y por marca. Pregunta por cualquier pieza por WhatsApp.",
  openGraph: {
    title: "Catálogo de refacciones",
    description: "Refacciones por aparato y marca. Hojéalo o descárgalo en PDF.",
  },
};

export default async function CatalogoPage() {
  const [items, company] = await Promise.all([loadBookItems(), getCompany()]);
  const pages = paginate(buildChapters(items));
  return (
    <div className="mx-auto max-w-7xl px-3 py-6 sm:px-4 sm:py-8">
      <header className="mb-5 text-center">
        <h1 className="font-display text-2xl font-bold uppercase tracking-wide text-navy-900 sm:text-3xl">Catálogo de refacciones</h1>
        <p className="mt-1 text-sm text-muted">Desliza o usa las flechas para pasar las páginas. {items.length} piezas.</p>
      </header>
      <BookViewer pages={pages} company={company.name} whatsapp={company.whatsapp} pdfHref="/catalogo/pdf" />
    </div>
  );
}
