import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { ReviewForm } from "@/components/reviews/ReviewForm";
import { reviewableItems } from "@/modules/reviews/repository";
import { MAX_BODY, MAX_VIDEO_MB } from "@/modules/reviews/rules";

export const metadata = { title: "Escribir reseña", robots: { index: false } };

export default async function WriteReviewPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const me = await requireUser(`/producto/${slug}/resena`);
  const product = await db.product.findUnique({ where: { slug }, select: { id: true, title: true } });
  if (!product) notFound();
  const items = await reviewableItems(me.id, product.id);

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <Link href={`/producto/${slug}#resenas`} className="text-sm text-muted hover:underline">← {product.title}</Link>
      <h1 className="mt-2 font-display text-3xl font-bold uppercase">Escribe tu reseña</h1>
      {items.length ? (
        <div className="mt-6 rounded-2xl border border-line p-5">
          <ReviewForm items={items.map((i) => ({ id: i.id, label: `Pedido ${i.order.number} · ${i.titleSnapshot}` }))} maxBody={MAX_BODY} maxVideoMb={MAX_VIDEO_MB} />
        </div>
      ) : (
        <p className="mt-6 rounded-2xl border border-dashed border-line p-6 text-muted">
          Puedes reseñar este producto cuando recibas tu pedido. Si ya lo reseñaste, ¡gracias!{" "}
          <Link href="/cuenta/pedidos" className="font-semibold text-sky-brand underline">Ver mis pedidos</Link>
        </p>
      )}
    </div>
  );
}
