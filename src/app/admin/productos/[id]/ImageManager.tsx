import { ChevronLeft, ChevronRight, Trash2 } from "lucide-react";
import { ActionForm, Submit } from "@/components/forms";
import { inputCls } from "@/components/input-class";
import { addImageUrlAction, moveImageAction, removeImageAction } from "@/modules/admin/media-actions";
import { storageMode } from "@/lib/storage";
import { Card } from "../../ui";
import { ImageUploader } from "./ImageUploader";

export function ImageManager({ productId, images }: { productId: string; images: { id: string; url: string }[] }) {
  const mode = storageMode();
  return (
    <Card title={`Fotos (${images.length}/12)`}>
      {images.length > 0 && (
        <ul className="mb-4 grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {images.map((img, i) => (
            <li key={img.id} className="group relative overflow-hidden rounded-lg border border-line bg-white">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img.url} alt="" referrerPolicy="no-referrer" className="aspect-square w-full object-contain p-1" />
              {i === 0 && <span className="absolute left-1 top-1 rounded bg-brand-500 px-1.5 text-[10px] font-bold text-white">PORTADA</span>}
              <div className="flex items-center justify-between border-t border-line bg-surface px-1">
                <form action={moveImageAction}>
                  <input type="hidden" name="id" value={img.id} /><input type="hidden" name="dir" value="-1" />
                  <button disabled={i === 0} className="p-1 disabled:opacity-30" aria-label="Mover a la izquierda"><ChevronLeft className="size-4" /></button>
                </form>
                <form action={removeImageAction}>
                  <input type="hidden" name="id" value={img.id} />
                  <button className="p-1 text-alert" aria-label="Eliminar foto"><Trash2 className="size-4" /></button>
                </form>
                <form action={moveImageAction}>
                  <input type="hidden" name="id" value={img.id} /><input type="hidden" name="dir" value="1" />
                  <button disabled={i === images.length - 1} className="p-1 disabled:opacity-30" aria-label="Mover a la derecha"><ChevronRight className="size-4" /></button>
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        <ImageUploader
          productId={productId}
          disabledReason={mode === "none" ? "Para subir fotos en el sitio publicado falta configurar Cloudinary (CLOUDINARY_URL). Mientras tanto puedes pegar URLs." : undefined}
        />
        <ActionForm action={addImageUrlAction} className="space-y-2">
          <input type="hidden" name="productId" value={productId} />
          <label className="block text-sm font-medium">…o pega la URL de una foto (https)
            <input name="url" type="url" required className={inputCls} placeholder="https://…" />
          </label>
          <Submit>Agregar URL</Submit>
        </ActionForm>
      </div>
      <p className="mt-3 text-xs text-muted">
        Almacenamiento: {mode === "cloudinary" ? "Cloudinary" : mode === "local" ? "local (solo desarrollo; en producción se usa Cloudinary)" : "sin configurar"}.
      </p>
    </Card>
  );
}
