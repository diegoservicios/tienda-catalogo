-- CreateTable
CREATE TABLE "MeliItem" (
    "itemId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "sku" TEXT,
    "price" DECIMAL(12,2) NOT NULL,
    "available" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL,
    "permalink" TEXT,
    "thumbnail" TEXT,
    "pictures" INTEGER NOT NULL DEFAULT 0,
    "variations" INTEGER NOT NULL DEFAULT 0,
    "data" JSONB NOT NULL,
    "productId" TEXT,
    "importedAt" TIMESTAMP(3),
    "fetchedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "error" TEXT,

    CONSTRAINT "MeliItem_pkey" PRIMARY KEY ("itemId")
);

-- CreateIndex
CREATE INDEX "MeliItem_sku_idx" ON "MeliItem"("sku");

