"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { copyMeliPhotosAction } from "@/modules/catalog/photo-actions";

export function CopyPhotos({ total }: { total: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [goal, setGoal] = useState(total);
  const [count, setCount] = useState({ copied: 0, failed: 0 });
  const [result, setResult] = useState<{ ok?: string; error?: string } | null>(null);

  async function run(onlyFirst = false) {
    setBusy(true);
    setResult(null);
    setGoal(total);
    let copied = 0, failed = 0;
    setCount({ copied, failed });
    try {
      let after: string | null = "";
      while (after !== null) {
        const r = await copyMeliPhotosAction(after);
        copied += r.copied;
        failed += r.failed;
        setCount({ copied, failed });
        if (r.error) throw new Error(r.error);
        after = onlyFirst ? null : r.next;
      }
      setResult({ ok: `Listo: ${copied} foto(s) copiada(s).${failed ? ` ${failed} no se pudieron descargar y siguen enlazadas a Mercado Libre.` : ""}` });
    } catch (e) {
      setResult({ error: `Se detuvo con ${copied} copiada(s): ${(e as Error).message} Puedes volver a intentarlo; sigue con las que faltan.` });
    } finally {
      setBusy(false);
      router.refresh();
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-3">
      <button type="button" onClick={() => run()} disabled={busy || total === 0} className="inline-flex items-center gap-2 rounded-lg bg-brand-500 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-600 disabled:opacity-50">
        {busy && <Loader2 className="size-4 animate-spin" />}
        {busy ? "Copiando…" : "Copiar fotos a Cloudinary"}
      </button>
      <button type="button" onClick={() => run(true)} disabled={busy || total === 0} className="rounded-lg border border-line bg-white px-4 py-2 text-sm font-semibold hover:bg-surface disabled:opacity-50">
        Probar con 12
      </button>
      </div>
      {busy && <p role="status" className="text-sm text-muted">{count.copied + count.failed} de {goal}. No cierres esta página.</p>}
      {result?.ok && <p role="status" className="text-sm text-brand-700">{result.ok}</p>}
      {result?.error && <p role="alert" className="text-sm text-alert">{result.error}</p>}
    </div>
  );
}
