import Link from "next/link";
import { db } from "@/lib/db";
import { PageTitle } from "../../ui";
import { ProductForm } from "../ProductForm";
import { requireStaff } from "@/lib/auth";

export const metadata = { title: "Nuevo producto" };

export default async function NuevoProducto() {
  await requireStaff();
  const categories = await db.category.findMany({ orderBy: { sortOrder: "asc" }, select: { slug: true, name: true } });
  return (
    <>
      <Link href="/admin/productos" className="text-sm text-muted hover:underline">← Productos</Link>
      <PageTitle title="Nuevo producto" />
      <ProductForm v={{}} categories={categories} />
    </>
  );
}
