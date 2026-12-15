# Servicios Especializados: tienda online

Tienda híbrida de refacciones (inventario propio + AliExpress), con el contenido importado de Mercado Libre.
El plan completo está en `../PLAN_TECNICO_ETAPA2.md`.

## Estado

| Etapa | Estado |
|---|---|
| 3 · Frontend | ✅ Inicio, catálogo con filtros, búsqueda por SKU / no. de parte, ficha, carrito agrupado por origen |
| 4 · Panel y cuentas | ✅ Base de datos, login seguro, roles, panel (dashboard, productos, inventario con bitácora, pedidos, mensajes, integraciones, configuración), cuenta del cliente (pedidos, direcciones, contraseña), formulario de contacto |
| 5 · Catálogo | ✅ Fotos (subir, ordenar, portada; Cloudinary o local), variantes con selector en la ficha, importar/exportar CSV con vista previa. Falta solo conectar la cuenta de Cloudinary |
| 6 · Pagos | ✅ Checkout con apartado de mercancía, Mercado Pago (Checkout Pro + avisos firmados), pedidos divididos por origen, detalle en panel y cuenta. Faltan tus credenciales de Mercado Pago y la tarifa de envío |
| 7 · Importar de ML | ✅ Construido y probado con datos de ejemplo (panel → Mercado Libre). Falta conectar tu cuenta |
| 8 · AliExpress | ✅ Importar por enlace (costo real + envío a México, margen configurable), existencia y costo revisados al cobrar, pedido al proveedor desde el panel y rastreo. Falta tu app aprobada en AliExpress |
| 9 · Envíos | ✅ Skydropx: tarifas reales en el checkout según C.P., guía desde el pedido, etiqueta PDF, rastreo (webhook + cron). Faltan tus credenciales |
| 11 · Reseñas y empaques | ✅ Reseñas con estrellas, comentario y video (se publican solas; el panel solo oculta), importar de Mercado Libre y pegar de AliExpress. Empaques Skydropx por volumen y peso, pesos estimados por pieza, envío de AliExpress cobrado aparte. Falta Cloudinary para los videos |
| 10 · Producción | Vercel + Neon + dominio de HostGator |

El catálogo tiene **20 artículos reales copiados de SmartSelling el 9-dic-2026**; las existencias son las de ese día.

## Requisitos
- Node.js 22+ y Git

## Primera vez en tu computadora
```powershell
npm install            # también genera el cliente de Prisma
npm run db:dev         # inicia PostgreSQL local (Prisma dev) en segundo plano
npm run db:migrate     # crea las tablas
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
   - **Permisos / scopes:** solo **lectura** (Usuarios y Publicaciones/Items). No hace falta escritura.
   - **Notificaciones:** déjalas vacías (no sincronizamos).
3. Al guardar verás **App ID** y **Client Secret**. Pégalos en `tienda/.env.local`:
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
3. Reinicia la tienda. En **Panel → Configuración → Envío y pagos** captura la tarifa de envío y/o activa "recoger en tienda".
4. Prueba con las [tarjetas de prueba](https://www.mercadopago.com.mx/developers/es/docs/checkout-pro/additional-content/your-integrations/test/cards) y un **usuario comprador de prueba** (Tus integraciones → Cuentas de prueba). Al regresar a la tienda, la página del pedido consulta el pago a Mercado Pago.
5. **Avisos de pago (webhook)** — solo cuando la tienda tenga dirección pública https (Etapa 10): Tus integraciones → Webhooks → URL `https://TU-DOMINIO/api/webhooks/mercadopago`, evento *Pagos*. Copia la **clave secreta** en `MERCADOPAGO_WEBHOOK_SECRET` y pon `APP_URL=https://TU-DOMINIO`.
6. Para cobrar de verdad, cambia a las **credenciales de producción**.

Cómo funciona: el precio y la existencia se recalculan en el servidor; la mercancía se aparta (configurable, 60 min por defecto; OXXO/SPEI hasta que vence la ficha). Pago aprobado → se descuenta la existencia (movimiento *Venta web*). Sin pago a tiempo → se cancela y se libera. Un pago nunca se marca aprobado por lo que diga el navegador: siempre se consulta a la API de Mercado Pago. La tienda no recibe ni guarda datos de tarjeta.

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
- **Productos de AliExpress** no van en tu paquete: se cobra aparte un renglón "Envío internacional" (lo que cobra AliExpress × (1 + margen)) con sus días de entrega.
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
- **Precio**: producto × (1 + margen), redondeado al peso. El **envío internacional se cobra aparte** en el checkout (envío de AliExpress × (1 + margen)). Nunca se cambia solo: los productos importados antes llevan el envío dentro; bájalos con **Panel → AliExpress → Quitar el envío del precio** (muestra precio actual y nuevo antes de confirmar).
- **Existencia y costo**: botón "Revisar existencia y costos" (y por cron en producción). Si el costo sube más que tu tope, el producto se **pausa**. Al cobrar se vuelve a consultar a AliExpress.
- **Surtir**: en el pedido pagado, el paquete de AliExpress muestra "Crear pedido en AliExpress" (con casilla de confirmación). El pedido se crea **sin pagar**: lo pagas tú en tu cuenta de AliExpress. Luego "Consultar estado y rastreo" trae la guía y el cliente la ve en su cuenta.
- Si prefieres comprar a mano, registra el número de pedido de AliExpress en el mismo lugar.

> Migraciones: la BD local de `prisma dev` usa la base `template1`, así que `prisma migrate dev` falla al crear su base temporal. Genera la migración con `prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script` y aplícala con `prisma migrate deploy`. En Neon (producción) no pasa.

## Reseñas

- **Clientes**: en *Mi cuenta → Pedidos*, cada artículo entregado tiene "Dejar reseña": estrellas (1–5), comentario y video opcional (mp4/mov/webm, hasta 50 MB). Se publica al instante como "Compra verificada". Una reseña por artículo comprado.
- **Videos**: se suben directo del navegador a Cloudinary (carpeta `resenas`). Requiere `CLOUDINARY_URL` en Vercel; sin ella la reseña se puede dejar, pero sin video.
- **Mercado Libre**: *Panel → Reseñas → Traer reseñas de Mercado Libre* lee las opiniones de las publicaciones vinculadas. Puedes repetirlo: no se duplican.
- **AliExpress**: AliExpress no tiene API pública de reseñas. Copia las que quieras y pégalas en *Panel → Reseñas* (`sku, estrellas, texto, nombre, fecha`, o directo desde Excel). Se muestran como "Reseña de AliExpress".
- **Ocultar**: en *Panel → Reseñas* puedes ocultar o volver a mostrar cualquier reseña; el promedio se recalcula.

## Seguridad implementada
- Contraseñas con scrypt + sal; sesiones con token aleatorio en cookie httpOnly/SameSite (en BD solo su hash SHA-256)
- Bloqueo tras 5 intentos fallidos en 15 min; al cambiar contraseña se cierran las demás sesiones
- Roles `CUSTOMER` / `STAFF` / `ADMIN`; `/admin` y cada acción del servidor verifican el rol
- Validación con zod en todas las acciones; redirecciones solo a rutas internas
- Bitácora (`AuditLog`) de cambios de productos, inventario y configuración; cada ajuste de stock deja un `InventoryMovement`
- Credenciales de integraciones solo en variables de entorno del servidor

## Estructura
```
prisma/schema.prisma, migrations/, seed.ts
src/app/(tienda)/   tienda pública, ingresar, registro, cuenta
src/app/admin/      panel administrativo
src/modules/        catalog · auth · admin · account · contact (acciones del servidor)
src/lib/            db, auth (sesiones/roles), password, settings, format
```
