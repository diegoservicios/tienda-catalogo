# Cotización por WhatsApp — diseño

Fecha: 2026-12-09 · Estado: propuesta (pendiente de aprobación)

## Intención
Muchos clientes de refacciones quieren confirmar precio, existencia o envío antes de pagar.
El cliente arma una lista de piezas y **te la manda a ti** (el negocio) por WhatsApp,
con su nombre y datos; tú respondes y cierras la venta. Primer proyecto de una serie de cinco
(después: fondos/marcas, búsqueda por aparato, contacto con foto, chat de soporte).

## Metas
- Botón "Agregar a cotización" en la ficha del producto y en las tarjetas del catálogo.
- Lista de cotización separada del carrito, con contador en el encabezado.
- Página `/cotizacion`: cantidades, datos del cliente, botón "Enviar por WhatsApp".
- Cada cotización enviada se guarda con folio (COT-0001…) y se ve en `/admin/cotizaciones`.
- Se pueden cotizar piezas agotadas o sobre pedido.

## Fuera de alcance
- Envío por correo (el negocio solo atiende por WhatsApp).
- Que la tienda envíe WhatsApp por su cuenta (sin API de WhatsApp Business).
- PDF de cotización para el cliente (opción B; se puede agregar después).
- Convertir una cotización en pedido con un clic desde el panel.

## Lo que sería un fracaso
- Que se pierda una cotización: si el cliente cierra WhatsApp sin enviar, igual debe quedar registrada en el panel.
- Que mezclar cotizar y comprar confunda: el carrito sigue funcionando igual que hoy.

## Enfoques considerados
1. **Lista aparte del carrito** — elegido. Separa comprar de cotizar y acepta piezas agotadas.
2. Usar el mismo carrito con "Pedir cotización en vez de pagar" — descartado: mezcla ambos flujos y el carrito no admite agotados.
3. Envío automático desde el servidor (correo + WhatsApp Business API) — descartado: requiere servicios, aprobación de Meta y costo por mensaje.

## Diseño
**Lista (navegador).** `QuoteProvider` igual al `CartProvider` actual: guarda en `localStorage`
(clave `se-quote-v1`) líneas `{sku, slug, title, price, qty}` sin tope de existencia (máx. 99 por línea).
Botón `AddToQuote` junto a `AddToCart` en `PurchaseBox` y en `ProductCard`. `QuoteButton` en el `Header`.

**Página `/cotizacion`.** Tabla de piezas (cantidad editable, quitar, precio de referencia y total aproximado)
y formulario: nombre*, teléfono/WhatsApp*, marca y modelo del aparato (opcional),
código postal (opcional, para estimar envío), comentarios. Campo oculto anti-spam como en Contacto.

**Envío.** Al tocar el botón, una acción del servidor:
1. valida datos (zod) y vuelve a leer precio y título de cada SKU desde la base (no confía en el navegador),
2. guarda `QuoteRequest` + `QuoteRequestItem` y genera el folio,
3. devuelve el texto del mensaje.
Luego el navegador abre `https://wa.me/<whatsapp de la empresa>?text=…`
y vacía la lista. Si la empresa no tiene WhatsApp configurado, la página lo indica y no permite enviar.

Mensaje (ejemplo):
```
Hola, quiero cotizar (folio COT-0012):
• 2 × Bomba de desagüe LG — EAU63103301 — $450.00 c/u
• 1 × Termostato Mabe — WR50X10068 — $320.00
Total aprox.: $1,220.00 (IVA incluido, sin envío)
Nombre: Juan Pérez · Tel: 993… · Aparato: LG WT13… · C.P. 86000
Comentarios: …
```

**Base de datos (migración nueva).** `QuoteRequest { id, folio (único, secuencial), name, phone, appliance?,
postalCode?, notes?, status ("NEW"|"ANSWERED"|"WON"|"LOST"), total, createdAt }`
y `QuoteRequestItem { quoteId, sku, title, price, qty }` (copia de precio y título al momento de cotizar).

**Panel.** `/admin/cotizaciones`: lista con folio, fecha, cliente, total y estado; detalle con las piezas,
botón "Responder por WhatsApp" (abre wa.me al teléfono del cliente) y cambio de estado. Enlace en el menú del admin
y contador de nuevas en el inicio del admin, como Mensajes.

**Requisito de operación.** WhatsApp de la empresa ya capturado (529934513689). La empresa no publica teléfono de llamadas ni correo: decisión del dueño.

**Contacto sin teléfono ni correo.** En `/contacto` (y pie de página, si aplica) los datos vacíos se ocultan en vez de mostrar "Por completar"; WhatsApp se muestra como enlace a wa.me.

## Decisiones del constructor (mis decisiones, se pueden cambiar)
- Folio secuencial `COT-0001` con contador en `Setting` o secuencia de Postgres.
- Límite: 30 líneas por cotización y 5 envíos por teléfono por hora (anti-abuso).
- Precios se muestran como "aprox." porque el envío y la existencia se confirman por WhatsApp.
