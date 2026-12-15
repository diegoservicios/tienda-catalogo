# Limpieza del código (sin cambiar funciones)

**Por qué:** que la tienda sea fácil de mantener y actualizar. El dueño pidió quitar lo innecesario pero **mantener todas las funciones** (asistente, cotización, buscador por aparato, animaciones, CSV).

**Hallazgo:** el código ya es compacto (≈12 700 líneas, 9 librerías, casi sin código muerto). El mayor riesgo de mantenimiento son las librerías en `"latest"`: Vercel instala cualquier versión mayor nueva en el siguiente despliegue.

## Qué se hace
1. **Versiones fijas** para next, react, react-dom, lucide-react, tailwindcss, @tailwindcss/postcss, typescript y @types/*: la versión instalada hoy, con `^` (sólo arreglos y menores compatibles).
2. **Código muerto**: borrar `categoryFromSector` (sin uso) y quitar `export` de lo que sólo se usa dentro de su archivo.
3. **Un solo lector de CSV** (`src/lib/csv.ts`) para catálogo y reseñas: coma, punto y coma o tabulador; comillas dobles; BOM.
4. **Partir archivos grandes por tema**:
   - `orders/service.ts` → `orders/checkout.ts` (crear pedido, reintentar pago), `orders/stock.ts` (apartados), `orders/payments.ts` (pagos de Mercado Pago).
   - `shipping/service.ts` → `shipping/parcels.ts` (paquetes, sin base de datos), `shipping/quote.ts` (cotizar en el checkout), `shipping/guides.ts` (guías y rastreo).
5. **README** como guía de mantenimiento: mapa del código, cómo actualizar librerías, cómo agregar una migración, cómo publicar.

## Qué NO se hace
- No se quita ninguna función ni cambia nada que vea el cliente o el panel.
- Se deja la conversión del "empaque estándar" viejo (6 líneas): no se puede ver si la configuración de producción todavía lo usa — decisión propia.

## Cómo se comprueba
Pruebas (121) y `tsc` en verde en cada paso; `next build`; la tienda local abre inicio, ficha, checkout y panel; revisión final independiente; despliegue en Vercel sin errores.
