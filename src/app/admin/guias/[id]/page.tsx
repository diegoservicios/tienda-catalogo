import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { deleteGuideAction } from "@/modules/guides/actions";
import { Card, PageTitle } from "../../ui";
import { GuideForm } from "../GuideForm";
import { requireStaff } from "@/lib/auth";

export const metadata = { title: "Editar guía" };

export default async function EditGuide({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ guardada?: string }> }) {
  await requireStaff();
  const g = await db.repairGuide.findUnique({ where: { id: (await params).id } });
  if (!g) notFound();
  const { guardada } = await searchParams;
  return (
    <>
      <PageTitle title="Editar guía">
        <div className="flex items-center gap-4 text-sm">
          <Link href="/admin/guias" className="hover:underline">← Todas las guías</Link>
          {g.published && <Link href={`/guias/${g.slug}`} target="_blank" className="font-semibold text-sky-brand hover:underline">Ver publicada ↗</Link>}
        </div>
      </PageTitle>
      {guardada && <p className="mb-4 rounded-lg bg-brand-50 px-4 py-2 text-sm text-brand-700">Guía creada.</p>}
      <Card><GuideForm guide={g} /></Card>
      <form action={deleteGuideAction} className="mt-4">
        <input type="hidden" name="id" value={g.id} />
        <button className="text-sm text-alert hover:underline">Borrar esta guía</button>
      </form>
    </>
  );
}
