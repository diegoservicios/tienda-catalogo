import Link from "next/link";
import { BadgeCheck, PenLine, Video } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { listReviews, reviewableItems, reviewSummary } from "@/modules/reviews/repository";
import { posterFor, PUBLIC_SOURCE_LABEL, publicAuthor } from "@/modules/reviews/rules";
import { Stars } from "./Stars";

const date = (d: Date) => d.toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" });

export async function ReviewsSection({ productId, slug, page, videoOnly, thanks }: { productId: string; slug: string; page: number; videoOnly: boolean; thanks: boolean }) {
  const me = await getCurrentUser();
  const [summary, list, mine] = await Promise.all([
    reviewSummary(productId),
    listReviews(productId, { page, videoOnly }),
    me ? reviewableItems(me.id, productId) : Promise.resolve([]),
  ]);
  const href = (p: number, v = videoOnly) => `/producto/${slug}?${new URLSearchParams({ ...(p > 1 ? { resenas: String(p) } : {}), ...(v ? { video: "1" } : {}) })}#resenas`;

  return (
    <section id="resenas" className="mt-14 scroll-mt-40">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="font-display text-2xl font-bold uppercase">Reseñas</h2>
        {mine.length > 0 && (
          <Link href={`/producto/${slug}/resena`} className="inline-flex items-center gap-2 rounded-lg bg-brand-500 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-600">
            <PenLine className="size-4" /> Escribir reseña
          </Link>
        )}
      </div>
      {thanks && <p role="status" className="mt-3 rounded-lg bg-brand-50 px-3 py-2 text-sm text-brand-700">¡Gracias! Tu reseña ya está publicada.</p>}

      {summary.count === 0 ? (
        <p className="mt-3 text-muted">Aún no hay reseñas de este producto.{mine.length ? "" : " Las publican clientes que ya lo recibieron."}</p>
      ) : (
        <div className="mt-5 grid gap-8 lg:grid-cols-[280px_1fr]">
          <div className="h-fit rounded-2xl border border-line p-5">
            <p className="text-4xl font-bold tabular-nums">{summary.avg?.toFixed(1)}</p>
            <Stars value={summary.avg ?? 0} size="size-5" />
            <p className="mt-1 text-sm text-muted">{summary.count} reseña{summary.count === 1 ? "" : "s"}</p>
            <ul className="mt-4 space-y-1 text-sm">
              {([5, 4, 3, 2, 1] as const).map((s) => (
                <li key={s} className="flex items-center gap-2">
                  <span className="w-3 tabular-nums">{s}</span>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-line">
                    <span className="block h-full bg-amber-400" style={{ width: `${(summary.byStar[s] / summary.count) * 100}%` }} />
                  </span>
                  <span className="w-6 text-right tabular-nums text-muted">{summary.byStar[s]}</span>
                </li>
              ))}
            </ul>
            {summary.withVideo > 0 && (
              <Link href={href(1, !videoOnly)} className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-sky-brand hover:underline">
                <Video className="size-4" /> {videoOnly ? "Ver todas" : `Sólo con video (${summary.withVideo})`}
              </Link>
            )}
          </div>

          <div>
            <ul className="divide-y divide-line">
              {list.items.map((r) => (
                <li key={r.id} className="py-4 first:pt-0">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <Stars value={r.rating} label={`${r.rating} de 5 estrellas`} />
                    <span className="text-sm font-semibold">{publicAuthor(r.authorName)}</span>
                    <span className="text-xs text-muted">{date(r.reviewedAt)}</span>
                    <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium ${r.source === "STORE" ? "bg-brand-50 text-brand-700" : "bg-surface text-muted"}`}>
                      {r.source === "STORE" && <BadgeCheck className="size-3.5" />}
                      {PUBLIC_SOURCE_LABEL[r.source]}
                    </span>
                  </div>
                  {r.body && <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink/90">{r.body}</p>}
                  {r.videoUrl && (
                    <video controls preload="none" playsInline poster={posterFor(r.videoUrl)} className="mt-3 aspect-video w-full max-w-md rounded-xl bg-ink/5">
                      <source src={r.videoUrl} />
                    </video>
                  )}
                </li>
              ))}
            </ul>
            {list.pages > 1 && (
              <nav className="mt-4 flex items-center gap-3 text-sm" aria-label="Páginas de reseñas">
                {list.page > 1 && <Link href={href(list.page - 1)} className="font-semibold text-sky-brand hover:underline">← Anteriores</Link>}
                <span className="text-muted">Página {list.page} de {list.pages}</span>
                {list.page < list.pages && <Link href={href(list.page + 1)} className="font-semibold text-sky-brand hover:underline">Siguientes →</Link>}
              </nav>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
