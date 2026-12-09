"use client";

import { startTransition, useActionState, useState } from "react";
import { FileSpreadsheet, Loader2 } from "lucide-react";
import { importCsvAction, type ImportReport } from "@/modules/admin/import-actions";

export function ImportForm() {
  const [report, action, pending] = useActionState<ImportReport, FormData>(importCsvAction, {});
  // El archivo se guarda en estado: React reinicia el <form> después de cada acción
  const [file, setFile] = useState<File>();
  const fileName = file?.name;
  const submit = (m: "preview" | "apply", f = file) => {
    if (!f) return;
    const fd = new FormData();
    fd.append("file", f);
    fd.append("mode", m);
    startTransition(() => action(fd));
  };
  const canApply = !report.applied && report.preview && !report.issues?.length && (report.created || report.updated);

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-line bg-white p-5">
        <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed border-line p-6 text-sm hover:border-brand-500">
          <FileSpreadsheet className="size-8 text-brand-600" />
          <span className="font-semibold">{fileName ?? "Elige tu archivo CSV"}</span>
          <span className="text-xs text-muted">Desde Excel: Archivo → Guardar como → CSV UTF-8 · máx. 2 MB / 2,000 filas</span>
          <input
            type="file"
            name="file"
            accept=".csv,text/csv"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              setFile(f);
              if (f) submit("preview", f);
              e.target.value = ""; // permite volver a elegir el mismo archivo tras editarlo
            }}
          />
        </label>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" disabled={pending || !fileName} onClick={() => submit("preview")} className="rounded-lg border border-line px-4 py-2 text-sm font-semibold disabled:opacity-50">
            Revisar de nuevo
          </button>
          <button type="button" disabled={pending || !canApply} onClick={() => submit("apply")} className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-600 disabled:opacity-50">
            {pending ? <Loader2 className="inline size-4 animate-spin" /> : null} Importar {report.created || report.updated ? `(${(report.created ?? 0) + (report.updated ?? 0)} productos)` : ""}
          </button>
        </div>
      </div>

      {report.error && <p role="alert" className="rounded-lg bg-alert-50 px-4 py-3 text-sm text-alert">{report.error}</p>}
      {report.applied && (
        <p role="status" className="rounded-lg bg-brand-50 px-4 py-3 text-sm font-semibold text-brand-700">
          Importación terminada: {report.created} creados, {report.updated} actualizados ({report.stockChanges} con cambio de existencia), {report.unchanged} sin cambios.
        </p>
      )}

      {report.preview && (
        <div className="rounded-xl border border-line bg-white p-5">
          <h2 className="font-semibold">{report.applied ? "Resultado" : "Vista previa (aún no se guarda nada)"}</h2>
          <p className="mt-1 text-sm text-muted">
            {report.total} filas · <strong className="text-brand-700">{report.created} nuevos</strong> · <strong className="text-sky-brand">{report.updated} con cambios</strong> · {report.unchanged} sin cambios
            {report.issues?.length ? <> · <strong className="text-alert">{report.issues.length} con error</strong></> : null}
          </p>

          {!!report.issues?.length && (
            <ul className="mt-3 max-h-60 space-y-1 overflow-auto rounded-lg bg-alert-50 p-3 text-sm text-alert">
              {report.issues.map((x, i) => <li key={i}>Fila {x.row}{x.sku ? ` (${x.sku})` : ""}: {x.message}</li>)}
            </ul>
          )}

          <div className="mt-3 max-h-[28rem] overflow-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-white text-left text-xs uppercase text-muted">
                <tr><th className="py-2">Fila</th><th>SKU</th><th>Acción</th><th>Producto</th><th>Cambios</th></tr>
              </thead>
              <tbody className="divide-y divide-line">
                {report.preview.filter((x) => x.action !== "sin cambios").map((x) => (
                  <tr key={x.row} className="align-top">
                    <td className="py-2 text-muted">{x.row}</td>
                    <td className="font-mono text-xs">{x.sku}</td>
                    <td className={x.action === "crear" ? "font-semibold text-brand-700" : "text-sky-brand"}>{x.action}</td>
                    <td className="max-w-64 truncate">{x.title}</td>
                    <td className="text-xs text-muted">{x.changes.join(" · ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
