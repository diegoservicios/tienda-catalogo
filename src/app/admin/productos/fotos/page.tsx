import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { storageMode } from "@/lib/storage";
import { MELI_PHOTO_PREFIX } from "@/modules/catalog/photo-source";
import { Card, PageTitle } from "../../ui";
import { CopyPhotos } from "./CopyPhotos";

export const metadata = { title: "Fotos" };
export const maxDuration = 120; // cada tanda descarga y sube hasta 12 fotos

export default async function FotosPage() {
  await requireStaff();
  const [meli, all] = await Promise.all([
    db.productImage.findMany({ where: { url: { startsWith: MELI_PHOTO_PREFIX } }, distinct: ["url"], select: { url: true } }),
    db.productImage.count(),
  ]);
  return (
    <>
      <PageTitle title="Fotos" />
      <Card title="Fotos de Mercado Libre">
        <p className="mb-3 max-w-2xl text-sm text-muted">
          {meli.length} foto(s) siguen guardadas en Mercado Libre; la tienda usa {all} en total. Al copiarlas a Cloudinary dejan de depender de
          tus publicaciones. Tus publicaciones no cambian, y si una foto falla se queda la original.
        </p>
        {storageMode() === "cloudinary"
          ? <CopyPhotos total={meli.length} />
          : <p className="rounded-lg bg-alert-50 p-3 text-sm text-alert">Falta configurar Cloudinary (CLOUDINARY_URL).</p>}
      </Card>
    </>
  );
}
