# Catálogo tipo libro digital — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Página `/catalogo` que se hojea como libro (capítulo por aparato → sección por marca del aparato) y un PDF del mismo libro, prearmado y descargable, para mandar por WhatsApp.

**Architecture:** Un módulo puro (`book.ts`) convierte la lista de piezas en un libro ya paginado (`BookPage[]`); lo consumen igual el visor web (componente cliente) y el generador de PDF (`@react-pdf/renderer` en servidor). El PDF se arma en segundo plano (cron diario + botón en el panel), se guarda en la base de datos (tabla `CatalogPdf`) y una ruta lo sirve.

**Tech Stack:** Next.js 16 (App Router; leer `node_modules/next/dist/docs/` antes de escribir rutas, metadatos o `after`), Prisma 7 + Postgres, Tailwind 4, Vitest, `@react-pdf/renderer` 4, `sharp`.

**Spec:** `docs/superpowers/specs/2026-12-19-catalogo-libro-design.md`

## Global Constraints

- Sin precios, sin existencias, sin carrito en el libro ni en el PDF.
- Nunca mostrar el proveedor: ni "Mercado Libre", ni "AliExpress", ni `origin` en ningún dato que llegue al cliente.
- Entran productos `status = ACTIVE`, `inCatalog = true`, con ≥1 imagen, **tengan o no existencia**.
- "Marca" = marca del aparato (`CompatibleModel.brand`); respaldo `Product.brand` si no es genérica; si no, "Otras marcas".
- Marcas genéricas (comparación normalizada): `generica`, `generico`, `sin marca`, `universal`, `otra`, `otros`.
- Capítulos en el orden de `CATEGORIES` (`src/modules/catalog/categories.ts`); subcategoría → su padre; fuera de las 10 → "Otras refacciones" (al final).
- Colores: tokens de `src/app/globals.css` (`navy-*`, `brand-*`, `sky-brand`, `alert`); logo `public/logo.jpg`.
- PDF: tamaño carta vertical, 9 piezas por página, nombre `catalogo-servicios-especializados-AAAA-MM.pdf`, fotos JPEG máx. 400 px de lado, calidad 70.
- Respetar `prefers-reduced-motion` (sin animación de hoja).
- Textos de la interfaz en español.

## Review Focus

- Pieza cuya imagen remota (ML/AE) ya no existe o tarda: el PDF debe salir igual, con un recuadro gris en lugar de la foto (Task 5, test `fotoQueFalla`).
- Misma marca escrita distinto ("MABE", "Mabe ", "mabé"): una sola sección (Task 2, test de normalización).
- Pieza compatible con 3 marcas: aparece en las 3 secciones y en cada una solo los modelos de esa marca (Task 2).
- Catálogo vacío o capítulo sin piezas: el libro muestra portada, índice y contraportada sin capítulos vacíos ni errores (Task 2).
- Títulos muy largos o 40 modelos compatibles: la ficha recorta a 2 líneas y a 4 modelos + "+N más", sin romper la cuadrícula (Task 2 `compatLabel`, Task 4/5 estilos).

---

### Task 1: Campo `inCatalog`, tabla del PDF y casilla en el panel

**Files:**
- Modify: `prisma/schema.prisma`
- Create: `prisma/migrations/20261219000000_catalogo_libro/migration.sql` (con `npx prisma migrate dev --name catalogo_libro --create-only`, luego renombrar la carpeta a ese timestamp si difiere es aceptable)
- Modify: `src/modules/admin/actions.ts`, `src/app/admin/productos/ProductForm.tsx`, `src/app/admin/productos/[id]/page.tsx` (pasar el valor inicial)

**Interfaces:**
- Produces: `Product.inCatalog: boolean` (default `true`); modelo `CatalogPdf { id String @id @default(cuid()); data Bytes; bytes Int; pages Int; items Int; createdAt DateTime @default(now()) }`.

- [ ] **Step 1:** Agregar `inCatalog Boolean @default(true)` a `Product` y el modelo `CatalogPdf` al esquema.
- [ ] **Step 2:** Crear la migración y aplicarla en local: `npx prisma migrate dev --name catalogo_libro`. Esperado: "Your database is now in sync".
- [ ] **Step 3:** En el esquema zod del producto (`actions.ts`, junto a `featured`): `inCatalog: z.preprocess((v) => v === "on", z.boolean())`, y guardarlo en create/update igual que `featured`.
- [ ] **Step 4:** En `ProductForm.tsx`, casilla `name="inCatalog"` con texto "Mostrar en el catálogo (libro y PDF)", `defaultChecked={v.inCatalog ?? true}`, junto a "Producto destacado".
- [ ] **Step 5:** `npm run typecheck && npm test`. Esperado: sin errores.
- [ ] **Step 6:** Commit: `git add prisma src/modules/admin/actions.ts src/app/admin/productos && git commit -m "Catálogo: campo inCatalog y tabla CatalogPdf"`

---

### Task 2: Armado del libro (módulo puro)

**Files:**
- Create: `src/modules/catalog/book.ts`
- Test: `src/modules/catalog/book.test.ts`

**Interfaces:**
- Produces:
```ts
export type BookItem = {
  id: string; slug: string; title: string; image: string;
  partNumbers: string[];
  categorySlug: string | null;       // ya subida al padre por el cargador (Task 3)
  productBrand: string | null;
  compatible: { brand: string | null; model: string }[];
};
export type BookEntry = { id: string; slug: string; title: string; image: string; partNumbers: string[]; models: string[] };
export type BookSection = { brand: string; entries: BookEntry[] };          // brand "Otras marcas" va al final
export type BookChapter = { slug: string; name: string; description: string; sections: BookSection[] }; // slug "otras" = "Otras refacciones"
export type BookPage =
  | { kind: "cover" }
  | { kind: "index"; chapters: { slug: string; name: string; page: number }[] }
  | { kind: "chapter"; chapter: { slug: string; name: string; description: string; brands: string[] } }
  | { kind: "items"; chapterName: string; brand: string; continued: boolean; entries: BookEntry[] }
  | { kind: "back" };
export const OTHER_BRANDS = "Otras marcas";
export function normalizeBrand(raw: string | null | undefined): string | null; // null si vacía o genérica
export function buildChapters(items: BookItem[]): BookChapter[];
export function paginate(chapters: BookChapter[], perPage?: number): BookPage[]; // perPage default 9
export function compatLabel(models: string[], max?: number): string;        // max default 4
```

Reglas: `normalizeBrand` quita espacios sobrantes, compara sin acentos ni mayúsculas, devuelve la forma con Mayúscula Inicial salvo que sea de ≤3 letras (`LG`, `GE`) que va en mayúsculas. Las secciones se ordenan alfabéticamente con "Otras marcas" al final; las entradas por título. Una página `items` nunca mezcla marcas; si una sección pasa de `perPage`, sigue en otra página con `continued: true`. En `paginate`, la página 1 es la portada, la 2 el índice; `index.chapters[].page` apunta a la página `chapter` (1-based).

- [ ] **Step 1: Write the failing tests** (`book.test.ts`, estilo `describe/it` como `brands.test.ts`):
  - `normalizeBrand`: `"MABE"`, `" Mabe "`, `"mabé"` → `"Mabe"`; `"lg"` → `"LG"`; `"Genérica"`, `"SIN MARCA"`, `""`, `null` → `null`.
  - Pieza con compatibles `[{Mabe,"RM1"},{GE,"G2"},{mabe,"RM3"}]` en refrigeración → sale en sección `GE` con `models ["G2"]` y en `Mabe` con `["RM1","RM3"]`.
  - Pieza sin compatibles y `productBrand "Genérica"` → sección `"Otras marcas"`, que es la última del capítulo.
  - Pieza sin compatibles y `productBrand "Whirlpool"` → sección `Whirlpool`.
  - `categorySlug null` o `"zzz"` → capítulo `{ slug: "otras", name: "Otras refacciones" }`, el último.
  - Capítulos vacíos no aparecen; el orden sigue `CATEGORIES`.
  - `paginate([])` → `[cover, index(chapters: []), back]`.
  - 20 entradas de una marca con `perPage 9` → 3 páginas `items` (9, 9, 2), la 2ª y 3ª con `continued: true`.
  - `index.chapters[0].page` es el índice (1-based) de la página `chapter` correspondiente.
  - `compatLabel(["a","b","c","d","e","f"])` → `"a, b, c, d +2 más"`; `compatLabel([])` → `""`.
- [ ] **Step 2:** `npx vitest run src/modules/catalog/book.test.ts`. Esperado: FAIL (módulo no existe).
- [ ] **Step 3:** Implementar `book.ts` con las firmas de arriba (sin `server-only`: es puro y se usa en cliente).
- [ ] **Step 4:** `npx vitest run src/modules/catalog/book.test.ts`. Esperado: PASS.
- [ ] **Step 5:** Commit: `git add src/modules/catalog/book.ts src/modules/catalog/book.test.ts && git commit -m "Catálogo: armado y paginación del libro"`

---

### Task 3: Cargar las piezas desde la base de datos

**Files:**
- Create: `src/modules/catalog/book-data.ts` (`import "server-only"`)
- Test: `src/modules/catalog/book-data.test.ts` (solo la función pura `toBookItem`)

**Interfaces:**
- Consumes: `BookItem` (Task 2), `db`, `Product.inCatalog` (Task 1).
- Produces:
```ts
export function toBookItem(row: CatalogRow): BookItem | null; // null si no hay imagen
export async function loadBookItems(): Promise<BookItem[]>;
export async function catalogIssues(): Promise<{ noCategory: number; noBrand: number }>;
```
`CatalogRow` = forma del `findMany` con `where: { status: "ACTIVE", inCatalog: true }` e `include: { category: { include: { parent: true } }, brand: true, images: { orderBy: { sortOrder: "asc" }, take: 1 }, compatible: true }`. `categorySlug` = `category.parent?.slug ?? category.slug`. `noBrand` = piezas sin compatibles con marca y con `normalizeBrand(product.brand) === null`.

- [ ] **Step 1: Failing tests** para `toBookItem`: sin imágenes → `null`; con subcategoría cuyo padre es `refrigeracion` → `categorySlug "refrigeracion"`; el resultado no tiene las claves `origin`, `price`, `status` (`expect(Object.keys(item)).not.toContain("origin")`).
- [ ] **Step 2:** `npx vitest run src/modules/catalog/book-data.test.ts` → FAIL.
- [ ] **Step 3:** Implementar las tres funciones.
- [ ] **Step 4:** `npx vitest run src/modules/catalog/book-data.test.ts` → PASS; `npm run typecheck` sin errores.
- [ ] **Step 5:** Commit: `git add src/modules/catalog/book-data* && git commit -m "Catálogo: cargar piezas del libro"`

---

### Task 4: Libro web en `/catalogo`

**Files:**
- Create: `src/app/(tienda)/catalogo/page.tsx` (servidor), `src/components/book/BookViewer.tsx` (cliente), `src/components/book/BookPageView.tsx`, `src/app/(tienda)/catalogo/opengraph-image.tsx`
- Modify: `src/components/Header.tsx` y `src/components/Footer.tsx` (enlace "Catálogo"), `src/app/sitemap.ts`

**Interfaces:**
- Consumes: `loadBookItems`, `buildChapters`, `paginate`, `compatLabel`, `getCompany()`, `whatsappUrl(number, text)` de `src/modules/quotes/message.ts`, `CATEGORY_ART` de `ApplianceArt`.
- Produces: `<BookViewer pages={BookPage[]} whatsapp={string|null} pdfHref="/catalogo/pdf" />`.

Comportamiento: `page.tsx` arma las páginas en el servidor (`export const revalidate = 3600`) y las pasa al visor. Visor: una página por vista bajo 768 px, doble página arriba; voltear con deslizar (pointer events), flechas en pantalla y teclas ←/→; índice clicable salta a `page`; giro de hoja con CSS 3D (`rotateY`, `--ease-out-soft`) y sin animación con `prefers-reduced-motion`; solo se montan imágenes de la vista actual ±2 páginas (`loading="lazy"`). Ficha: foto, título (2 líneas máx.), números de parte, `compatLabel(models)`, enlace "Preguntar por WhatsApp" con texto `Hola, ¿tienen disponible ${title}${partNumbers[0] ? ` (${partNumbers[0]})` : ""}?`. Botón fijo "Descargar PDF". Metadatos: título "Catálogo de refacciones", descripción, `openGraph` con la imagen generada (fondo `navy-900`, logo, "Catálogo de refacciones").

- [ ] **Step 1:** Implementar `BookPageView` (render de cada `kind`) y `BookViewer`.
- [ ] **Step 2:** Implementar `page.tsx`, `opengraph-image.tsx`, enlaces y sitemap.
- [ ] **Step 3:** `npm run typecheck && npm test` sin errores.
- [ ] **Step 4:** Verificar en el navegador con el servidor de desarrollo: `/catalogo` en 375×812 y en escritorio; pasar páginas con flechas y teclado; el índice salta al capítulo; el enlace de WhatsApp lleva el texto; con movimiento reducido no hay animación; sin errores en consola. Captura de pantalla.
- [ ] **Step 5:** Commit: `git add src/app/(tienda)/catalogo src/components/book src/components/Header.tsx src/components/Footer.tsx src/app/sitemap.ts && git commit -m "Catálogo: libro web en /catalogo"`

---

### Task 5: PDF prearmado, cron y panel

**Files:**
- Create: `src/modules/catalog/book-pdf.tsx` (`server-only`), `src/modules/catalog/book-images.ts`, `src/modules/catalog/book-images.test.ts`, `src/app/catalogo/pdf/route.ts` (fuera del grupo `(tienda)` para no cargar el layout), `src/app/api/cron/catalogo/route.ts`, `src/app/admin/catalogo/page.tsx`, `src/modules/catalog/book-actions.ts`
- Modify: `package.json` (agregar `@react-pdf/renderer`, `sharp`), `vercel.json` (cron `{ "path": "/api/cron/catalogo", "schedule": "0 10 * * *" }`), `src/app/admin/layout.tsx` (enlace "Catálogo")

**Interfaces:**
- Consumes: `loadBookItems`, `buildChapters`, `paginate`, `compatLabel`, `catalogIssues`, `CatalogPdf`.
- Produces:
```ts
// book-images.ts
export async function toPdfJpeg(url: string, fetcher?: typeof fetch): Promise<Buffer | null>; // null si falla
// book-pdf.tsx
export async function renderCatalogPdf(pages: BookPage[], company: { whatsapp: string | null; name: string }): Promise<{ data: Buffer; pages: number }>;
export async function regenerateCatalogPdf(): Promise<{ bytes: number; pages: number; items: number }>; // guarda en CatalogPdf y borra las versiones anteriores
// book-actions.ts
export async function regenerateCatalogPdfAction(): Promise<void>; // requireAdmin + audit
```

Detalles: `toPdfJpeg` descarga con timeout de 8 s, convierte con `sharp(buf).resize(400, 400, { fit: "inside" }).jpeg({ quality: 70 })`; URLs `/media/...` se leen con `localPathFor`. Las imágenes se procesan con concurrencia 8. `renderCatalogPdf` usa `@react-pdf/renderer` (`renderToBuffer`), carta, mismas páginas que `paginate`, pie con WhatsApp y número de página, fichas en cuadrícula 3×3, enlace `Link` a WhatsApp por ficha. Si una foto es `null`, recuadro gris `#e2e8f0`. Ruta `/catalogo/pdf`: lee el `CatalogPdf` más reciente; responde `application/pdf` con `Content-Disposition: inline; filename="catalogo-servicios-especializados-AAAA-MM.pdf"` y `Cache-Control: public, max-age=3600`; si no hay ninguno, lo genera en ese momento. Cron: mismo chequeo de `CRON_SECRET` que `api/cron/aliexpress`, `export const maxDuration = 300`. Panel `/admin/catalogo`: fecha, páginas, peso y piezas del último PDF; botón "Regenerar PDF"; aviso con `catalogIssues()` y enlace a `/admin/productos`; enlace a `/catalogo`.

- [ ] **Step 1: Failing tests** (`book-images.test.ts`) para `toPdfJpeg` con un `fetcher` falso: respuesta 404 → `null` (test `fotoQueFalla`); fetch que lanza error → `null`; un PNG de 1000×500 generado con `sharp` → JPEG (empieza con `FF D8 FF`) de ancho 400.
- [ ] **Step 2:** `npm install @react-pdf/renderer sharp`, luego `npx vitest run src/modules/catalog/book-images.test.ts` → FAIL.
- [ ] **Step 3:** Implementar `book-images.ts` → el test pasa.
- [ ] **Step 4:** Implementar `book-pdf.tsx`, `book-actions.ts`, la ruta, el cron, `vercel.json` y la página del panel.
- [ ] **Step 5:** `npm run typecheck && npm test` sin errores.
- [ ] **Step 6:** Verificar: en el panel, "Regenerar PDF"; abrir `/catalogo/pdf`; revisar que el índice apunte a las páginas correctas, que no salgan precios ni proveedor, y anotar peso y páginas (meta: < 10 MB). Llamar al cron sin token → 401.
- [ ] **Step 7:** Commit: `git add package.json package-lock.json vercel.json src/modules/catalog src/app/catalogo src/app/api/cron/catalogo src/app/admin && git commit -m "Catálogo: PDF prearmado, cron diario y panel"`
