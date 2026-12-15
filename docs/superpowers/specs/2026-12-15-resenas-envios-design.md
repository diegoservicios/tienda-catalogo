# Reseñas, envío de AliExpress aparte y empaques de Skydropx — diseño

Fecha: 2026-12-15 · Estado: propuesta (pendiente de aprobación)

## Intención
Dar confianza al comprador con reseñas reales en cada producto y cobrar el envío de forma
transparente según de dónde sale la pieza: lo de tu almacén por Skydropx (2–5 días) y lo de
AliExpress con su propio cargo y su propio plazo (2–4 semanas). Además, que la tarifa de
Skydropx sea correcta: elegir el empaque adecuado según las piezas y cantidades del pedido,
porque las paqueterías cobran por peso volumétrico.

## Metas
1. **Reseñas en la ficha**: promedio de estrellas, número de reseñas y lista (estrellas,
   comentario, video, fecha, nombre corto, etiqueta de origen *Tienda / Mercado Libre / AliExpress*).
   Promedio y estrellas también en la tarjeta del catálogo.
2. **Dejar reseña**: solo clientes que compraron el producto y cuyo pedido ya fue entregado.
   1–5 estrellas (obligatorio), comentario y un video opcional (máx. 50 MB, MP4/MOV/WebM).
   Una reseña por producto por pedido. **Se publica al instante, sin aprobación.**
3. **Panel → Reseñas**: lista con filtro por origen; ocultar/mostrar una reseña (no hay cola de aprobación).
   - "Traer de Mercado Libre": baja las reseñas de las publicaciones vinculadas.
   - "Agregar reseñas de AliExpress": formulario para pegar reseñas (producto, estrellas, texto,
     nombre, fecha) una por una o en bloque (CSV / texto pegado).
4. **Envío de AliExpress aparte (opción A)**: el precio del producto ya no incluye el envío;
   en el checkout aparece un renglón "Envío internacional AliExpress · $X · llega en N–M días"
   con el costo real de AliExpress × (1 + margen).
5. **Tipos de empaque**: catálogo editable en Configuración → Paquetería, precargado con:
   | Empaque | Medidas interiores | Peso vacío | Peso máx. |
   |---|---|---|---|
   | Sobre burbuja | 25×18×3 cm | 20 g | 1 kg |
   | Caja chica | 20×15×10 cm | 120 g | 3 kg |
   | Caja mediana | 30×25×15 cm | 250 g | 8 kg |
   | Caja grande | 40×30×25 cm | 450 g | 20 kg |
6. **Peso y medidas por producto**: estimados para todo el catálogo propio, con los datos de
   envío de Mercado Libre cuando existan; tabla en el panel para revisar y corregir.
7. **Cálculo del paquete por pedido** (ver Diseño) y cotización de Skydropx con ese resultado.

## Fuera de alcance
- Fotos en reseñas (solo video), respuestas del vendedor, votos de "útil".
- Leer reseñas de AliExpress automáticamente (no hay API oficial; extraerlas de la página va contra sus términos).
- Algoritmo exacto de acomodo 3D; se usa volumen con holgura.
- Cambiar automáticamente precios publicados sin que el dueño lo confirme.

## Lo que sería un fracaso
- Reseñas importadas presentadas como si fueran de la tienda (riesgo ante PROFECO): siempre llevan su etiqueta de origen.
- Que alguien sin compra entregada publique reseñas, o spam de videos pesados que tumben el servidor.
- Que el cliente pague de menos por envío (empaque demasiado chico) o que un carrito no se pueda cotizar porque falta un peso.
- Que los productos de AliExpress queden con el envío cobrado dos veces (en el precio y en el renglón).

## Enfoques considerados
- **Envío AliExpress**: A) sacarlo del precio y cobrar costo real + margen — **elegido**;
  B) tarifa fija por paquete — descartado, gana o pierde según el producto;
  C) dejarlo en el precio con aviso — descartado, no es transparente.
- **Reseñas externas**: ML por API (automático) + AliExpress pegadas a mano — **elegido**;
  extraer de la página de AliExpress — descartado (términos y fragilidad).
- **Moderación**: publicación inmediata con opción de ocultar — **elegido por el dueño**
  (en vez de aprobar antes de publicar).
- **Video**: subida directa del navegador a Cloudinary con firma del servidor — **elegido**;
  pasar el video por Vercel — descartado (límite de ~4.5 MB por petición en funciones);
  Vercel Blob — posible, pero la tienda ya usa Cloudinary para fotos.
- **Empaque**: elegir el empaque más chico por volumen + holgura y repartir en varios si no cabe — **elegido**;
  una caja estándar que se agranda (actual) — descartado, cobra mal.

## Diseño

### Datos (Prisma)
- `Review`: `id, productId, source (STORE | MERCADOLIBRE | ALIEXPRESS), rating (1–5), body?, authorName,
  videoUrl?, videoPosterUrl?, userId?, orderItemId? (único, para tienda), externalId? (único por source),
  hidden (bool), createdAt`. Índice `(productId, hidden, createdAt)`.
- En `Product`: `ratingAvg Decimal?`, `ratingCount Int` (se recalculan al crear/ocultar/importar).
- `Setting` `skydropx.boxes`: lista `{ id, name, lengthCm, widthCm, heightCm, emptyWeightG, maxWeightG, packageType? }`
  que reemplaza `box` + `packagingWeightG` (migrar el valor actual como un empaque más si existe).
- `Variant.weightG/lengthCm/widthCm/heightCm` ya existen; se agrega `dimsSource (ESTIMATED | MERCADOLIBRE | MANUAL)`
  para saber qué revisar.
- AliExpress: `SupplierOffer.shippingCost` ya guarda el envío; se agregan `shippingMinDays/MaxDays` y
  en el pedido un `shippingTotal` por paquete (`FulfillmentOrder.shippingCharge`).

### Reseñas
- Ficha `/producto/[slug]`: resumen (promedio, barras por estrella), lista paginada de 10, filtro "con video".
  Video con `<video controls preload="none">` y póster.
- Botón "Escribir reseña" visible para quien tenga un `OrderItem` de ese producto en pedido `DELIVERED`
  sin reseña. También desde "Mis pedidos" en cada artículo entregado.
- Subida de video: el servidor entrega una firma de Cloudinary (carpeta `resenas`, `resource_type=video`,
  límite 50 MB, solo usuarios elegibles, máx. 5 firmas/hora); el navegador sube directo; el servidor
  valida que la URL sea de la cuenta de Cloudinary y carpeta esperadas antes de guardar.
- Límite: 1 reseña por `orderItemId`; texto máx. 2000 caracteres; validación con zod como el resto.
- Mercado Libre: `GET /reviews/item/{ITEM_ID}` por cada `ExternalListing` de ML; guarda
  `externalId` = id de la reseña ML (no duplica al reimportar); nombre "Comprador de Mercado Libre".
- AliExpress: formulario y CSV `sku, estrellas, texto, nombre, fecha`; vista previa antes de guardar.

### Envío AliExpress
- Precio nuevo de productos AliExpress = producto × (1 + margen). El importador deja de sumar el envío.
- Botón en Panel → AliExpress "Recalcular precios sin envío" con vista previa (precio actual → nuevo) y confirmación.
- Checkout: por cada línea AliExpress se usa la tarifa de AliExpress guardada (revalidada al cobrar en
  `checkAliExpressLines`, que ya consulta al proveedor) × cantidad según `aliexpress.ds.freight.query`
  con la cantidad real; suma = renglón "Envío internacional AliExpress", con el plazo más largo del carrito.
- "Envío gratis desde $X" aplica solo al paquete propio (se puede extender después).
- Ficha y carrito muestran "Envío internacional · 15–30 días" en productos AliExpress.

### Empaque y Skydropx
- `planParcels(items, boxes)`: para cada pieza, volumen = L×A×H (o estimado) × cantidad; total × 1.25 de holgura.
  Se elige el empaque más chico (por volumen) donde: la pieza más grande cabe (medidas ordenadas),
  volumen total ≤ volumen del empaque y peso piezas + peso vacío ≤ peso máximo.
  Si ninguno sirve, se llenan cajas grandes por orden de pieza más grande primero hasta acomodar todo.
- Cada paquete se cotiza en Skydropx; el cliente ve una sola tarifa por servicio = suma de los paquetes
  (solo servicios disponibles para todos los paquetes). La guía genera una por paquete.
- Panel → Productos → "Pesos y medidas": tabla editable con la fuente de cada dato; botón
  "Traer de Mercado Libre" (atributos de paquete de la publicación) y valores estimados precargados
  por Claude para los productos actuales (marcados ESTIMATED).

## Lo que queda a criterio de quien lo construya
- Detalles de UI siguiendo el estilo actual de la tienda.
- Atributos exactos de ML para peso/medidas de paquete (verificar en la API).
- Paginación y orden de reseñas.

## Requisitos para que funcione en producción
- Conectar Cloudinary (`CLOUDINARY_URL`) — sin eso no se pueden subir videos ni fotos.
- Credenciales de Skydropx y Mercado Libre ya previstas en el README.
