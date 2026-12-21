import Link from "next/link";
import { db } from "@/lib/db";
import { ActionForm, Submit } from "@/components/forms";
import { Stars } from "@/components/reviews/Stars";
import { importMeliReviewsAction, toggleReviewAction } from "@/modules/reviews/admin-actions";
import { SOURCE_LABEL } from "@/modules/reviews/rules";
import { cloudinaryReady } from "@/lib/storage";
import type { ReviewSource } from "@/generated/prisma/client";
import { Card, PageTitle, Pill } from "../ui";
import { ImportAe } from "./ImportAe";
import { requireStaff } from "@/lib/auth";

export const metadata = { title: "Reseñas" };

const FILTERS: { key: string; label: string; source?: ReviewSource; hidden?: boolean; video?: boolean }[] = [
  { key: "", label: "Todas" },
  { key: "tienda", label: "Tienda", source: "STORE" },
  { key: "ml", label: "Mercado Libre", source: "MERCADOLIBRE" },
  { key: "ae", label: "AliExpress", source: "ALIEXPRESS" },
  { key: "video", label: "Con video", video: true },
  { key: "ocultas", label: "Ocultas", hidden: true },
];

export default async function ResenasPage({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  await requireStaff();
  const key = (await searchParams).f ?? "";
  const f = FILTERS.find((x) => x.key === key) ?? FILTERS[0];
  const [reviews, counts] = await Promise.all([
    db.review.findMany({
      where: { ...(f.source ? { source: f.source } : {}), ...(f.video ? { videoUrl: { not: null } } : {}), ...(f.hidden ? { hidden: true } : {}) },
      include: { product: { select: { title: true, slug: true } } },
      orderBy: { createdAt: "desc" },
      take: 200,
    }),
    db.review.groupBy({ by: ["source"], _count: true }),
  ]);
  const count = (s: ReviewSource) => counts.find((c) => c.source === s)?._count ?? 0;

  return (
    <>
      <PageTitle title="Reseñas" />
      {!cloudinaryReady() && (
        <p className="mb-4 rounded-lg bg-alert-50 px-3 py-2 text-sm text-alert">
          Falta conectar Cloudinary (variable CLOUDINARY_URL): sin eso los clientes pueden dejar reseña, pero sin video.
        </p>
      )}
      <div className="mb-6 grid gap-4 lg:grid-cols-2">
        <Card title={`Mercado Libre (${count("MERCADOLIBRE")})`}>
          <p className="mb-3 text-sm text-muted">Trae las opiniones de tus publicaciones vinculadas a productos de la tienda. Puedes repetirlo: no se duplican.</p>
          <ActionForm action={importMeliReviewsAction} className="space-y-2"><Submit>Traer reseñas de Mercado Libre</Submit></ActionForm>
        </Card>
        <Card title={`AliExpress (${count("ALIEXPRESS")})`}>
          <ImportAe />
        </Card>
      </div>

      <Card>
        <p className="mb-3 text-sm text-muted">
          Las reseñas de tus clientes ({count("STORE")}) se publican solas en cuanto las envían. Aquí puedes ocultar una (por ejemplo, si trae groserías o datos personales).
        </p>
        <nav className="mb-4 flex flex-wrap gap-2 text-sm">
          {FILTERS.map((x) => (
            <Link key={x.key} href={x.key ? `/admin/resenas?f=${x.key}` : "/admin/resenas"} className={`rounded-lg px-3 py-1.5 font-medium ${x.key === f.key ? "bg-brand-500 text-white" : "bg-surface hover:bg-brand-50"}`}>
              {x.label}
            </Link>
          ))}
        </nav>
        <ul className="divide-y divide-line">
          {reviews.map((r) => (
            <li key={r.id} className={`flex flex-wrap items-start justify-between gap-3 py-3 ${r.hidden ? "opacity-60" : ""}`}>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <Stars value={r.rating} />
                  <strong>{r.authorName}</strong>
                  <Pill tone={r.source === "STORE" ? "brand" : "muted"}>{SOURCE_LABEL[r.source]}</Pill>
                  {r.videoUrl && <Pill tone="sky">Video</Pill>}
                  {r.hidden && <Pill tone="alert">Oculta</Pill>}
                  <span className="text-xs text-muted">{r.reviewedAt.toLocaleDateString("es-MX")}</span>
                </div>
                <Link href={`/producto/${r.product.slug}#resenas`} target="_blank" className="text-xs text-sky-brand hover:underline">{r.product.title}</Link>
                {r.body && <p className="mt-1 line-clamp-3 text-sm">{r.body}</p>}
                {r.videoUrl && <a href={r.videoUrl} target="_blank" rel="noreferrer" className="text-xs text-sky-brand underline">Ver video</a>}
              </div>
              <ActionForm action={toggleReviewAction} className="flex flex-col items-end gap-1">
                <input type="hidden" name="id" value={r.id} />
                <Submit className={`!px-3 !py-1.5 text-sm ${r.hidden ? "" : "!bg-white !text-alert ring-1 ring-alert hover:!bg-alert-50"}`}>{r.hidden ? "Mostrar" : "Ocultar"}</Submit>
              </ActionForm>
            </li>
          ))}
          {!reviews.length && <li className="py-3 text-sm text-muted">No hay reseñas con este filtro.</li>}
        </ul>
      </Card>
    </>
  );
}
