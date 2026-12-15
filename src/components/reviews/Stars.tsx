import { Star } from "lucide-react";

/** Estrellas de solo lectura; value con decimales (p. ej. 4.3) */
export function Stars({ value, size = "size-4", label }: { value: number; size?: string; label?: string }) {
  return (
    <span className="inline-flex items-center" role="img" aria-label={label ?? `${value.toFixed(1)} de 5 estrellas`}>
      {[1, 2, 3, 4, 5].map((i) => {
        const fill = Math.max(0, Math.min(1, value - (i - 1)));
        return (
          <span key={i} className={`relative inline-block ${size}`}>
            <Star className={`absolute inset-0 ${size} text-line`} fill="currentColor" strokeWidth={0} />
            {fill > 0 && (
              <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
                <Star className={`${size} text-amber-400`} fill="currentColor" strokeWidth={0} />
              </span>
            )}
          </span>
        );
      })}
    </span>
  );
}
