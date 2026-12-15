-- CreateEnum
CREATE TYPE "DimsSource" AS ENUM ('ESTIMATED', 'MERCADOLIBRE', 'MANUAL');

-- AlterTable
ALTER TABLE "Variant" ADD COLUMN     "dimsSource" "DimsSource";

-- Lo que ya estaba capturado se considera manual
UPDATE "Variant" SET "dimsSource" = 'MANUAL' WHERE "weightG" IS NOT NULL;
