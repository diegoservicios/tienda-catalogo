"use client";

import { useMemo, useState } from "react";
import { ActionForm, Submit } from "@/components/forms";
import { inputCls } from "@/components/input-class";
import { importAeReviewsAction } from "@/modules/reviews/admin-actions";
import { parseReviewRows } from "@/modules/reviews/import-csv";

const EXAMPLE = "sku,estrellas,texto,nombre,fecha\nAE-1005006,5,\"Llegó bien empacado, funciona perfecto\",Carlos,2026-11-20";

export function ImportAe() {
  const [text, setText] = useState("");
  const preview = useMemo(() => (text.trim() ? parseReviewRows(text) : null), [text]);

  return (
    <ActionForm action={importAeReviewsAction}>
      <p className="text-sm text-muted">
        Copia de AliExpress las reseñas que quieras mostrar y pégalas aquí, una por renglón: <strong>sku, estrellas, texto, nombre, fecha</strong>.
        También puedes pegar directo desde Excel o Google Sheets. Se mostrarán con la etiqueta “Reseña de AliExpress”.
      </p>
      <textarea name="text" rows={6} value={text} onChange={(e) => setText(e.target.value)} placeholder={EXAMPLE} className={`${inputCls} font-mono text-xs`} />
      {preview && (
        <div className="rounded-lg bg-surface p-3 text-xs">
          <p className="font-semibold">Vista previa: {preview.rows.length} reseña(s)</p>
          {preview.errors.length > 0 && <ul className="mt-1 text-alert">{preview.errors.slice(0, 5).map((e) => <li key={e}>{e}</li>)}</ul>}
          <ul className="mt-2 max-h-40 space-y-1 overflow-y-auto">
            {preview.rows.slice(0, 20).map((r) => (
              <li key={r.externalId}>
                <span className="font-mono">{r.sku}</span> · {"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)} · {r.authorName} · {r.reviewedAt.toLocaleDateString("es-MX")} — {r.body ?? "(sin texto)"}
              </li>
            ))}
          </ul>
        </div>
      )}
      <Submit>Agregar reseñas</Submit>
    </ActionForm>
  );
}
