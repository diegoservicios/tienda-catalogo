"use server";

import { revalidatePath } from "next/cache";
import { audit, requireAdmin } from "@/lib/auth";
import { regenerateCatalogPdf } from "./book-pdf";

/** Botón "Regenerar PDF" del panel */
export async function regenerateCatalogPdfAction(): Promise<void> {
  const me = await requireAdmin();
  const result = await regenerateCatalogPdf();
  await audit(me.id, "catalog.pdf.regenerate", "CatalogPdf", undefined, undefined, result);
  revalidatePath("/admin/catalogo");
}
