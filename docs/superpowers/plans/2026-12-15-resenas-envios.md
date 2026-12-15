# Reseñas, envío AliExpress aparte y empaques Skydropx — plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reseñas (tienda/ML/AliExpress) con video, envío AliExpress cobrado aparte y paquetes Skydropx calculados con tipos de empaque.

**Architecture:** Lógica pura y probada en módulos pequeños (`shipping/packing.ts`, `aliexpress/shipping.ts`, `reviews/*`), cableada a los servicios existentes (`shipping/service.ts`, `orders/service.ts`) y a páginas App Router. Migraciones Prisma escritas a mano (ver nota del README).

**Tech Stack:** Next.js (App Router, server actions), Prisma 7 + PostgreSQL (Neon), zod, Vitest, Tailwind, Cloudinary (subida firmada directa desde el navegador).

**Spec:** `docs/superpowers/specs/2026-12-15-resenas-envios-design.md`

## Global Constraints
- Textos de la UI en español de México, estilo actual de la tienda.
- Empaques por defecto: Sobre burbuja 25×18×3 cm/20 g/máx 1 kg; Caja chica 20×15×10/120 g/3 kg; Caja mediana 30×25×15/250 g/8 kg; Caja grande 40×30×25/450 g/20 kg.
- Holgura de volumen: ×1.25.
- Reseñas: 1–5 estrellas, texto ≤ 2000, video ≤ 50 MB (MP4/MOV/WebM), 1 por `orderItemId`, se publican al instante; sólo pedidos `DELIVERED`.
- Reseñas importadas siempre con etiqueta de origen.
- Precios publicados de AliExpress sólo cambian con confirmación en el panel.
- Validación con zod en toda acción; acciones de panel con `requireStaff`/`requireAdmin` y `audit`.

## Review Focus
- Carrito mixto (propio + AliExpress) con "recoger en tienda": AliExpress sigue cobrando su envío; el propio es $0.
- Producto propio sin peso ni medidas: se usa estimado por categoría; si no hay, error claro (no cotiza en $0).
- Pieza más grande que la caja grande: se cotiza como paquete a la medida de la pieza, no se rompe.
- Recotizar guía de un pedido viejo (settings `box` antiguo sin `boxes`): se migra en lectura a un empaque.
- URL de video que no es de la cuenta/carpeta Cloudinary esperada: se rechaza.

---

### Task 1: Empaques y paquetes múltiples
**Files:** Create `src/modules/shipping/packing.ts`, `src/modules/shipping/packing.test.ts`. Modify `src/lib/settings.ts`, `src/modules/shipping/service.ts`, `src/modules/shipping/skydropx.ts`, `src/modules/shipping/actions.ts`, `src/app/admin/configuracion/page.tsx`.
**Interfaces (Produces):**
- `interface BoxType { id: string; name: string; lengthCm: number; widthCm: number; heightCm: number; emptyWeightG: number; maxWeightG: number }`
- `DEFAULT_BOXES: BoxType[]` (los 4 del spec); `SkydropxSettings.boxes: BoxType[]` (en lectura: si `boxes` vacío y existe `box` antiguo → un empaque "Caja estándar" con `packagingWeightG`).
- `planParcels(items: PackItem[], boxes: BoxType[], fill = 1.25): PlannedParcel[]` con `PackItem { title; qty; weightG; dims: [number, number, number] | null }` y `PlannedParcel { box: string; length; width; height; weightKg }`.
- `buildParcels(items: ParcelItem[], s): sky.Parcel[]` reemplaza `buildParcel`.
- `sky.quoteRates(from, to, parcels: Parcel[], carriers)`; `sky.createShipment({... packages: number})` genera `packages` 1..n.
- [ ] Tests: una pieza chica → "Sobre burbuja"; 10 piezas medianas → caja mayor; peso > máx de sobre → caja chica; volumen mayor que caja grande → 2+ paquetes; pieza de 60 cm → paquete a medida; sin dims → volumen por peso (1 cm³ por g, mínimo) usando estimado.
- [ ] Implementar, cablear checkout y guía, UI de empaques (tabla editable de 4–8 filas) en Configuración → Paquetería.
- [ ] `npx vitest run` y `npx tsc --noEmit` pasan. Commit.

### Task 2: Pesos y medidas por producto
**Files:** Create `prisma/migrations/20261215000000_dims_reviews_ae_shipping/migration.sql` (compartida con tareas 3–4), `src/modules/catalog/dims.ts` (+test), `src/app/admin/productos/medidas/page.tsx`, `MeasuresTable.tsx`. Modify `prisma/schema.prisma`, `src/modules/admin/actions.ts`, `src/modules/mercadolibre/client.ts`, admin nav.
**Interfaces:** `enum DimsSource { ESTIMATED MERCADOLIBRE MANUAL }`, `Variant.dimsSource DimsSource?`; `estimateDims(p: { sku; title; categorySlug }): { weightG; l; w; h } | null` (tabla por SKU de los 20 productos + reglas por palabra/categoría); acciones `applyEstimatesAction` (sólo variantes sin peso o ESTIMATED), `saveMeasuresAction` (marca MANUAL), `importMeliDimsAction` (atributos `SELLER_PACKAGE_*`/`PACKAGE_*` del item ML → MERCADOLIBRE).
- [ ] Tests de `estimateDims` (relay ≈ 40 g; quemador ≈ 650 g; desconocido de categoría microondas → default de categoría).
- [ ] Página con tabla editable, fuente de cada dato y botones. Commit.

### Task 3: Envío de AliExpress aparte
**Files:** Create `src/modules/aliexpress/shipping.ts` (+test), `src/app/admin/aliexpress/RepriceBox.tsx`. Modify schema (`FulfillmentOrder.shippingCharge Decimal @default(0)`), `orders/service.ts`, `shipping/service.ts` (quoteCheckout devuelve `aliexpress?: { price; minDays; maxDays }` y `included` desaparece), `CheckoutForm.tsx`, `checkout/page.tsx`, `aliexpress/importer.ts` (precio = producto × margen; cost = producto), sync (cost = producto), `aliexpress/actions.ts` (reprice preview/apply), `PurchaseBox`/`DeliveryBadge`.
**Interfaces:** `aeShippingCharge(lines: { qty; shippingCost; marginPercent; estDaysMin; estDaysMax }[]): { price: number; minDays: number | null; maxDays: number | null }` (precio = ceil(Σ fee×qty×(1+margen))); `getAeShippingForLines(lines: {variantId; qty}[])` lee `SupplierOffer`.
- [ ] Tests: 2 líneas suman; margen nulo = 0 %; días = máx de máximos; envío gratis de AliExpress = 0.
- [ ] createOrder: `shipping = propio + aliexpress`; guarda `shippingCharge` por paquete; Mercado Pago recibe total. Pickup no anula AliExpress.
- [ ] Checkout muestra dos renglones. Reprice con vista previa y confirmación. Commit.

### Task 4: Reseñas — datos, ficha y formulario
**Files:** Create `src/modules/reviews/{repository.ts,actions.ts,eligibility.ts,eligibility.test.ts,video.ts,video.test.ts}`, `src/components/reviews/{Stars.tsx,ReviewList.tsx,ReviewForm.tsx}`, `src/app/(tienda)/producto/[slug]/resena/page.tsx`. Modify schema (`Review`, `ReviewSource`, `Product.ratingAvg/ratingCount`), `producto/[slug]/page.tsx`, `ProductCard.tsx`, `cuenta/pedidos/page.tsx`, `lib/storage.ts` (firma de video).
**Interfaces:** `recomputeRating(productId)`; `eligibleItems(userId, productId)`; `signVideoUpload(userId) → { cloudName; apiKey; timestamp; signature; folder }`; `isOurVideoUrl(url, cloudName, folder): boolean`; `createReviewAction(_, fd)`.
- [ ] Tests: elegible sólo DELIVERED y sin reseña; `isOurVideoUrl` acepta `https://res.cloudinary.com/<cloud>/video/upload/.../resenas/...` y rechaza otro dominio/cloud/carpeta.
- [ ] Ficha: resumen + lista (10 por página, filtro con video), botón para elegibles. Commit.

### Task 5: Reseñas — panel e importaciones
**Files:** Create `src/app/admin/resenas/{page.tsx,ImportAe.tsx}`, `src/modules/reviews/{import-csv.ts,import-csv.test.ts,meli.ts}`. Modify `mercadolibre/client.ts`, admin nav.
**Interfaces:** `parseReviewRows(text: string): { rows: ReviewRow[]; errors: string[] }` (CSV `sku,estrellas,texto,nombre,fecha` o TSV pegado); `importMeliReviews(): { added; skipped }` vía `GET /reviews/item/{id}` con `externalId` único; `toggleReviewHiddenAction`.
- [ ] Tests del parser (comillas, estrellas fuera de rango, sku vacío, fecha inválida → hoy).
- [ ] Página con filtros, ocultar/mostrar, importar ML, pegar AliExpress con vista previa. Commit.

### Task 6: Verificación y publicación
- [ ] `npx vitest run`, `npx tsc --noEmit`, `npm run build` limpios.
- [ ] Revisión final de la rama. Push a `main` → Vercel; migración aplicada en Neon (`prisma migrate deploy`); revisar despliegue y logs.
