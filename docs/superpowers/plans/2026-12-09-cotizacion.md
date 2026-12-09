# Cotización por WhatsApp — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** El cliente arma una lista de piezas, la envía por WhatsApp al negocio con sus datos, y queda guardada con folio en `/admin/cotizaciones`.

**Architecture:** Lista en el navegador (`QuoteProvider`, igual que `CartProvider`), página `/cotizacion` que llama a una server action; la acción revalida precios en la base, guarda `QuoteRequest` y devuelve el texto; el navegador navega a `wa.me`. Panel en `/admin/cotizaciones` con el patrón de `/admin/mensajes`.

**Tech Stack:** Next.js 16 (App Router, server actions), Prisma 7 + PostgreSQL (Neon), zod 4, Tailwind 4, lucide-react. Pruebas: Vitest (nuevo, solo devDependency).

**Spec:** `docs/superpowers/specs/2026-12-09-cotizacion-design.md`

## Global Constraints

- Solo WhatsApp. No hay botón ni campo de correo; la empresa no publica teléfono de llamadas ni correo.
- WhatsApp de la empresa sale de `getCompany().whatsapp` (hoy `529934513689`); nunca se escribe fijo en el código.
- Folio `COT-` + número de 4 dígitos con ceros (`COT-0001`), secuencial.
- Máx. 30 líneas por cotización; cantidad 1–99 por línea; máx. 5 envíos por teléfono por hora.
- Precios en el mensaje: "aprox." / "Total aprox.: … (IVA incluido, sin envío)".
- Clave de `localStorage`: `se-quote-v1`. El carrito (`se-cart-v2`) no cambia.
- Textos de la interfaz en español de México.
- Campo trampa anti-bots `website`, como en Contacto.

## Review Focus

1. Precio o producto cambió después de agregarlo a la lista → el mensaje y la base usan el precio actual de la base; los SKU que ya no existen se omiten; si no queda ninguno, error "Las piezas de tu lista ya no están disponibles". (Test en Task 2.)
2. Nombres o comentarios con `&`, `#`, `?`, acentos, saltos de línea o emojis → el enlace de WhatsApp los conserva intactos. (Test en Task 1.)
3. Cantidades fuera de rango, lista vacía o más de 30 líneas → se rechaza con mensaje claro, no se guarda nada. (Test en Task 2.)
4. WhatsApp de la empresa sin configurar → `/cotizacion` muestra aviso y el botón queda deshabilitado; la acción también responde error. (Verificación manual en Task 4.)
5. Doble clic en "Enviar por WhatsApp" o bloqueador de ventanas emergentes → un solo registro; se navega con `window.location.href` (no `window.open`) y el botón se deshabilita mientras procesa. (Verificación manual en Task 4.)

---

### Task 1: Vitest + armado del mensaje

**Files:**
- Modify: `package.json` (devDependency `vitest`, script `"test": "vitest run"`)
- Create: `vitest.config.ts` (alias `@` → `src`)
- Create: `src/modules/quotes/message.ts`
- Test: `src/modules/quotes/message.test.ts`

**Interfaces:**
- Produces:
  - `type QuoteLineInput = { sku: string; title: string; price: number; qty: number }`
  - `type QuoteMessageInput = { folio: string; name: string; phone: string; appliance?: string | null; postalCode?: string | null; notes?: string | null; items: QuoteLineInput[] }`
  - `formatFolio(n: number): string`
  - `quoteTotal(items: QuoteLineInput[]): number`
  - `buildQuoteMessage(q: QuoteMessageInput): string`
  - `whatsappUrl(number: string, text: string): string`

- [ ] **Step 1: Instalar Vitest y configurar**

Run: `npm i -D vitest` y agregar script `test`. `vitest.config.ts` con `resolve.alias: { "@": path.resolve(__dirname, "src") }`.

- [ ] **Step 2: Escribir las pruebas que fallan**

```ts
import { describe, expect, it } from "vitest";
import { buildQuoteMessage, formatFolio, quoteTotal, whatsappUrl } from "./message";

const items = [
  { sku: "EAU63103301", title: "Bomba de desagüe LG", price: 450, qty: 2 },
  { sku: "WR50X10068", title: "Termostato Mabe", price: 320, qty: 1 },
];

describe("formatFolio", () => {
  it("rellena a 4 dígitos", () => expect(formatFolio(12)).toBe("COT-0012"));
  it("no recorta números grandes", () => expect(formatFolio(12345)).toBe("COT-12345"));
});

describe("quoteTotal", () => {
  it("suma precio × cantidad", () => expect(quoteTotal(items)).toBe(1220));
});

describe("buildQuoteMessage", () => {
  const msg = buildQuoteMessage({ folio: "COT-0012", name: "Juan Pérez", phone: "9931112233", appliance: "LG WT13", postalCode: "86000", notes: "Urge", items });
  it("incluye folio, líneas y total", () => {
    expect(msg).toContain("Hola, quiero cotizar (folio COT-0012):");
    expect(msg).toContain("• 2 × Bomba de desagüe LG — EAU63103301 — $450.00 c/u");
    expect(msg).toContain("• 1 × Termostato Mabe — WR50X10068 — $320.00");
    expect(msg).toContain("Total aprox.: $1,220.00 (IVA incluido, sin envío)");
    expect(msg).toContain("Nombre: Juan Pérez · Tel: 9931112233 · Aparato: LG WT13 · C.P. 86000");
    expect(msg).toContain("Comentarios: Urge");
  });
  it("omite datos opcionales vacíos", () => {
    const m = buildQuoteMessage({ folio: "COT-0001", name: "Ana", phone: "1", items: [items[1]] });
    expect(m).not.toContain("Aparato:");
    expect(m).not.toContain("C.P.");
    expect(m).not.toContain("Comentarios:");
  });
});

describe("whatsappUrl", () => {
  it("usa solo dígitos y codifica el texto", () => {
    const text = "Hola & adiós #1?\nñ 😀";
    const url = whatsappUrl("+52 993 451 3689", text);
    expect(url.startsWith("https://wa.me/529934513689?text=")).toBe(true);
    expect(decodeURIComponent(url.split("?text=")[1])).toBe(text);
  });
});
```

- [ ] **Step 3: Correr y ver que fallan**

Run: `npm test` — Expected: FAIL, no se encuentra `./message`.

- [ ] **Step 4: Implementar `src/modules/quotes/message.ts`**

Precios con `formatMXN` de `@/lib/format` (nota: `Intl` es-MX da `$1,220.00`). Línea con `c/u` solo cuando `qty > 1`. Línea de datos une con ` · ` solo los presentes. `whatsappUrl` quita todo lo que no sea dígito y usa `encodeURIComponent`.

- [ ] **Step 5: Correr y ver que pasan** — Run: `npm test` — Expected: PASS.

- [ ] **Step 6: Commit** — `git add package.json package-lock.json vitest.config.ts src/modules/quotes && git commit -m "Cotización: armado del mensaje de WhatsApp + Vitest"`

---

### Task 2: Base de datos y acción de envío

**Files:**
- Modify: `prisma/schema.prisma` (modelos nuevos)
- Create: `prisma/migrations/<timestamp>_cotizaciones/migration.sql`
- Create: `src/modules/quotes/schema.ts` (validación zod, sin acceso a BD)
- Create: `src/modules/quotes/actions.ts` (`"use server"`)
- Test: `src/modules/quotes/schema.test.ts`

**Interfaces:**
- Consumes: `formatFolio`, `buildQuoteMessage`, `whatsappUrl`, `quoteTotal` (Task 1); `getCompany()` de `@/lib/settings`; `db` de `@/lib/db`.
- Produces:
  - Prisma: `QuoteRequest { id String @id @default(cuid()); number Int @unique @default(autoincrement()); name String; phone String; appliance String?; postalCode String?; notes String?; status String @default("NEW"); total Decimal @db.Decimal(12,2); createdAt DateTime @default(now()); items QuoteRequestItem[]; @@index([phone, createdAt]) }` y `QuoteRequestItem { id String @id @default(cuid()); quoteId String; quote QuoteRequest @relation(fields:[quoteId], references:[id], onDelete: Cascade); sku String; title String; price Decimal @db.Decimal(12,2); qty Int }`. Estados: `NEW | ANSWERED | WON | LOST`.
  - `quoteInputSchema` (zod) y `type QuoteInput = { name: string; phone: string; appliance?: string; postalCode?: string; notes?: string; items: { sku: string; qty: number }[] }`
  - `pickAvailableLines(items: {sku:string;qty:number}[], found: Map<string,{title:string;price:number}>): QuoteLineInput[]` (en `schema.ts`, pura)
  - `submitQuoteAction(input: QuoteInput & { website?: string }): Promise<{ ok: true; folio: string; url: string } | { ok: false; error: string }>`

- [ ] **Step 1: Pruebas que fallan (`schema.test.ts`)**

```ts
it("rechaza lista vacía", () => expect(quoteInputSchema.safeParse({ ...base, items: [] }).success).toBe(false));
it("rechaza más de 30 líneas", () => expect(quoteInputSchema.safeParse({ ...base, items: Array.from({ length: 31 }, (_, i) => ({ sku: `S${i}`, qty: 1 })) }).success).toBe(false));
it("rechaza qty 0 y 100", () => { /* qty: 0 → false; qty: 100 → false; qty: 99 → true */ });
it("exige nombre (≥2) y teléfono (≥8 dígitos)", () => { /* name "A" → false; phone "123" → false */ });
it("pickAvailableLines usa precio y título de la base y omite SKU inexistentes", () => {
  const found = new Map([["A", { title: "Nuevo título", price: 500 }]]);
  expect(pickAvailableLines([{ sku: "A", qty: 2 }, { sku: "X", qty: 1 }], found))
    .toEqual([{ sku: "A", title: "Nuevo título", price: 500, qty: 2 }]);
});
```
(`base = { name: "Juan", phone: "9931112233", items: [{ sku: "A", qty: 1 }] }`)

- [ ] **Step 2: Correr** — `npm test` — Expected: FAIL (no existe `./schema`).

- [ ] **Step 3: Implementar `schema.ts`** — strings con `.trim()`; `appliance` ≤120, `postalCode` 5 dígitos opcional, `notes` ≤1000, `name` 2–80, `phone` con 8–15 dígitos tras quitar no-dígitos; `items` 1–30, `qty` entero 1–99.

- [ ] **Step 4: Correr** — `npm test` — Expected: PASS.

- [ ] **Step 5: Modelos + migración**

Agregar los modelos al schema. Generar SQL con `npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script` (si el flag difiere en esta versión, ver `npx prisma migrate diff --help`) y guardarlo en la carpeta de migración. Aplicar con `DATABASE_URL=<DATABASE_URL_UNPOOLED> npx prisma migrate deploy` (Neon, rama production; hoy sin cotizaciones). Expected: "All migrations have been successfully applied", y `npx prisma generate` sin errores.

- [ ] **Step 6: Implementar `submitQuoteAction`**

Orden: si `website` → `{ok:false,error:"No se pudo enviar."}`; validar; `getCompany().whatsapp` vacío → error "Por ahora no podemos recibir cotizaciones por WhatsApp."; límite 5 por `phone` en la última hora → error "Ya recibimos tus cotizaciones. Te responderemos pronto por WhatsApp."; leer variantes por SKU (`db.variant.findMany({ where: { sku: { in } }, include: { product: { select: { title: true, status: true } } } })`, solo producto `ACTIVE`; título como en `AddToCart`); `pickAvailableLines`; si vacío → error de Review Focus 1; crear `QuoteRequest` con items y total; folio con `formatFolio(number)`; devolver `url = whatsappUrl(company.whatsapp, buildQuoteMessage(...))`.

- [ ] **Step 7: Verificar** — `npm run typecheck` y `npm test` — Expected: sin errores, PASS.

- [ ] **Step 8: Commit** — `git add prisma src/modules/quotes && git commit -m "Cotización: modelo, migración y acción de envío"`

---

### Task 3: Lista de cotización en el navegador

**Files:**
- Create: `src/components/quote/QuoteProvider.tsx`, `src/components/quote/AddToQuote.tsx`, `src/components/quote/QuoteButton.tsx`
- Modify: `src/app/layout.tsx` (envolver con `QuoteProvider` dentro de `CartProvider`), `src/components/Header.tsx` (junto a `<CartButton />`), `src/components/PurchaseBox.tsx:54` (debajo de `AddToCart`), `src/components/ProductCard.tsx` (debajo de `AddToCart`)

**Interfaces:**
- Produces: `useQuote(): { lines: QuoteLine[]; count: number; total: number; ready: boolean; add(line: Omit<QuoteLine,"qty">, qty?: number): void; setQty(sku: string, qty: number): void; remove(sku: string): void; clear(): void }` con `QuoteLine = { sku: string; slug: string; title: string; price: number; qty: number }`; `<AddToQuote product variant? compact? />`; `<QuoteButton />`.

- [ ] **Step 1: `QuoteProvider`** — copia el patrón de `CartProvider` con clave `se-quote-v1`, sin `maxQty` (tope 99), máx. 30 líneas (ignorar `add` de un SKU nuevo si ya hay 30).
- [ ] **Step 2: `AddToQuote`** — botón secundario (borde, ícono `FileText`), texto "Agregar a cotización" / "Agregado ✓" 2.5 s; **disponible aunque esté agotado**; en tarjetas con varias variantes no se muestra (ya hay "Ver opciones").
- [ ] **Step 3: `QuoteButton`** — igual a `CartButton`, ícono `FileText`, texto "Cotización", enlace `/cotizacion`, contador = número de líneas.
- [ ] **Step 4: Conectar** en layout, Header, PurchaseBox y ProductCard.
- [ ] **Step 5: Verificar** — `npm run typecheck` sin errores; en `npm run dev`, agregar una pieza agotada y una disponible desde `/productos` y la ficha: el contador sube a 2 y persiste al recargar; el carrito no cambia.
- [ ] **Step 6: Commit** — `git commit -am "Cotización: lista en el navegador y botones"` (agregar los archivos nuevos).

---

### Task 4: Página `/cotizacion`

**Files:**
- Create: `src/app/(tienda)/cotizacion/page.tsx` (servidor: lee `getCompany()`, pasa `hasWhatsapp`), `src/app/(tienda)/cotizacion/QuoteForm.tsx` (cliente)

**Interfaces:**
- Consumes: `useQuote()` (Task 3), `submitQuoteAction` (Task 2), `formatMXN`, `inputCls`, `Notice`.

- [ ] **Step 1: Página** — título "Cotización"; lista vacía → mensaje + enlace a `/productos`. Tabla: pieza (enlace a ficha), SKU, cantidad editable (1–99), precio aprox., subtotal, quitar; "Total aprox. (IVA incluido, sin envío)".
- [ ] **Step 2: Formulario** — Nombre*, WhatsApp/Teléfono*, Marca y modelo del aparato, Código postal, Comentarios; campo trampa `website`; botón verde "Enviar por WhatsApp" (`MessageCircle`). Sin WhatsApp configurado: aviso y botón deshabilitado.
- [ ] **Step 3: Envío** — `useTransition`; botón deshabilitado y "Enviando…" mientras procesa; en `ok` → `clear()` y `window.location.href = url`; en error → `Notice`.
- [ ] **Step 4: Verificar en navegador** (`npm run dev` con `.env.local` → Neon): enviar una cotización con nombre "Juan & Ana #1" → se abre `wa.me/529934513689` con el texto correcto; la lista queda vacía; existe la fila en `QuoteRequest`. Doble clic rápido → 1 sola fila. Con `whatsapp` vacío (temporalmente) → aviso y botón deshabilitado. Sexto envío con el mismo teléfono en una hora → mensaje de límite.
- [ ] **Step 5: Commit** — `git commit -m "Cotización: página /cotizacion"`

---

### Task 5: Panel `/admin/cotizaciones`

**Files:**
- Create: `src/app/admin/cotizaciones/page.tsx`
- Modify: `src/modules/admin/actions.ts` (agregar `setQuoteStatusAction(fd: FormData): Promise<void>` con `requireStaff()`, valida estado ∈ `NEW|ANSWERED|WON|LOST`, `revalidatePath("/admin/cotizaciones")`), `src/app/admin/layout.tsx:28` (entrada "Cotizaciones", ícono `FileText`, badge con conteo `NEW`), `src/app/admin/page.tsx:16` (conteo de cotizaciones nuevas)

- [ ] **Step 1: Página** — mismo patrón que `/admin/mensajes`: tarjetas ordenadas por estado y fecha (100 más recientes) con folio, fecha, nombre, teléfono, aparato, C.P., comentarios, tabla de piezas y total; botón "Responder por WhatsApp" → `whatsappUrl(phone con prefijo 52 si trae 10 dígitos, "Hola {nombre}, sobre tu cotización {folio}: ")`; selector de estado (Nueva, Respondida, Ganada, Perdida).
- [ ] **Step 2: Menú y dashboard** — badge de nuevas como Mensajes.
- [ ] **Step 3: Verificar** — `npm run typecheck`; en navegador, la cotización de Task 4 aparece; cambiar estado a "Ganada" persiste al recargar; el badge baja.
- [ ] **Step 4: Commit** — `git commit -m "Cotización: panel de administración"`

---

### Task 6: Contacto y pie de página sin teléfono ni correo

**Files:**
- Modify: `src/app/(tienda)/contacto/page.tsx` (no mostrar filas vacías; WhatsApp como enlace `wa.me`; quitar el campo "Correo" requerido del formulario → pedir "WhatsApp o teléfono" obligatorio)
- Modify: `src/modules/contact/actions.ts` (correo opcional; límite por teléfono en lugar de correo)
- Modify: `src/components/Footer.tsx:30-35` (ocultar teléfono/correo vacíos en vez de "Por completar")
- Modify: `src/app/admin/mensajes/page.tsx` (mostrar teléfono con enlace a WhatsApp; correo solo si existe)
- Modify: `prisma/schema.prisma` (`ContactMessage.email String?`) + migración en la misma carpeta de Task 2 si aún no se aplicó, o una nueva `<timestamp>_contacto_sin_correo`

- [ ] **Step 1: Cambios** según la lista.
- [ ] **Step 2: Verificar** — `npm run typecheck`, `npm test`; en navegador `/contacto` y el pie no muestran "Por completar"; enviar un mensaje sin correo funciona y aparece en `/admin/mensajes`.
- [ ] **Step 3: Commit** — `git commit -m "Contacto: solo WhatsApp, sin teléfono ni correo"`

---

### Task 7: Verificación final y publicación

- [ ] **Step 1:** `npm test`, `npm run typecheck`, y `npm run build` sin `DATABASE_URL` (como en Vercel) — Expected: todo pasa.
- [ ] **Step 2:** Recorrido completo en navegador: agregar 3 piezas (una agotada) → enviar → ver en panel → marcar "Respondida".
- [ ] **Step 3:** Preguntar al dueño antes de `git push` (Vercel publica automáticamente al subir).
