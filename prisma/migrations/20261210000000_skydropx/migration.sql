-- AlterTable
ALTER TABLE "Shipment" ADD COLUMN     "externalId" TEXT,
ADD COLUMN     "rateId" TEXT;

-- CreateTable
CREATE TABLE "ShippingQuote" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "addressId" TEXT NOT NULL,
    "cartHash" TEXT NOT NULL,
    "quotationId" TEXT NOT NULL,
    "parcel" JSONB NOT NULL,
    "rates" JSONB NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ShippingQuote_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ShippingQuote_userId_createdAt_idx" ON "ShippingQuote"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "Shipment_externalId_idx" ON "Shipment"("externalId");

-- CreateIndex
CREATE INDEX "Shipment_trackingNumber_idx" ON "Shipment"("trackingNumber");

