"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Heart } from "lucide-react";
import { toggleFavoriteAction } from "@/modules/account/extras-actions";

export function FavoriteButton({ productId, initial, slug }: { productId: string; initial: boolean; slug: string }) {
  const [fav, setFav] = useState(initial);
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <button
      type="button"
      aria-pressed={fav}
      disabled={pending}
      onClick={() =>
        start(async () => {
          const r = await toggleFavoriteAction(productId);
          if (r.login) router.push(`/ingresar?next=${encodeURIComponent(`/producto/${slug}`)}`);
          else if (r.favorite != null) setFav(r.favorite);
        })
      }
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium transition ${fav ? "border-rose-300 bg-rose-50 text-rose-600" : "border-line bg-white/80 hover:border-rose-300"}`}
    >
      <Heart className={`size-4 ${fav ? "fill-current" : ""}`} aria-hidden />
      {fav ? "En mis favoritos" : "Guardar en favoritos"}
    </button>
  );
}
