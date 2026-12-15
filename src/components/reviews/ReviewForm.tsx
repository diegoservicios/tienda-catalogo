"use client";

import { useActionState, useState } from "react";
import { Loader2, Star, Video, X } from "lucide-react";
import { Notice, Submit } from "@/components/forms";
import { inputCls } from "@/components/input-class";
import { createReviewAction, videoUploadParamsAction } from "@/modules/reviews/actions";

const LABELS = ["", "Muy malo", "Malo", "Regular", "Bueno", "Excelente"];

export function ReviewForm({ items, maxBody, maxVideoMb }: { items: { id: string; label: string }[]; maxBody: number; maxVideoMb: number }) {
  const [state, action] = useActionState(createReviewAction, undefined);
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [body, setBody] = useState("");
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [videoError, setVideoError] = useState<string | null>(null);

  async function upload(file: File) {
    setVideoError(null);
    setVideoUrl(null);
    if (file.size > maxVideoMb * 1024 * 1024) return setVideoError(`El video pasa de ${maxVideoMb} MB. Recórtalo o grábalo en menor calidad.`);
    if (!/^video\//.test(file.type)) return setVideoError("Elige un archivo de video (MP4, MOV o WebM).");
    const r = await videoUploadParamsAction();
    if ("error" in r) return setVideoError(r.error ?? "No se pudo preparar la subida.");
    const { uploadUrl, ...p } = r.params;
    const form = new FormData();
    form.append("file", file);
    form.append("api_key", p.apiKey);
    form.append("timestamp", p.timestamp);
    form.append("folder", p.folder);
    form.append("allowed_formats", p.allowed_formats);
    form.append("signature", p.signature);
    setProgress(0);
    // XMLHttpRequest para mostrar el avance de la subida
    const xhr = new XMLHttpRequest();
    xhr.open("POST", uploadUrl);
    xhr.upload.onprogress = (e) => e.lengthComputable && setProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      setProgress(null);
      try {
        const j = JSON.parse(xhr.responseText) as { secure_url?: string; error?: { message: string } };
        if (xhr.status < 300 && j.secure_url) setVideoUrl(j.secure_url);
        else setVideoError(j.error?.message?.includes("format") ? "Formato no permitido. Usa MP4, MOV o WebM." : "No se pudo subir el video. Intenta de nuevo.");
      } catch {
        setVideoError("No se pudo subir el video. Intenta de nuevo.");
      }
    };
    xhr.onerror = () => {
      setProgress(null);
      setVideoError("Se cortó la conexión al subir el video.");
    };
    xhr.send(form);
  }

  return (
    <form action={action} className="space-y-5">
      <Notice state={state} />
      {items.length > 1 ? (
        <label className="block text-sm font-medium">
          ¿Qué compra quieres reseñar?
          <select name="orderItemId" className={inputCls} defaultValue={items[0].id}>
            {items.map((i) => <option key={i.id} value={i.id}>{i.label}</option>)}
          </select>
        </label>
      ) : (
        <input type="hidden" name="orderItemId" value={items[0].id} />
      )}

      <fieldset>
        <legend className="text-sm font-medium">Calificación *</legend>
        <input type="hidden" name="rating" value={rating || ""} />
        <div className="mt-1 flex items-center gap-1" onMouseLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((s) => (
            <button key={s} type="button" aria-label={`${s} estrella${s > 1 ? "s" : ""}`} aria-pressed={rating === s} onClick={() => setRating(s)} onMouseEnter={() => setHover(s)} className="p-0.5">
              <Star className={`size-8 ${(hover || rating) >= s ? "text-amber-400" : "text-line"}`} fill="currentColor" strokeWidth={0} />
            </button>
          ))}
          <span className="ml-2 text-sm text-muted">{LABELS[hover || rating]}</span>
        </div>
      </fieldset>

      <label className="block text-sm font-medium">
        Tu comentario
        <textarea name="body" rows={5} maxLength={maxBody} value={body} onChange={(e) => setBody(e.target.value)} className={inputCls} placeholder="¿Te quedó? ¿Funcionó bien? ¿Cómo fue la entrega?" />
        <span className="mt-1 block text-right text-xs text-muted">{body.length}/{maxBody}</span>
      </label>

      <div>
        <p className="text-sm font-medium">Video (opcional, hasta {maxVideoMb} MB)</p>
        <input type="hidden" name="videoUrl" value={videoUrl ?? ""} />
        {videoUrl ? (
          <div className="mt-2 flex items-start gap-3">
            <video src={videoUrl} controls playsInline className="aspect-video w-64 rounded-lg bg-ink/5" />
            <button type="button" onClick={() => setVideoUrl(null)} className="inline-flex items-center gap-1 text-sm text-alert"><X className="size-4" /> Quitar</button>
          </div>
        ) : progress != null ? (
          <p className="mt-2 flex items-center gap-2 text-sm text-muted"><Loader2 className="size-4 animate-spin" /> Subiendo video… {progress}%</p>
        ) : (
          <label className="mt-2 inline-flex cursor-pointer items-center gap-2 rounded-lg border border-line px-4 py-2 text-sm font-semibold hover:bg-surface">
            <Video className="size-4 text-sky-brand" /> Elegir o grabar video
            <input type="file" accept="video/mp4,video/quicktime,video/webm" capture="environment" className="sr-only" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
          </label>
        )}
        {videoError && <p className="mt-2 text-sm text-alert">{videoError}</p>}
      </div>

      <p className="text-xs text-muted">Tu reseña se publica de inmediato con tu nombre y la inicial de tu apellido.</p>
      {progress != null || !rating ? (
        <button disabled className="rounded-lg bg-brand-500 px-5 py-2.5 font-semibold text-white opacity-60">{!rating ? "Elige tus estrellas" : "Espera a que suba el video"}</button>
      ) : (
        <Submit>Publicar reseña</Submit>
      )}
    </form>
  );
}
