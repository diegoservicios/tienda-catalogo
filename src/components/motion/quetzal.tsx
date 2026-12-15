/**
 * Dibujos inspirados en el logotipo: la mano verde y las plumas rojas de Quetzalcóatl
 * (la serpiente emplumada). Los trazos están aquí una sola vez y se usan tanto en
 * componentes de React como en la animación de "volar al carrito" (como texto SVG).
 */

export const BRAND_GREEN = "#1fa34a";
export const BRAND_GREEN_LIGHT = "#3fc26c";
export const BRAND_RED = "#e1251b";
export const BRAND_CORAL = "#ff6b5a";

/** Mano con la palma hacia abajo y los dedos hacia la derecha, como en el logo */
const HAND_PATH =
  "M4 30 C8 22 14 16 24 13 C32 10 40 10 50 10 L62 10 C66 10 67 15 63 16 L46 17 L64 18 C68 18.5 68 24 64 24.5 L46 25 L60 26 C64 26.5 63.5 31.5 60 32 L44 32.5 L54 33.5 C57 34 56.5 38.5 53 38.5 L34 38.5 C26 38.5 20 40 14 44";
const HAND_THUMB = "M24 13 C28 18 32 20 40 20";

/** Pluma tipo flama (las plumas rojas del logo) */
const FEATHER_PATH = "M3 29 C6 22 12 13 28 3 C24 9 22 12 22 15 C26 13 28 13 30 13 C24 17 20 20 17 24 C19 23 21 23 23 23.5 C16 26 10 28 3 29 Z";

export const handSvg = (stroke = BRAND_GREEN, fill = "#fff") =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 48" width="100%" height="100%"><g fill="${fill}" stroke="${stroke}" stroke-width="3.6" stroke-linejoin="round" stroke-linecap="round"><path d="${HAND_PATH}"/><path d="${HAND_THUMB}" fill="none"/></g></svg>`;

export const featherSvg = (color = BRAND_RED) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="100%" height="100%"><path fill="${color}" d="${FEATHER_PATH}"/></svg>`;

/** Cabeza de la serpiente emplumada, mirando a la derecha; el cuello queda en (0,0) */
export const SERPENT_HEAD = `
  <g transform="translate(-6 -4) rotate(-150)"><path fill="${BRAND_RED}" d="M0 0 C4 -2 10 -2 16 -6 C12 -1 9 2 0 0 Z"/></g>
  <g transform="translate(-4 -5) rotate(-120)"><path fill="${BRAND_CORAL}" d="M0 0 C4 -2 10 -2 14 -5 C11 -1 8 2 0 0 Z"/></g>
  <g transform="translate(-6 4) rotate(150)"><path fill="${BRAND_RED}" d="M0 0 C4 2 10 2 16 6 C12 1 9 -2 0 0 Z"/></g>
  <path fill="${BRAND_GREEN}" d="M-8 -6 C2 -10 12 -7 17 -1 C17 1 16 2 14 3 C8 7 0 8 -8 6 Z"/>
  <path fill="${BRAND_GREEN_LIGHT}" d="M-6 -4 C2 -7 9 -5 13 -1 C8 0 0 0 -6 -1 Z"/>
  <circle cx="7" cy="-3" r="2.2" fill="#fff"/><circle cx="7.6" cy="-3" r="1.2" fill="#0e2241"/>
  <path d="M17 1 L23 1 M23 1 L26 -1 M23 1 L26 3" stroke="${BRAND_RED}" stroke-width="1.2" fill="none" stroke-linecap="round"/>`;

export function LogoHand({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 72 48" className={className} aria-hidden>
      <g fill="currentColor" fillOpacity={0.15} stroke="currentColor" strokeWidth={4.5} strokeLinejoin="round" strokeLinecap="round">
        <path d={HAND_PATH} />
        <path d={HAND_THUMB} fill="none" />
      </g>
    </svg>
  );
}

export function Feather({ className = "", color = BRAND_RED, style }: { className?: string; color?: string; style?: React.CSSProperties }) {
  return (
    <svg viewBox="0 0 32 32" className={className} style={style} aria-hidden>
      <path fill={color} d={FEATHER_PATH} />
    </svg>
  );
}
