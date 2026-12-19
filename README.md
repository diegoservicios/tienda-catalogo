# Servicios Especializados: tienda online

Tienda de refacciones para electrodomésticos: inventario propio (envío con Skydropx) y productos de AliExpress (envío internacional aparte), con fotos y descripciones importadas de Mercado Libre. En producción: Vercel + Neon (PostgreSQL).

**Qué incluye:** catálogo con búsqueda por número de parte y por aparato, carrito, pago con Mercado Pago, envíos Skydropx con empaques calculados por volumen y peso, dropshipping de AliExpress, reseñas con video, cotización por WhatsApp, asistente de ayuda, cuenta del cliente y panel administrativo.

## Requisitos
- Node.js 26 (la misma versión que usa Vercel) y Git

## Primera vez en tu computadora
```powershell
npm install            # también genera el cliente de Prisma
npm run db:dev         # inicia PostgreSQL local (Prisma dev) en segundo plano
npm run db:deploy      # crea las tablas (aplica prisma/migrations)
npm run db:seed        # categorías, almacén, productos de muestra y admin
npm run dev            # http://localhost:3000
```
`.env.local` (no se sube a Git) contiene `DATABASE_URL`, `SESSION_SECRET` y el usuario admin inicial
(`ADMIN_EMAIL` / `ADMIN_INITIAL_PASSWORD`). **Cambia esa contraseña** en /cuenta/seguridad al entrar.

- Tienda: http://localhost:3000
- Panel: http://localhost:3000/admin

## Conectar Mercado Libre (importar fotos y descripciones)

1. Entra a **developers.mercadolibre.com.mx** con tu cuenta principal de vendedor → **Mis aplicaciones → Crear aplicación**.
2. Llena:
   - **Nombre:** p. ej. "Tienda Servicios Especializados" · **Nombre corto** y **descripción**: lo que quieras.
   - **URI de redirect:** mientras no haya dominio, `https://www.mercadolibre.com.mx/` (forma que usa el ejemplo oficial de ML; con PKCE el código no sirve sin la clave que guarda la tienda). Ya publicada: `https://TU-DOMINIO/api/mercadolibre/callback`.
   - **PKCE:** actívalo.
   - **Permisos / scopes:** solo **lectura** (Usuarios y Publicaciones/Items). No hace falta escritura. Activa también **offline_access** (acceso sin conexión): sin él Mercado Libre no entrega `refresh_token` y la conexión se cae a las 6 horas.
   - **Notificaciones:** déjalas vacías (no sincronizamos).
3. Al guardar verás **App ID** y **Client Secret**. Pégalos en `.env.local`:
   ```
   MELI_CLIENT_ID=App ID
   MELI_CLIENT_SECRET=Client Secret
   MELI_REDIRECT_URI=https://www.mercadolibre.com.mx/
   ```
   (Idéntica a la registrada en la app, con la diagonal final.)
   El Client Secret es secreto: no lo mandes por chat ni correo.
4. Reinicia la tienda y abre **Panel → Mercado Libre → Conectar con Mercado Libre**.
5. Autoriza. Volverás a la página de Mercado Libre: **copia la dirección completa** de la barra (trae `?code=`) y pégala en "¿Después de autorizar llegaste a otra página?" antes de 10 minutos.
6. **Leer publicaciones** → marca las que quieras → **Importar**. Entran como borrador; revísalas en Productos.

Notas: no se cambia nada en Mercado Libre. Si el SKU ya existe en la tienda, solo se agregan fotos/descripción/números de parte que falten (no se tocan precio, stock ni estado). El stock de publicaciones en Full nunca se copia (está en bodega de ML). Los tokens se guardan cifrados (AES-256-GCM con `ENCRYPTION_KEY`).

## Activar pagos con Mercado Pago

1. En [mercadopago.com.mx/developers](https://www.mercadopago.com.mx/developers/panel/app) → **Tus integraciones** → **Crear aplicación** (producto: *Checkout Pro*, pagos en línea).
2. **Credenciales de prueba** → copia el *Access Token* (empieza con `APP_USR-` o `TEST-`) en `.env.local` como `MERCADOPAGO_ACCESS_TOKEN=`. No lo pegues en el chat.
   Copia también la *Public Key* de la misma pantalla como `NEXT_PUBLIC_MERCADOPAGO_PUBLIC_KEY=`: con ella el checkout muestra el **botón oficial de Mercado Pago** (Wallet). Access Token y Public Key deben ser de la misma aplicación y ambos de prueba o ambos de producción. En Vercel, como empieza con `NEXT_PUBLIC_`, hay que **volver a publicar** después de agregarla. Sin Public Key (o si el botón no carga) se usa el botón propio de la tienda, que lleva a la misma página de pago.
3. Reinicia la tienda. En **Panel → Configuración → Envío y pagos** captura la tarifa de envío y/o activa "recoger en tienda".
4. Prueba con las [tarjetas de prueba](https://www.mercadopago.com.mx/developers/es/docs/checkout-pro/additional-content/your-integrations/test/cards) y un **usuario comprador de prueba** (Tus integraciones → Cuentas de prueba). Al regresar a la tienda, la página del pedido consulta el pago a Mercado Pago.
5. **Avisos de pago (webhook)** — solo cuando la tienda tenga dirección pública https (Etapa 10): Tus integraciones → Webhooks → URL `https://TU-DOMINIO/api/webhooks/mercadopago`, evento *Pagos*. Copia la **clave secreta** en `MERCADOPAGO_WEBHOOK_SECRET` y pon `APP_URL=https://TU-DOMINIO`.
6. Para cobrar de verdad, cambia a las **credenciales de producción** (Access Token **y** Public Key).

Cómo funciona: al tocar el botón de Mercado Pago, el servidor crea el pedido y la preferencia de pago y se la entrega al botón (`src/components/payments/MercadoPagoButton.tsx`); Mercado Pago abre su checkout con ella. El precio y la existencia se recalculan en el servidor; la mercancía se aparta (configurable, 60 min por defecto; OXXO/SPEI hasta que vence la ficha). Pago aprobado → se descuenta la existencia (movimiento *Venta web*). Sin pago a tiempo → se cancela y se libera. Un pago nunca se marca aprobado por lo que diga el navegador: siempre se consulta a la API de Mercado Pago. La tienda no recibe ni guarda datos de tarjeta.

## Conectar Skydropx (envíos)

1. Crea tu cuenta en [pro.skydropx.com](https://pro.skydropx.com) y recarga créditos (las guías se pagan de ahí).
2. **Conexiones → API**: copia Client ID y Client Secret a `.env.local` (`SKYDROPX_CLIENT_ID`, `SKYDROPX_CLIENT_SECRET`). Para probar sin gastar, Skydropx tiene un ambiente *sandbox* (sb-pro.skydropx.com) con sus propias credenciales: pon esas y en `SKYDROPX_API_URL` el servidor de sandbox que indique su documentación.
3. **Panel → Configuración → Paquetería**: datos del remitente, **tipos de empaque** (vienen 4 de ejemplo: sobre burbuja, caja chica, mediana y grande; cambia medidas, peso vacío y peso máximo a los tuyos), margen sobre la tarifa y los códigos de **Carta Porte** y **empaque** (catálogos en help.skydropx.com → API → "Códigos Carta Porte" / "Códigos de tipos de empaques"). Activa la casilla.
4. **Panel → Productos → Pesos y medidas**: "Estimar las que faltan" llena peso y medidas aproximados según el tipo de pieza; "Traer de Mercado Libre" usa los datos de envío de tus publicaciones (más exactos). Corrige en la tabla lo que pesaste o mediste tú: eso queda como "Manual" y ya no se sobrescribe.
5. Con dominio: en Skydropx **Conexiones → Webhooks** registra `https://TU-DOMINIO/api/webhooks/skydropx` con autenticación **HMAC** y copia la clave a `SKYDROPX_WEBHOOK_SECRET`. Sin webhook, el rastreo se actualiza con el botón del pedido o con el cron `/api/cron/envios`.

Cómo funciona:
- **Checkout**: al elegir dirección se cotiza con las paqueterías de tu cuenta. El cliente ve tarifa × (1 + margen) + cargo fijo. La cotización se guarda en el servidor; el navegador solo envía qué opción eligió.
- **Envío gratis desde $X** (Configuración → Envío) hace gratis la opción más económica.
- **Empaque**: se suma el volumen de cada pieza × cantidad (+25 % de relleno) y se elige el empaque más chico donde quepan la pieza más grande, ese volumen y el peso. Si no cabe en el más grande, se reparte en varias cajas y Skydropx cotiza todas. El peso enviado incluye el del empaque (mínimo 1 kg por caja).
- **Productos de AliExpress** no van en tu paquete: se cobra aparte un renglón "Envío internacional" (lo que cobra AliExpress + el recargo de envío, 5 % de inicio) con sus días de entrega.
- **Guía**: en el pedido pagado → "Generar guía" (con casilla de confirmación). Usa el servicio que pagó el cliente; si pasaron más de 20 h, recotiza ese mismo servicio. Descarga la etiqueta PDF, pégala en la caja y entrega/agenda recolección en Skydropx.
- **Rastreo**: el cliente lo ve en su pedido; el pedido pasa solo a Enviado y Entregado.
- Puedes cancelar una guía que aún no recoge la paquetería.

## Conectar AliExpress (dropshipping)

1. Entra a [openservice.aliexpress.com](https://openservice.aliexpress.com) con tu cuenta de AliExpress → regístrate como desarrollador y acepta el acuerdo.
2. **App Console → Create App** → tipo **Drop Shipping**. Describe el uso concreto ("tienda en línea de refacciones en México que importa productos y crea pedidos de dropshipping"). En **Callback URL** pon la dirección de tu tienda `https://TU-DOMINIO/api/aliexpress/callback`; mientras no tengas dominio, una dirección https tuya cualquiera (p. ej. `https://www.aliexpress.com/`) y usarás la opción de "pegar la dirección".
3. Cuando la aprueben (suele tardar 1–2 días hábiles), solicita el permiso de la API de **Dropshipping** en la página de la app.
4. Copia **App Key** y **App Secret** a `.env.local` como `ALIEXPRESS_APP_KEY` y `ALIEXPRESS_APP_SECRET`, y el Callback URL exacto en `ALIEXPRESS_REDIRECT_URI`. Reinicia la tienda.
5. **Panel → AliExpress → Conectar**. Si llegas a otra página, copia la dirección (trae `?code=`) y pégala en menos de 3 minutos.
6. Captura tu **margen** y el **tope de alza de costo**; luego pega el enlace de un producto → **Consultar** → elige variantes y envío → **Importar**. Revisa el borrador y actívalo.

Cómo funciona:
- **Precio**: producto × (1 + margen), redondeado al peso. El **envío internacional se cobra aparte** en el checkout: lo que marca AliExpress + el **recargo de envío** (5 % de inicio; se cambia en Panel → AliExpress). Ej.: envío de $200 → $210. Nunca se cambia solo: los productos importados antes llevan el envío dentro; bájalos con **Panel → AliExpress → Quitar el envío del precio** (muestra precio actual y nuevo antes de confirmar).
- **Existencia y costo**: botón "Revisar existencia y costos" (y por cron en producción). Si el costo sube más que tu tope, el producto se **pausa**. Al cobrar se vuelve a consultar a AliExpress.
- **Surtir**: en el pedido pagado, el paquete de AliExpress muestra "Crear pedido en AliExpress" (con casilla de confirmación). El pedido se crea **sin pagar**: lo pagas tú en tu cuenta de AliExpress. Luego "Consultar estado y rastreo" trae la guía y el cliente la ve en su cuenta.
- Si prefieres comprar a mano, registra el número de pedido de AliExpress en el mismo lugar.


## Reseñas

- **Clientes**: en *Mi cuenta → Pedidos*, cada artículo entregado tiene "Dejar reseña": estrellas (1–5), comentario y video opcional (mp4/mov/webm, hasta 50 MB). Se publica al instante como "Compra verificada". Una reseña por artículo comprado.
- **Videos**: se suben directo del navegador a Cloudinary (carpeta `resenas`). Requiere `CLOUDINARY_URL` en Vercel; sin ella la reseña se puede dejar, pero sin video.
- **Mercado Libre**: *Panel → Reseñas → Traer reseñas de Mercado Libre* lee las opiniones de las publicaciones vinculadas. Puedes repetirlo: no se duplican.
- **AliExpress**: AliExpress no tiene API pública de reseñas. Copia las que quieras y pégalas en *Panel → Reseñas* (`sku, estrellas, texto, nombre, fecha`, o directo desde Excel). Se muestran como "Reseña de AliExpress".
- **Ocultar**: en *Panel → Reseñas* puedes ocultar o volver a mostrar cualquier reseña; el promedio se recalcula.

## Google, medición y avisos a clientes

- **Google (búsqueda gratis)**: cada producto lleva su ficha para Google (precio, existencia, número de parte, reseñas). El mapa del sitio está en `/sitemap.xml`; dalo de alta en [Search Console](https://search.google.com/search-console) → Sitemaps.
- **Google Merchant Center (pestaña Shopping gratis)**: la lista de productos está en `/feeds/google`. En Merchant Center → Productos → Fuentes de datos → Agregar → "Recuperación programada" con `https://TU-DOMINIO/feeds/google`. Solo incluye productos **con foto** (Google no acepta productos sin foto). El costo de envío se configura en Merchant Center.
- **Dirección pública**: el sitemap, el feed y los enlaces de WhatsApp usan `APP_URL`; si no está, el dominio de producción de Vercel.
- **Google Analytics y Meta Pixel**: pon `NEXT_PUBLIC_GA_ID` y/o `NEXT_PUBLIC_META_PIXEL_ID` en Vercel y vuelve a publicar. Se registran: producto visto, agregar al carrito y compra. Menciona estas cookies en tu aviso de privacidad.
- **Avisos por WhatsApp**: en Pedidos, "Recordar por WhatsApp" (pedidos sin pagar) y en cada pedido "Avisar por WhatsApp" abren WhatsApp con el mensaje ya escrito según el estado; tú lo revisas y lo envías.
- **Ganancia baja**: el Dashboard lista las piezas con menos de 15% de ganancia (o con pérdida). Aún no resta la comisión de Mercado Pago ni el envío al cliente.

## Ventas, cupones, correos y devoluciones

- **Ventas y reportes** (*Panel → Ventas y reportes*): gráficas por día o mes (ventas, ganancia, pedidos o piezas), productos más vendidos, categorías, forma de pago, estados, origen y cupones. Elige 7, 30, 90 días, 12 meses o un rango de fechas. **Descargar Excel** baja el mismo periodo con 4 hojas: Resumen, Pedidos (con comisión, costos y ganancia de cada uno), Artículos y Productos.
- **Ganancia real**: total cobrado − comisión de Mercado Pago (la real que reporta Mercado Pago; si no viene, se estima 3.49 % + $4 + IVA) − costo de las piezas (AliExpress: lo que pagaste al proveedor) − lo que pagaste por la guía − reembolsos. Se marca "aproximada" cuando falta algún dato. Se ve en cada pedido, en el reporte y en el Excel.
- **Cupones** (*Panel → Cupones*): porcentaje (hasta 90 %) o monto fijo, con compra mínima, fechas, usos máximos y "solo primera compra". Descuentan productos, nunca el envío. El uso se cuenta cuando el pedido se paga. Con cupón, Mercado Pago muestra los productos en un solo renglón ya descontado (no acepta renglones negativos).
- **Herramientas de venta** (Configuración → Herramientas de venta, todo apagado al inicio):
  - **Meses sin intereses**: muestra "Hasta N MSI de $X" en producto y carrito. Actívalos antes en tu cuenta de Mercado Pago.
  - **Carritos abandonados**: el carrito de clientes con sesión se guarda en el servidor; tras N horas sin pagar se manda un correo (una vez por carrito), con cupón opcional.
  - **Barra de envío gratis** en el carrito: usa "Envío gratis a partir de" (sólo cuentan piezas de tu almacén).
  - **Ofertas por tiempo limitado**: en cada producto (Panel → Productos → editar). Muestra el precio normal tachado y un contador; al vencer el precio regresa solo.
  - **Se compran juntos**: en la ficha, con lo que otros clientes llevaron en el mismo pedido pagado.
  - **Facturas (CFDI)**: el cliente las pide desde su pedido; tú las timbras en el SAT o tu PAC y las marcas como emitidas en Panel → Facturas.
  - **Boletín**: suscripción en el pie de página, envío y bajas en Panel → Boletín.
  - **AliExpress**: "Ajustar el precio automáticamente" mantiene tu margen cuando cambia el costo.
- **Tareas programadas**: `vercel.json` corre una vez al día `/api/cron/correos` (recordatorios, carritos, ofertas vencidas) y `/api/cron/aliexpress` (existencia, costos y rastreo). Necesitan `CRON_SECRET` en Vercel.
- **Correos automáticos** (con [Resend](https://resend.com)): pago recibido, pedido enviado (con guía), entregado (pide reseña), recordatorio de pago a los 20 min, "ya hay existencia" y, para ti, existencia baja tras una venta. Configura `RESEND_API_KEY`, `EMAIL_FROM` (dominio verificado en Resend) y opcional `ADMIN_ALERT_EMAIL` en Vercel. Cada aviso sale una sola vez (tabla `EmailLog`). Respaldo: cron `/api/cron/correos`; sin cron, los recordatorios salen al abrir *Pedidos*.
- **Avísame cuando haya existencia**: aparece en productos agotados. Al resurtir (ajuste de inventario, CSV, devolución recibida o revisión de AliExpress) les llega el correo. El Dashboard muestra cuántos clientes esperan cada pieza.
- **¿Le queda a mi aparato?**: en la ficha, el cliente escribe su modelo y se compara con los modelos compatibles y números de parte (sin importar espacios ni guiones).
- **Favoritos y Mis aparatos** (*Mi cuenta*): guarda piezas y modelos de sus aparatos; ve las piezas compatibles.
- **Guías de reparación** (*Panel → Guías*, públicas en `/guias`): texto sencillo con `## subtítulos`, `- viñetas` y `1. pasos`; se recomiendan piezas por SKU. Entran al mapa del sitio.
- **Devoluciones y garantías**: el cliente la pide desde su pedido (hasta 90 días). En *Panel → Devoluciones* o en el pedido: aprobar/rechazar con mensaje, marcar recibida (las piezas propias regresan al inventario con movimiento *Devolución*) y registrar el reembolso. El dinero se devuelve en Mercado Pago; aquí solo se registra. El cliente recibe un correo en cada cambio.

## Seguridad implementada
- Contraseñas con scrypt + sal; sesiones con token aleatorio en cookie httpOnly/SameSite (en BD solo su hash SHA-256)
- Bloqueo tras 5 intentos fallidos en 15 min; al cambiar contraseña se cierran las demás sesiones
- Roles `CUSTOMER` / `STAFF` / `ADMIN`; `/admin` y cada acción del servidor verifican el rol
- Validación con zod en todas las acciones; redirecciones solo a rutas internas
- Bitácora (`AuditLog`) de cambios de productos, inventario y configuración; cada ajuste de stock deja un `InventoryMovement`
- Credenciales de integraciones solo en variables de entorno del servidor

## Mapa del código

```
prisma/schema.prisma         modelo de datos (una sola fuente de verdad)
prisma/migrations/           cambios a la base de datos, en orden
src/app/(tienda)/            páginas públicas: inicio, catálogo, ficha, carrito, checkout, cuenta
src/app/admin/               panel (una carpeta por sección del menú)
src/app/api/                 webhooks (Mercado Pago, Skydropx) y tareas programadas (cron)
src/components/              piezas visuales compartidas (tarjetas, carrito, reseñas, ayuda)
src/lib/                     base de datos, sesiones, configuración, archivos (Cloudinary), CSV
src/modules/<tema>/          la lógica de cada tema; las acciones del panel/tienda viven en actions.ts
  catalog/                   productos, búsqueda, categorías, pesos y medidas estimados
  orders/                    checkout.ts (crear pedido) · stock.ts (apartados) · payments.ts (Mercado Pago)
  shipping/                  parcels.ts (cajas) · quote.ts (cotizar en checkout) · guides.ts (guías y rastreo)
  aliexpress/  mercadolibre/ conexión, importación y surtido con cada plataforma
  reviews/  quotes/  support/  reseñas · cotización por WhatsApp · asistente de ayuda
```

Reglas de la casa:
- El servidor es la única fuente de precios, existencias y costos de envío; el navegador solo manda qué eligió el cliente.
- Las credenciales viven solo en variables de entorno (Vercel → Settings → Environment Variables), nunca en el código ni en el chat.
- Archivos con `"use server"` solo exportan funciones async; lo que se comparte con el navegador va en archivos sin dependencias del servidor.

## Mantenimiento

**Pruebas** — antes de publicar cualquier cambio:
```bash
npx vitest run       # pruebas automáticas
npx tsc --noEmit     # tipos
npm run build        # compila como en Vercel
```

**Actualizar librerías** — `package-lock.json` guarda las versiones exactas probadas; Vercel instala esas mismas. `package.json` usa `^` (permite arreglos y versiones menores solo cuando alguien corre `npm install`/`npm update`). Para subir de versión mayor (p. ej. Next.js 17), hazlo a propósito en una rama: `npm install next@17`, corre las tres comprobaciones de arriba, revisa la tienda en local y luego publica.

**Cambiar la base de datos**
1. Edita `prisma/schema.prisma`.
2. Genera el SQL: `npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script` y guárdalo en `prisma/migrations/<fecha>_<nombre>/migration.sql` (en local `prisma migrate dev` falla porque `prisma dev` usa la base `template1`).
3. `npx prisma migrate deploy` (local) y `npx prisma generate`.
4. En producción no hay que hacer nada: al publicar, Vercel corre `prisma migrate deploy` antes de compilar (script `vercel-build`, solo en producción). Si una migración falla, el despliegue se detiene y la tienda anterior sigue en línea. Haz migraciones que solo agreguen (columnas con valor por defecto, tablas nuevas) para que la versión anterior siga funcionando mientras se publica.

**Publicar** — sube a la rama `main` de GitHub; Vercel compila y publica solo. Revisa el despliegue en vercel.com → proyecto `tienda-catalogo` → Deployments. Para regresar a la versión anterior: en ese despliegue, "Instant Rollback" (no deshace migraciones de la base de datos; por eso conviene que solo agreguen).
