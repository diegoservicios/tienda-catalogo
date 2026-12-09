"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ImagePlus, Loader2 } from "lucide-react";

export function ImageUploader({ productId, disabledReason }: { productId: string; disabledReason?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null);
  const [drag, setDrag] = useState(false);

  async function upload(files: FileList | File[]) {
    const list = Array.from(files);
    if (!list.length) return;
    setBusy(true);
    setMsg(null);
    const fd = new FormData();
    list.forEach((f) => fd.append("files", f));
    try {
      const res = await fetch(`/api/admin/productos/${productId}/imagenes`, { method: "POST", body: fd });
      const json = (await res.json()) as { uploaded?: string[]; errors?: string[]; error?: string };
      if (json.error) setMsg({ error: json.error });
      else
        setMsg({
          ok: json.uploaded?.length ? `${json.uploaded.length} foto(s) subida(s).` : undefined,
          error: json.errors?.length ? json.errors.join(" · ") : undefined,
        });
      router.refresh();
    } catch {
      setMsg({ error: "No se pudo subir. Revisa tu conexión." });
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  if (disabledReason) return <p className="rounded-lg bg-alert-50 p-3 text-sm text-alert">{disabledReason}</p>;

  return (
    <div>
      <button
        type="button"
        onClick={() => input.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); upload(e.dataTransfer.files); }}
        disabled={busy}
        className={`flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-6 text-sm transition ${drag ? "border-brand-500 bg-brand-50" : "border-line hover:border-brand-500 hover:bg-brand-50/50"}`}
      >
        {busy ? <Loader2 className="size-7 animate-spin text-brand-600" /> : <ImagePlus className="size-7 text-brand-600" />}
        <span className="font-semibold">{busy ? "Subiendo…" : "Arrastra fotos aquí o haz clic para elegir"}</span>
        <span className="text-xs text-muted">JPG, PNG o WebP · máx. 5 MB c/u · hasta 12 fotos</span>
      </button>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => e.target.files && upload(e.target.files)} />
      {msg?.ok && <p role="status" className="mt-2 text-sm text-brand-700">{msg.ok}</p>}
      {msg?.error && <p role="alert" className="mt-2 text-sm text-alert">{msg.error}</p>}
    </div>
  );
}
