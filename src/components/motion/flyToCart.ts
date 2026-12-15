import { BRAND_CORAL, BRAND_GREEN, BRAND_GREEN_LIGHT, BRAND_RED, SERPENT_HEAD, featherSvg, handSvg } from "./quetzal";

type Target = "cart" | "quote";

const SVG_NS = "http://www.w3.org/2000/svg";
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** Ícono del carrito/cotización que se ve en pantalla (escritorio o móvil) */
function findTarget(kind: Target): HTMLElement | null {
  for (const el of document.querySelectorAll<HTMLElement>(`[data-fly-target="${kind}"]`)) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return el;
  }
  return null;
}

/** Sacude el ícono de destino al recibir la pieza */
function bump(el: HTMLElement) {
  el.animate(
    [{ transform: "scale(1)" }, { transform: "scale(1.25) rotate(-8deg)" }, { transform: "scale(0.95) rotate(4deg)" }, { transform: "scale(1)" }],
    { duration: 600, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
  );
}

function spawnFeather(layer: HTMLElement, x: number, y: number, opts: { angle?: number; distance?: number; size?: number; color?: string } = {}) {
  const size = opts.size ?? 14 + Math.random() * 10;
  const color = opts.color ?? (Math.random() < 0.65 ? BRAND_RED : Math.random() < 0.5 ? BRAND_CORAL : BRAND_GREEN_LIGHT);
  const f = document.createElement("div");
  f.innerHTML = featherSvg(color);
  f.style.cssText = `position:fixed;left:${x - size / 2}px;top:${y - size / 2}px;width:${size}px;height:${size}px;pointer-events:none`;
  layer.appendChild(f);
  const angle = opts.angle ?? Math.PI / 2 + (Math.random() - 0.5) * 1.6; // por defecto, cae
  const dist = opts.distance ?? 40 + Math.random() * 50;
  const dx = Math.cos(angle) * dist;
  const dy = Math.sin(angle) * dist;
  const spin = (Math.random() - 0.5) * 540;
  const a = f.animate(
    [
      { transform: "translate(0,0) rotate(0deg) scale(0.4)", opacity: 0 },
      { transform: `translate(${dx * 0.3}px,${dy * 0.3}px) rotate(${spin * 0.3}deg) scale(1)`, opacity: 1, offset: 0.2 },
      { transform: `translate(${dx}px,${dy}px) rotate(${spin}deg) scale(0.7)`, opacity: 0 },
    ],
    { duration: 900 + Math.random() * 500, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "forwards" },
  );
  a.onfinish = () => f.remove();
}

/** La mano del logo aparece bajo el ícono y "atrapa" la pieza */
function handCatch(layer: HTMLElement, r: DOMRect) {
  const w = 56;
  const h = (w * 48) / 72;
  const hand = document.createElement("div");
  hand.innerHTML = handSvg();
  hand.style.cssText = `position:fixed;left:${r.left + r.width / 2 - w + 8}px;top:${r.bottom - 6}px;width:${w}px;height:${h}px;pointer-events:none;transform-origin:100% 0;filter:drop-shadow(0 6px 10px rgb(14 34 65 / .25))`;
  layer.appendChild(hand);
  const a = hand.animate(
    [
      { transform: "translate(-24px, 12px) rotate(-18deg) scale(0.6)", opacity: 0 },
      { transform: "translate(0,0) rotate(0deg) scale(1)", opacity: 1, offset: 0.3 },
      { transform: "translate(2px,-2px) rotate(6deg) scale(1, 0.82)", opacity: 1, offset: 0.55 },
      { transform: "translate(0,0) rotate(0deg) scale(1)", opacity: 1, offset: 0.75 },
      { transform: "translate(-10px, 10px) rotate(-10deg) scale(0.8)", opacity: 0 },
    ],
    { duration: 1100, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "forwards" },
  );
  a.onfinish = () => hand.remove();
}

/**
 * La pieza "vuela" al carrito llevada por una serpiente emplumada (Quetzalcóatl):
 * el cuerpo verde serpentea por una curva, va soltando plumas rojas y, al llegar,
 * la mano del logo la atrapa. Con "reducir movimiento" solo se sacude el ícono.
 */
export function flyToCart(from: Element, kind: Target = "cart") {
  if (typeof window === "undefined") return;
  const target = findTarget(kind);
  if (!target) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    bump(target);
    return;
  }

  const root = from.closest("article, [data-fly-root]");
  const source = root?.querySelector<HTMLElement>("[data-fly-source]") ?? (from as HTMLElement);
  const sr = source.getBoundingClientRect();
  const tr = target.getBoundingClientRect();
  const sx = sr.left + sr.width / 2;
  const sy = sr.top + sr.height / 2;
  const ex = tr.left + tr.width / 2;
  const ey = tr.top + tr.height / 2;

  // Capa encima de todo, sin bloquear clics
  const layer = document.createElement("div");
  layer.setAttribute("aria-hidden", "true");
  layer.style.cssText = "position:fixed;inset:0;z-index:100;pointer-events:none;overflow:hidden";
  document.body.appendChild(layer);

  // Curva con un "columpio" lateral para que parezca que serpentea
  const dx = ex - sx;
  const dy = ey - sy;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const sway = Math.min(160, len * 0.35);
  const c1x = sx + dx * 0.3 + nx * sway;
  const clampY = (y: number) => Math.max(24, Math.min(window.innerHeight - 24, y));
  const c1y = clampY(sy + dy * 0.3 + ny * sway - 80);
  const c2x = sx + dx * 0.7 - nx * sway;
  const c2y = clampY(sy + dy * 0.7 - ny * sway - 60);
  const d = `M${sx} ${sy} C${c1x} ${c1y} ${c2x} ${c2y} ${ex} ${ey}`;

  const gid = `qz-body-${Math.random().toString(36).slice(2, 8)}`;
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("width", "100%");
  svg.setAttribute("height", "100%");
  svg.style.cssText = "position:absolute;inset:0;overflow:visible";
  svg.innerHTML = `
    <defs>
      <linearGradient id="${gid}" gradientUnits="userSpaceOnUse" x1="${sx}" y1="${sy}" x2="${ex}" y2="${ey}">
        <stop offset="0" stop-color="${BRAND_GREEN_LIGHT}"/><stop offset="1" stop-color="${BRAND_GREEN}"/>
      </linearGradient>
    </defs>
    <path class="qz-body" d="${d}" fill="none" stroke="url(#${gid})" stroke-width="10" stroke-linecap="round"/>
    <path class="qz-scales" d="${d}" fill="none" stroke="${BRAND_RED}" stroke-width="3" stroke-linecap="round"/>
    <g class="qz-head">${SERPENT_HEAD}</g>`;
  layer.appendChild(svg);

  const body = svg.querySelector<SVGPathElement>(".qz-body")!;
  const scales = svg.querySelector<SVGPathElement>(".qz-scales")!;
  const head = svg.querySelector<SVGGElement>(".qz-head")!;
  const total = body.getTotalLength();
  const bodyLen = Math.min(240, total * 0.5);
  body.style.strokeDasharray = `${bodyLen} ${total + bodyLen * 2}`;
  // Escamas rojas: puntos sobre el lomo, en el mismo tramo que el cuerpo
  const scaleDash = Array.from({ length: Math.ceil(bodyLen / 16) }, () => "2 14").join(" ");
  // Número par de valores: si fuera impar, el navegador repite la lista y el hueco largo se vuelve raya
  scales.style.strokeDasharray = `${scaleDash} 0 ${total + bodyLen * 2}`;

  // La pieza, en una burbuja de vidrio que la serpiente lleva en la boca
  const bubble = document.createElement("div");
  const size = 58;
  bubble.className = "glass-strong";
  bubble.style.cssText = `position:fixed;left:0;top:0;width:${size}px;height:${size}px;border-radius:9999px;overflow:hidden;display:grid;place-items:center;pointer-events:none;will-change:transform`;
  const clone = source.cloneNode(true) as HTMLElement;
  clone.removeAttribute("data-fly-source");
  clone.style.cssText = `width:${sr.width}px;height:${sr.height}px;transform:scale(${(size * 0.9) / Math.max(sr.width, sr.height, 1)});flex:none;border-radius:0`;
  bubble.appendChild(clone);
  layer.appendChild(bubble);

  const DURATION = Math.min(1500, 850 + len * 0.6);
  const t0 = performance.now();
  let lastFeather = 0;

  const frame = (now: number) => {
    const t = Math.min(1, (now - t0) / DURATION);
    const k = easeInOut(t);
    // El frente del cuerpo avanza por la curva; al llegar, la cola entra al carrito
    const front = k * (total + bodyLen);
    const headDist = Math.min(total, front);
    const p = body.getPointAtLength(headDist);
    const q = body.getPointAtLength(Math.max(0, headDist - 2));
    const angle = (Math.atan2(p.y - q.y, p.x - q.x) * 180) / Math.PI || 0;
    const offset = bodyLen - front;
    body.style.strokeDashoffset = String(offset);
    scales.style.strokeDashoffset = String(offset);
    const headScale = front <= total ? 1.6 : Math.max(0, 1.6 * (1 - (front - total) / (bodyLen * 0.35)));
    head.setAttribute("transform", `translate(${p.x} ${p.y}) rotate(${angle}) scale(${headScale})`);

    // Burbuja justo delante de la boca, cada vez más chica
    const rad = (angle * Math.PI) / 180;
    const bx = p.x + Math.cos(rad) * 34;
    const by = p.y + Math.sin(rad) * 34;
    const s = t < 0.12 ? 0.5 + (t / 0.12) * 0.7 : 1.2 - k * 0.75;
    bubble.style.transform = `translate(${bx - size / 2}px, ${by - size / 2}px) scale(${s}) rotate(${Math.sin(t * Math.PI * 4) * 8}deg)`;
    bubble.style.opacity = front > total ? String(Math.max(0, 1 - (front - total) / (bodyLen * 0.25))) : "1";

    // Suelta plumas mientras viaja
    if (now - lastFeather > 70 && t < 0.9) {
      lastFeather = now;
      spawnFeather(layer, p.x, p.y);
    }

    if (t < 1) {
      requestAnimationFrame(frame);
    } else {
      bump(target);
      handCatch(layer, tr);
      for (let i = 0; i < 10; i++) {
        spawnFeather(layer, ex, ey, { angle: (i / 10) * Math.PI * 2, distance: 34 + Math.random() * 26, size: 12 + Math.random() * 8 });
      }
      svg.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: "forwards" });
      bubble.remove();
      window.setTimeout(() => layer.remove(), 1600);
    }
  };
  requestAnimationFrame(frame);
}
