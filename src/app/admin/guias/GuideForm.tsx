import { ActionForm, Submit } from "@/components/forms";
import { inputCls } from "@/components/input-class";
import { CATEGORIES } from "@/modules/catalog/categories";
import { saveGuideAction } from "@/modules/guides/actions";

const EXAMPLE = `Si tu lavadora llena y lava pero no saca el agua ni centrifuga, casi siempre es la bomba de desagüe o algo que la tapa.

## Qué revisar primero
- Que la manguera de desagüe no esté doblada ni tapada.
- El filtro de la bomba (en muchas lavadoras está abajo al frente).

## Cómo revisar la bomba
1. Desconecta la lavadora.
2. Quita la tapa del filtro y limpia pelusa, monedas o ganchos.
3. Si la bomba zumba pero no gira, o no hace ruido, probablemente hay que cambiarla.`;

interface Guide {
  id: string;
  title: string;
  slug: string;
  summary: string;
  body: string;
  category: string | null;
  productSkus: string[];
  published: boolean;
}

export function GuideForm({ guide }: { guide?: Guide }) {
  return (
    <ActionForm action={saveGuideAction}>
      {guide && <input type="hidden" name="id" value={guide.id} />}
      <label className="block text-sm font-medium">Título
        <input name="title" required maxLength={120} defaultValue={guide?.title} placeholder="Mi lavadora no centrifuga: qué pieza revisar" className={inputCls} />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm font-medium">Aparato
          <select name="category" defaultValue={guide?.category ?? ""} className={inputCls}>
            <option value="">General</option>
            {CATEGORIES.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
          </select>
        </label>
        <label className="block text-sm font-medium">Dirección (opcional)
          <input name="slug" maxLength={80} defaultValue={guide?.slug} placeholder="se arma sola con el título" className={`${inputCls} font-mono`} />
        </label>
      </div>
      <label className="block text-sm font-medium">Resumen (aparece en Google)
        <textarea name="summary" required rows={2} maxLength={300} defaultValue={guide?.summary} placeholder="Las causas más comunes y cómo saber si es la bomba de desagüe." className={inputCls} />
      </label>
      <label className="block text-sm font-medium">Texto de la guía
        <textarea name="body" required rows={18} defaultValue={guide?.body} placeholder={EXAMPLE} className={`${inputCls} font-mono`} />
      </label>
      <p className="text-xs text-muted">
        Formato: <code>## Subtítulo</code>, <code>- viñeta</code>, <code>1. paso</code>; deja un renglón vacío entre párrafos.
      </p>
      <label className="block text-sm font-medium">SKUs de las piezas recomendadas (separados por coma)
        <input name="productSkus" maxLength={1000} defaultValue={guide?.productSkus.join(", ")} placeholder="BOMBA-001, FILTRO-002" className={`${inputCls} font-mono`} />
      </label>
      <p className="text-xs text-muted">Si no pones SKUs se muestran piezas en existencia del mismo aparato.</p>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="published" defaultChecked={guide?.published} className="accent-brand-500" /> Publicar (visible para clientes y Google)
      </label>
      <Submit>Guardar guía</Submit>
    </ActionForm>
  );
}
