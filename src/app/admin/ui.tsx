export function PageTitle({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <h1 className="font-display text-3xl font-bold uppercase">{title}</h1>
      {children}
    </div>
  );
}

export function Card({ title, children, className = "" }: { title?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-line bg-white p-5 ${className}`}>
      {title && <h2 className="mb-3 font-semibold">{title}</h2>}
      {children}
    </section>
  );
}

export function Stat({ label, value, hint, tone = "default" }: { label: string; value: string | number; hint?: string; tone?: "default" | "alert" | "brand" | "sky" }) {
  const tones = { default: "text-ink", alert: "text-alert", brand: "text-brand-700", sky: "text-sky-brand" };
  return (
    <div className="rounded-2xl border border-line bg-white p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-muted">{label}</p>
      <p className={`mt-1 text-2xl font-bold tabular-nums ${tones[tone]}`}>{value}</p>
      {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
    </div>
  );
}

export function Pill({ children, tone = "default" }: { children: React.ReactNode; tone?: "default" | "alert" | "brand" | "sky" | "muted" }) {
  const tones = {
    default: "bg-surface text-ink",
    alert: "bg-alert-50 text-alert",
    brand: "bg-brand-50 text-brand-700",
    sky: "bg-sky-brand-50 text-sky-brand",
    muted: "bg-line text-muted",
  };
  return <span className={`inline-flex rounded-md px-2 py-0.5 text-xs font-semibold ${tones[tone]}`}>{children}</span>;
}

export const STATUS_LABEL: Record<string, { label: string; tone: "brand" | "muted" | "alert" | "sky" }> = {
  ACTIVE: { label: "Activo", tone: "brand" },
  DRAFT: { label: "Borrador", tone: "sky" },
  PAUSED: { label: "Pausado", tone: "muted" },
  ARCHIVED: { label: "Archivado", tone: "alert" },
};

export const ORIGIN_LABEL: Record<string, string> = { OWN: "Propio", MERCADOLIBRE: "Importado de ML", ALIEXPRESS: "AliExpress" };
