"use client";

import { useState } from "react";
import { CheckCircle2, HelpCircle, Search, XCircle } from "lucide-react";
import { checkCompat, type CompatAnswer } from "@/modules/catalog/compat";

/** "¿Le queda a mi aparato?": el cliente escribe su modelo y se compara con la lista de la pieza */
export function CompatChecker({ models, partNumbers }: { models: string[]; partNumbers: string[] }) {
  const [value, setValue] = useState("");
  const [answer, setAnswer] = useState<CompatAnswer | null>(null);

  return (
    <div className="mt-3">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setAnswer(checkCompat(value, models, partNumbers));
        }}
        className="flex gap-2"
        role="search"
      >
        <label htmlFor="compat-model" className="sr-only">Modelo de tu aparato</label>
        <input
          id="compat-model"
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setAnswer(null);
          }}
          placeholder="Escribe el modelo de tu aparato (viene en su etiqueta)"
          maxLength={40}
          className="min-w-0 flex-1 rounded-xl border border-line bg-white px-3 py-2 font-mono text-sm focus:border-brand-500 focus:outline-none"
        />
        <button className="inline-flex items-center gap-1 rounded-xl bg-sky-brand px-3 py-2 text-sm font-semibold text-white hover:brightness-110">
          <Search className="size-4" aria-hidden /> Revisar
        </button>
      </form>
      <div aria-live="polite" className="mt-2 text-sm">
        {answer?.result === "yes" && (
          <p className="flex gap-2 rounded-lg bg-brand-50 px-3 py-2 text-brand-700">
            <CheckCircle2 className="size-5 shrink-0" aria-hidden />
            <span><strong>¡Sí le queda!</strong> Coincide con {answer.matches.join(", ")}.</span>
          </p>
        )}
        {answer?.result === "no" && (
          <p className="flex gap-2 rounded-lg bg-alert-50 px-3 py-2 text-alert">
            <XCircle className="size-5 shrink-0" aria-hidden />
            <span>Tu modelo no está en nuestra lista. Puede que sí le quede: pregúntanos por WhatsApp antes de comprar.</span>
          </p>
        )}
        {answer?.result === "unknown" && (
          <p className="flex gap-2 rounded-lg bg-white px-3 py-2 text-ink/80">
            <HelpCircle className="size-5 shrink-0 text-sky-brand" aria-hidden />
            <span>Esta pieza aún no tiene lista de modelos. Compara el número de parte o pregúntanos por WhatsApp.</span>
          </p>
        )}
        {answer?.result === "short" && <p className="text-muted">Escribe al menos 4 letras o números del modelo.</p>}
      </div>
    </div>
  );
}
