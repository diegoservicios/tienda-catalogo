/**
 * Datos iniciales: categorías, almacén, la muestra de 20 productos reales y el admin.
 * Es idempotente: se puede correr varias veces sin duplicar.
 *   npx prisma db seed
 */
import { existsSync } from "node:fs";
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { CATEGORIES } from "../src/modules/catalog/categories";
import { SEED_PRODUCTS } from "../src/modules/catalog/seed";
import { hashPassword } from "../src/lib/password";
import { DEFAULT_COMPANY } from "../src/lib/settings-defaults";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

const slugify = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

async function main() {
  // Categorías
  for (const [i, c] of CATEGORIES.entries()) {
    await db.category.upsert({
      where: { slug: c.slug },
      update: { name: c.name, aliases: c.aliases, sortOrder: i },
      create: { slug: c.slug, name: c.name, aliases: c.aliases, sortOrder: i },
    });
  }

  // Almacén
  const location =
    (await db.location.findFirst({ where: { name: "Almacén Villahermosa" } })) ??
    (await db.location.create({
      data: { name: "Almacén Villahermosa", postalCode: process.env.WAREHOUSE_POSTAL_CODE ?? "86000" },
    }));

  // Productos de muestra (solo si aún no existen; no sobrescribe cambios hechos en el panel)
  for (const p of SEED_PRODUCTS) {
    if (await db.variant.findUnique({ where: { sku: p.sku } })) continue;
    const category = await db.category.findUnique({ where: { slug: p.category } });
    const brand = p.brand
      ? await db.brand.upsert({ where: { slug: slugify(p.brand) }, update: {}, create: { slug: slugify(p.brand), name: p.brand } })
      : null;
    await db.product.create({
      data: {
        slug: p.slug,
        title: p.title,
        origin: "OWN", // Piezas de tu almacén; ML solo es fuente de contenido
        status: "ACTIVE",
        featured: !!p.featured,
        partNumbers: p.partNumbers,
        categoryId: category?.id,
        brandId: brand?.id,
        variants: {
          create: {
            sku: p.sku,
            price: p.price,
            inventory: { create: { locationId: location.id, onHand: p.stock } },
            movements: { create: { type: "INITIAL_COUNT", quantity: p.stock, note: "Existencia copiada de SmartSelling 9-dic-2026", refType: "seed", refId: p.sku } },
          },
        },
      },
    });
  }

  // Configuración de la empresa
  await db.setting.upsert({ where: { key: "company" }, update: {}, create: { key: "company", value: DEFAULT_COMPANY as object } });

  // Admin inicial
  const email = process.env.ADMIN_EMAIL;
  const pw = process.env.ADMIN_INITIAL_PASSWORD;
  if (email && pw) {
    await db.user.upsert({
      where: { email },
      update: {},
      create: { email, name: "Administrador", role: "ADMIN", passwordHash: await hashPassword(pw) },
    });
  } else {
    console.warn("ADMIN_EMAIL / ADMIN_INITIAL_PASSWORD no definidos: no se creó administrador.");
  }

  console.log("Seed listo:", await db.product.count(), "productos,", await db.category.count(), "categorías");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
