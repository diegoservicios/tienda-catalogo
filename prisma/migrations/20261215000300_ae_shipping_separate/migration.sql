-- Envío de AliExpress aparte sólo en ofertas cuyo precio ya no lo incluye
ALTER TABLE "SupplierOffer" ADD COLUMN     "shippingSeparate" BOOLEAN NOT NULL DEFAULT false;
