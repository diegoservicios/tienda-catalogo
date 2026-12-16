import Image from "next/image";
import type { Product } from "@/modules/catalog/types";
import { CategoryIcon } from "./CategoryIcon";

/** Hosts que Next optimiza (next.config). Otras URLs pegadas a mano se muestran tal cual. */
const OPTIMIZED_HOSTS = ["http2.mlstatic.com", "res.cloudinary.com"];
const optimizable = (src: string) => src.startsWith("/media/") || OPTIMIZED_HOSTS.some((h) => src.startsWith(`https://${h}/`));

/** Foto del producto; mientras no se importen fotos (Etapa 7) muestra un ícono de la categoría */
export function ProductImage({ product, className = "", index = 0 }: { product: Product; className?: string; index?: number }) {
  const src = product.images[index];
  if (src) {
    return (
      <div data-fly-source className={`relative bg-white ${className}`}>
        <Image src={src} alt={product.title} fill sizes="(min-width:1024px) 25vw, 50vw" unoptimized={!optimizable(src)} referrerPolicy={optimizable(src) ? undefined : "no-referrer"} className="object-contain p-3" />
      </div>
    );
  }
  return (
    <div data-fly-source className={`grid place-items-center bg-gradient-to-br from-surface to-navy-50 ${className}`}>
      <div className="flex flex-col items-center gap-2 text-navy-400">
        <CategoryIcon category={product.category} className="size-16" />
        <span className="text-[11px] font-medium uppercase tracking-wider text-muted">Foto próximamente</span>
      </div>
    </div>
  );
}
