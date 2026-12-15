"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { SERPENT_HEAD } from "./motion/quetzal";

/**
 * Animaciones de la tienda sin librerías:
 * - Los elementos con `data-reveal` aparecen suavemente al entrar en pantalla
 *   (`data-reveal="2"` retrasa la aparición para hacer entradas escalonadas).
 * - El encabezado gana sombra al bajar (`data-scrolled`).
 * - Barra de progreso arriba al hacer scroll.
 * - `data-spotlight`: luz que sigue al cursor; `data-tilt`: inclinación 3D suave.
 * - Onda (ripple) al tocar cualquier botón.
 * - Fondo "aurora" con manchas de color detrás del efecto vidrio.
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
            const el = e.target;
            el.classList.add("is-visible");
            io.unobserve(el);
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
    const root = document.documentElement;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        header?.setAttribute("data-scrolled", window.scrollY > 8 ? "true" : "false");
        const max = root.scrollHeight - window.innerHeight;
        root.style.setProperty("--progress", max > 0 ? String(Math.min(1, window.scrollY / max)) : "0");
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  // Luz que sigue al cursor + inclinación 3D (solo con mouse; nada en pantallas táctiles)
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const onMove = (ev: PointerEvent) => {
      if (ev.pointerType !== "mouse") return;
      const target = ev.target instanceof Element ? ev.target : null;
      const spot = target?.closest<HTMLElement>("[data-spotlight]");
      if (spot) {
        const r = spot.getBoundingClientRect();
        spot.style.setProperty("--mx", `${ev.clientX - r.left}px`);
        spot.style.setProperty("--my", `${ev.clientY - r.top}px`);
      }
      const tilt = reduce ? null : target?.closest<HTMLElement>("[data-tilt]");
      if (tilt) {
        const r = tilt.getBoundingClientRect();
        const x = (ev.clientX - r.left) / r.width - 0.5;
        const y = (ev.clientY - r.top) / r.height - 0.5;
        tilt.style.setProperty("--ry", `${(x * 7).toFixed(2)}deg`);
        tilt.style.setProperty("--rx", `${(-y * 7).toFixed(2)}deg`);
      }
    };
    const onLeave = (ev: PointerEvent) => {
      const el = ev.target instanceof Element ? ev.target.closest<HTMLElement>("[data-tilt]") : null;
      if (el && !(ev.relatedTarget instanceof Node && el.contains(ev.relatedTarget))) {
        el.style.setProperty("--rx", "0deg");
        el.style.setProperty("--ry", "0deg");
      }
    };
    // Onda al tocar botones
    const onDown = (ev: PointerEvent) => {
      if (reduce) return;
      const btn = ev.target instanceof Element ? ev.target.closest<HTMLElement>("button, a.press, [data-ripple]") : null;
      if (!btn || (btn as HTMLButtonElement).disabled) return;
      const r = btn.getBoundingClientRect();
      const size = Math.max(r.width, r.height) * 2.2;
      // Capa propia recortada: no toca el overflow del botón (insignias, contadores)
      const layer = document.createElement("span");
      layer.setAttribute("aria-hidden", "true");
      layer.style.cssText = "position:absolute;inset:0;overflow:hidden;border-radius:inherit;pointer-events:none;opacity:.6";
      const dot = document.createElement("span");
      dot.className = "ripple";
      dot.style.cssText = `width:${size}px;height:${size}px;left:${ev.clientX - r.left}px;top:${ev.clientY - r.top}px`;
      if (getComputedStyle(btn).position === "static") btn.style.position = "relative";
      layer.appendChild(dot);
      btn.appendChild(layer);
      dot.addEventListener("animationend", () => layer.remove(), { once: true });
    };
    document.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerout", onLeave, { passive: true });
    document.addEventListener("pointerdown", onDown, { passive: true });
    return () => {
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerout", onLeave);
      document.removeEventListener("pointerdown", onDown);
    };
  }, []);

  return (
    <>
      <div aria-hidden className="scroll-progress" />
      <svg aria-hidden className="scroll-serpent" viewBox="-12 -10 40 20" dangerouslySetInnerHTML={{ __html: SERPENT_HEAD }} />
      <div aria-hidden className="aurora">
        <span className="-left-40 -top-40 size-[38rem] bg-cyan-pop/40" />
        <span className="-right-40 top-1/4 size-[34rem] bg-violet-pop/25 [animation-delay:-7s]" />
        <span className="bottom-[-12rem] left-1/4 size-[36rem] bg-brand-400/30 [animation-delay:-14s]" />
        <span className="right-1/4 top-[-10rem] size-[24rem] bg-sky-brand/25 [animation-duration:30s]" />
      </div>
    </>
  );
}
