-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "inCatalog" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "CatalogPdf" (
    "id" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "bytes" INTEGER NOT NULL,
    "pages" INTEGER NOT NULL,
    "items" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CatalogPdf_pkey" PRIMARY KEY ("id")
);
