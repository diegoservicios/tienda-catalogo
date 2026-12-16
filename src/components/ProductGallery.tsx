"use client";

import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Product } from "@/modules/catalog/types";
import { ProductImage } from "./ProductImage";

/** Galería del producto: foto grande con flechas y deslizar con el dedo; las miniaturas cambian la foto. */
export function ProductGallery({ product }: { product: Product }) {
  const [index, setIndex] = useState(0);
  const touchX = useRef<number | null>(null);
  const total = product.images.length;
  const go = (i: number) => total && setIndex(((i % total) + total) % total);

  return (
    <div className="space-y-3">
      <div
        className="glass animate-pop relative rounded-[2rem] p-2"
        onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touchX.current == null) return;
          const dx = e.changedTouches[0].clientX - touchX.current;
          touchX.current = null;
          if (Math.abs(dx) > 40) go(index + (dx < 0 ? 1 : -1));
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") go(index + 1);
          if (e.key === "ArrowLeft") go(index - 1);
        }}
      >
        <ProductImage key={index} product={product} index={index} className="aspect-square rounded-3xl bg-white" />
        {total > 1 && (
          <>
            <button
              type="button"
              onClick={() => go(index - 1)}
              aria-label="Foto anterior"
              className="absolute left-4 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-ink shadow-md transition hover:bg-white"
            >
              <ChevronLeft className="size-5" />
            </button>
            <button
              type="button"
              onClick={() => go(index + 1)}
              aria-label="Foto siguiente"
              className="absolute right-4 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-ink shadow-md transition hover:bg-white"
            >
              <ChevronRight className="size-5" />
            </button>
            <span className="absolute bottom-4 right-4 rounded-full bg-ink/70 px-2.5 py-0.5 text-xs font-medium text-white tabular-nums">
              {index + 1} / {total}
            </span>
          </>
        )}
      </div>
      {total > 1 && (
        <div className="grid grid-cols-5 gap-2">
          {product.images.map((src, i) => (
            <button
              key={src + i}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`Ver foto ${i + 1}`}
              aria-current={i === index}
              className={`glass aspect-square overflow-hidden rounded-xl bg-white p-1 transition duration-300 hover:-translate-y-0.5 hover:scale-105 ${i === index ? "ring-2 ring-brand-500" : "opacity-80 hover:opacity-100"}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" className="size-full object-contain" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
