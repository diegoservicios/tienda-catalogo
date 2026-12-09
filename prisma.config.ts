import { existsSync } from "node:fs";
import { defineConfig } from "prisma/config";

// La CLI de Prisma no lee .env.local por sí sola (Next.js sí, en tiempo de ejecución)
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { seed: "tsx prisma/seed.ts" },
  datasource: {
    url: process.env.DATABASE_URL ?? "postgresql://localhost:5432/placeholder",
  },
});
