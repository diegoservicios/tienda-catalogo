import Link from "next/link";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { listProducts } from "@/modules/catalog/repository";
import { ProductCard } from "@/components/ProductCard";

export const metadata: Metadata = { title: "Mis favoritos" };

export default async function Favoritos() {
  const me = await requireUser("/cuenta/favoritos");
  const [favs, products] = await Promise.all([
    db.favorite.findMany({ where: { userId: me.id }, orderBy: { createdAt: "desc" }, select: { productId: true } }),
    listProducts(),
  ]);
  const list = favs.map((f) => products.find((p) => p.id === f.productId)).filter((p) => !!p);

  if (!list.length) {
    return (
      <div className="rounded-2xl border border-dashed border-line p-10 text-center">
        <p className="font-semibold">Aún no guardas piezas.</p>
        <p className="mt-1 text-sm text-muted">Toca “Guardar en favoritos” en cualquier producto para tenerlo a la mano.</p>
        <Link href="/productos" className="mt-4 inline-block rounded-lg bg-brand-500 px-5 py-2.5 font-semibold text-white hover:bg-brand-600">Ver productos</Link>
      </div>
    );
  }
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
      {list.map((p) => <ProductCard key={p.id} product={p} />)}
    </div>
  );
}
