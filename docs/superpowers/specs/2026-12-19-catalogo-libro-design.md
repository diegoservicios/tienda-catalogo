# Catálogo tipo libro digital — diseño

Fecha: 2026-12-19 · Estado: listo para aprobación · Enfoque elegido: C (libro web + PDF)

## Para qué es

El dueño quiere un catálogo con **solo las piezas que maneja** (lo que publica en Mercado Libre y
AliExpress y ya está importado a la tienda), con forma de **libro digital** con su logo y colores,
para **mandarlo por WhatsApp** a clientes y técnicos. No es para vender dentro del catálogo:
es una vitrina para que la gente vea qué tiene y le escriba por WhatsApp.

## Metas

- Un libro hojeable en la página `/catalogo`, que se comparte como enlace por WhatsApp
  (con vista previa: logo + título).
- Un **PDF** del mismo libro, descargable desde esa página y desde el panel, para mandarlo
  como archivo por WhatsApp.
- Organizado en dos niveles: **capítulo por aparato** → **sección por marca**.
- Con el logo (`public/logo.jpg`) y los colores ya definidos en `src/app/globals.css`
  (azul marino `navy-*`, verde del logo `brand-*`, azul `sky-brand`, rojo `alert`).
- Se arma solo con los productos de la tienda: lo que se importa aparece sin trabajo extra.

## No-metas

- Sin precios, sin existencias, sin botón de compra ni carrito dentro del libro.
- No se vuelve a conectar con Mercado Libre ni AliExpress: se usa lo que ya está importado.
- No reemplaza a `/productos` (la tienda sigue igual).

## Anti-metas (sería un fracaso aunque funcione)

- Que el PDF pese tanto que WhatsApp tarde o el cliente no lo pueda abrir en el celular.
- Que se vea en el libro de qué proveedor viene cada pieza (la tienda ya oculta esto al
  cliente desde el commit b2fef67; el libro debe respetarlo: nada de "AliExpress"/"Mercado Libre").
- Que salgan piezas que ya no maneja (borradores, pausadas, archivadas).
- Que se vea como página genérica en lugar de un libro con su marca.

## Qué datos existen hoy

- `Product` con `status` (`DRAFT | ACTIVE | PAUSED | ARCHIVED`), `category` (aparato),
  `brand`, `partNumbers`, `images` (ordenadas por `sortOrder`), `compatible` (modelos compatibles).
- Aparatos: 10 categorías fijas en `src/modules/catalog/categories.ts` con su orden;
  ilustraciones en `src/components/ApplianceArt.tsx` (`CATEGORY_ART`).
- Marca: el importador de Mercado Libre la llena (atributo `BRAND`); el de AliExpress **no**.
- Imágenes: JPG/PNG/WebP, en Cloudinary en producción o URLs externas de ML/AE.
- WhatsApp de la empresa: `getCompany().whatsapp`; ayuda de mensajes en `src/modules/quotes/message.ts`.

## Enfoques considerados

- **A. Solo enlace a un libro web.** Siempre al día, pero el cliente necesita internet y no se le queda guardado.
- **B. Solo PDF generado.** Se guarda y se reenvía, pero se queda viejo y hay que regenerarlo.
- **C. Ambos, con un solo diseño (elegido por el dueño).** Libro web en `/catalogo` + botón
  "Descargar PDF" que produce el mismo contenido. El dueño manda lo que convenga a cada cliente.

## Diseño

### Qué piezas entran
- Productos con `status = ACTIVE` y con al menos una imagen, **tengan o no existencia**
  (decisión del dueño: el libro dice "esto lo manejo"; sin precios ni stock).

### Qué es "marca" (decisión del dueño)
- Es la **marca del aparato** (Mabe, LG, Whirlpool…), tomada de `CompatibleModel.brand`.
- Una pieza compatible con varias marcas aparece en la sección de **cada** una de esas marcas
  dentro de su capítulo (en cada sección solo se listan los modelos de esa marca).
- Si la pieza no tiene modelos compatibles con marca, se usa `Product.brand` siempre que no sea
  genérica; si tampoco, va a "Otras marcas".
- Las marcas se normalizan (mayúsculas/acentos, p. ej. "MABE" = "Mabe") para no duplicar secciones.
- Nuevo campo `Product.inCatalog Boolean @default(true)`: casilla "Mostrar en el catálogo"
  en el formulario de producto del panel, para sacar piezas sin despublicarlas de la tienda.

### Estructura del libro (web y PDF, mismo orden)
1. **Portada:** fondo azul marino, logo, "Catálogo de refacciones", año, WhatsApp de la empresa.
2. **Índice:** lista de aparatos con número de página y su ilustración.
3. **Por cada aparato con piezas** (orden de `CATEGORIES`):
   - Portadilla del capítulo: nombre, ilustración, descripción corta y marcas que contiene.
   - **Por cada marca** (alfabético; las piezas sin marca van al final en "Otras marcas"):
     encabezado de la marca y luego las piezas en cuadrícula.
4. Piezas sin aparato: capítulo final "Otras refacciones".
5. **Contraportada:** logo, WhatsApp, enlace a la tienda.

### Ficha de cada pieza
Foto principal, nombre, números de parte (si hay) y hasta ~4 modelos compatibles ("+N más").
En la versión web, cada ficha tiene un enlace "Preguntar por WhatsApp" con el mensaje ya
escrito (nombre + número de parte). En el PDF, el número de WhatsApp va en el pie de cada
página (los enlaces dentro del PDF son opcionales: si la librería lo permite, la ficha enlaza
a WhatsApp también).

### Libro web (`/catalogo`)
- Efecto de pasar hoja; en celular una página a la vez y en computadora dos (doble página).
- Se hojea deslizando el dedo, con flechas en pantalla y con el teclado; índice que salta al capítulo.
- Imágenes con carga diferida (solo las páginas cercanas) para que abra rápido en celular.
- Metadatos para la vista previa de WhatsApp (Open Graph): imagen con logo + "Catálogo de refacciones".
- Botón fijo "Descargar PDF".
- Debe respetar "reducir movimiento" del sistema (sin animación de hoja).

### PDF
- Tamaño carta vertical, 6 a 9 piezas por página.
- Generado en el servidor (ruta tipo `/catalogo/pdf`); las fotos se reducen y se pasan a JPEG
  comprimido antes de incrustarlas para que el archivo quede ligero (meta: pocos MB).
- Nombre de archivo: `catalogo-servicios-especializados-AAAA-MM.pdf`.
- Se guarda en caché y se regenera cuando cambian los productos (o como máximo una vez al día).
- En el panel: botón "Descargar catálogo PDF" para que el dueño lo tenga a la mano.

### Panel
- Casilla "Mostrar en el catálogo" en el producto.
- Aviso en el panel con cuántas piezas del catálogo no tienen aparato o no tienen marca de
  aparato (sin modelos compatibles con marca), con enlace para corregirlas, porque si no caen
  en "Otras refacciones" / "Otras marcas".
- Botón "Regenerar PDF" y fecha de la última versión generada.

## Decisiones tomadas por Claude (revisables)
- **Tamaño:** SmartSelling reporta ~417 artículos de Mercado Libre (más los de AliExpress), así que
  el libro tendrá del orden de 500 piezas y 60–90 páginas. Por eso el PDF **no** se genera en
  la petición del cliente: se prearma en segundo plano (tarea programada diaria + botón
  "Regenerar" en el panel), se guarda en la base de datos (tabla `CatalogPdf`; Cloudinary
  bloquea por defecto la entrega de PDFs en cuentas gratuitas) y la
  página solo enlaza al último archivo. Si no cabe en el límite de tiempo de una función,
  se arma por capítulos y se une al final.
- **Código base:** rama `main` de `tienda-catalogo` (los colores del logo ya están ahí, PR #9).
  La carpeta suelta `tienda/` no se toca.
- **Capítulos:** se usan las 10 categorías de `CATEGORIES`; un producto en una subcategoría se
  sube a su categoría padre; si no cae en ninguna de las 10, va a "Otras refacciones".
- Marcas tipo "Genérica"/"Generico"/"Sin marca" se tratan como sin marca.

## Lo que queda a criterio de quien lo construya
- Librería para el PDF (p. ej. generación en servidor con React) y para el efecto de hoja
  (preferir algo ligero o CSS propio antes que una dependencia pesada).
- Cuántas piezas por página exactas según cómo se vea.
- Cómo invalidar la caché del PDF.
