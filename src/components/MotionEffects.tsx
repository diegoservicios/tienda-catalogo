"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * Animaciones de la tienda sin librerías:
 * - Los elementos con `data-reveal` aparecen suavemente al entrar en pantalla
 *   (`data-reveal="2"` retrasa la aparición para hacer entradas escalonadas).
 * - El encabezado gana sombra al bajar (`data-scrolled`).
 * Sin JavaScript todo se ve normal: solo se ocultan si este script ya corre.
 */
export function MotionEffects() {
  const pathname = usePathname();

  useEffect(() => {
    const root = document.documentElement;
    if (!("IntersectionObserver" in window)) return;
    root.classList.add("reveal-on");

    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add("is-visible");
            io.unobserve(e.target);
          }
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
    );

    const watch = (el: Element) => {
      if (el.classList.contains("is-visible")) return;
      const i = el.getAttribute("data-reveal");
      if (i && /^\d+$/.test(i)) (el as HTMLElement).style.setProperty("--reveal-i", i);
      io.observe(el);
    };
    document.querySelectorAll("[data-reveal]").forEach(watch);

    // Contenido que llega después (filtros, carga en streaming)
    const mo = new MutationObserver((muts) => {
      for (const m of muts)
        m.addedNodes.forEach((n) => {
          if (!(n instanceof Element)) return;
          if (n.hasAttribute("data-reveal")) watch(n);
          n.querySelectorAll?.("[data-reveal]").forEach(watch);
        });
    });
    mo.observe(document.body, { childList: true, subtree: true });

    return () => {
      io.disconnect();
      mo.disconnect();
    };
  }, [pathname]);

  useEffect(() => {
    const header = document.querySelector("header");
    if (!header) return;
    const onScroll = () => header.setAttribute("data-scrolled", window.scrollY > 8 ? "true" : "false");
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return null;
}
