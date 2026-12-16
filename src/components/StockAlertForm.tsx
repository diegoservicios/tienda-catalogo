"use client";

import { useState } from "react";
import { BellRing } from "lucide-react";
import { stockAlertAction } from "@/modules/account/extras-actions";

/** Se muestra cuando la variante está agotada */
export function StockAlertForm({ sku, signedIn }: { sku: string; signedIn: boolean }) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<{ ok?: string; error?: string } | null>(null);
  const [pending, setPending] = useState(false);

  if (state?.ok) return <p role="status" className="rounded-xl bg-brand-50 px-3 py-2 text-sm text-brand-700">{state.ok}</p>;

  return (
    <form
      className="rounded-xl border border-line bg-white/80 p-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setPending(true);
        setState(await stockAlertAction({ sku, email }).catch(() => ({ error: "No se pudo guardar. Intenta de nuevo." })));
        setPending(false);
      }}
    >
      <p className="flex items-center gap-2 text-sm font-semibold"><BellRing className="size-4 text-sky-brand" aria-hidden /> Avísame cuando haya existencia</p>
      <div className="mt-2 flex gap-2">
        {!signedIn && (
          <>
            <label htmlFor={`alert-${sku}`} className="sr-only">Tu correo</label>
            <input
              id={`alert-${sku}`}
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="tu@correo.com"
              className="min-w-0 flex-1 rounded-lg border border-line px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
            />
          </>
        )}
        <button disabled={pending} className="rounded-lg bg-sky-brand px-4 py-2 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-60">
          {pending ? "Guardando…" : signedIn ? "Avisarme por correo" : "Avisarme"}
        </button>
      </div>
      {state?.error && <p role="alert" className="mt-1 text-xs text-alert">{state.error}</p>}
    </form>
  );
}
