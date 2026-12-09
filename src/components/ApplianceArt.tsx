/**
 * Ilustraciones de línea de aparatos (propias, sin fotos con licencia).
 * Decorativas: usan currentColor y se ocultan a lectores de pantalla.
 */
export type ApplianceKind = "lavadora" | "refrigerador" | "estufa";

const common = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 3,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

function Lavadora() {
  return (
    <g {...common}>
      <rect x="20" y="10" width="160" height="200" rx="14" />
      <line x1="20" y1="52" x2="180" y2="52" />
      <rect x="34" y="24" width="46" height="16" rx="4" />
      <circle cx="132" cy="31" r="9" />
      <circle cx="160" cy="31" r="6" />
      <circle cx="100" cy="128" r="58" />
      <circle cx="100" cy="128" r="44" />
      <path d="M70 136c12 10 30 12 46 4s24-22 22-36" opacity=".6" />
      <circle cx="86" cy="112" r="4" />
      <circle cx="112" cy="104" r="3" />
      <line x1="40" y1="210" x2="40" y2="220" />
      <line x1="160" y1="210" x2="160" y2="220" />
    </g>
  );
}

function Refrigerador() {
  return (
    <g {...common}>
      <rect x="40" y="6" width="120" height="208" rx="14" />
      <line x1="40" y1="78" x2="160" y2="78" />
      <line x1="140" y1="24" x2="140" y2="62" strokeWidth={5} />
      <line x1="140" y1="96" x2="140" y2="150" strokeWidth={5} />
      <rect x="58" y="22" width="40" height="22" rx="4" opacity=".6" />
      <path d="M58 172h64M58 188h48" opacity=".5" />
      <line x1="56" y1="214" x2="56" y2="222" />
      <line x1="144" y1="214" x2="144" y2="222" />
    </g>
  );
}

function Estufa() {
  return (
    <g {...common}>
      <rect x="16" y="64" width="168" height="146" rx="12" />
      <path d="M16 64 30 40h140l14 24" />
      <ellipse cx="62" cy="52" rx="20" ry="6" />
      <ellipse cx="138" cy="52" rx="20" ry="6" />
      <line x1="16" y1="92" x2="184" y2="92" />
      <circle cx="44" cy="78" r="6" />
      <circle cx="76" cy="78" r="6" />
      <circle cx="124" cy="78" r="6" />
      <circle cx="156" cy="78" r="6" />
      <rect x="40" y="110" width="120" height="76" rx="8" />
      <line x1="56" y1="104" x2="144" y2="104" strokeWidth={5} />
      <path d="M86 160c0-10 14-14 14-26 0 12 14 16 14 26a14 14 0 0 1-28 0Z" opacity=".7" />
      <line x1="30" y1="210" x2="30" y2="220" />
      <line x1="170" y1="210" x2="170" y2="220" />
    </g>
  );
}

const ART: Record<ApplianceKind, () => React.JSX.Element> = {
  lavadora: Lavadora,
  refrigerador: Refrigerador,
  estufa: Estufa,
};

export function ApplianceArt({ kind, className }: { kind: ApplianceKind; className?: string }) {
  const Art = ART[kind];
  return (
    <svg viewBox="0 0 200 224" className={className} aria-hidden="true" focusable="false">
      <Art />
    </svg>
  );
}

/** Categoría del catálogo → ilustración (solo las tres principales tienen) */
export const CATEGORY_ART: Partial<Record<string, ApplianceKind>> = {
  refrigeracion: "refrigerador",
  lavadoras: "lavadora",
  "estufas-hornos": "estufa",
};
