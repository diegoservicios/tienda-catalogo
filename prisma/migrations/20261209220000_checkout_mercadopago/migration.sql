-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "notes" TEXT,
ADD COLUMN     "paidAt" TIMESTAMP(3),
ADD COLUMN     "preferenceId" TEXT,
ADD COLUMN     "reservedUntil" TIMESTAMP(3),
ADD COLUMN     "shippingMethod" TEXT,
ADD COLUMN     "stockCommittedAt" TIMESTAMP(3),
ADD COLUMN     "stockReleasedAt" TIMESTAMP(3);
