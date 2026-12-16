import { parseGuide } from "@/modules/guides/format";

/** Muestra el texto de una guía (subtítulos, párrafos, listas). Nunca usa HTML del texto. */
export function GuideBody({ body }: { body: string }) {
  return (
    <div className="space-y-4 leading-relaxed text-ink/90">
      {parseGuide(body).map((b, i) => {
        if (b.type === "h2") return <h2 key={i} className="pt-4 font-display text-2xl font-bold uppercase text-navy-900">{b.text}</h2>;
        if (b.type === "ul") return <ul key={i} className="list-disc space-y-1 pl-6">{b.items.map((t, j) => <li key={j}>{t}</li>)}</ul>;
        if (b.type === "ol") return <ol key={i} className="list-decimal space-y-1 pl-6">{b.items.map((t, j) => <li key={j}>{t}</li>)}</ol>;
        return <p key={i}>{b.text}</p>;
      })}
    </div>
  );
}
