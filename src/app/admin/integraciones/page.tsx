import { CheckCircle2, CircleDashed } from "lucide-react";
import { PageTitle, Pill } from "../ui";
import { requireStaff } from "@/lib/auth";

export const metadata = { title: "Integraciones" };

/** Solo informa si la variable existe; nunca muestra su valor */
const has = (...keys: string[]) => keys.every((k) => !!process.env[k]);

const INTEGRATIONS = [
  {
    name: "Mercado Pago",
    stage: "Etapa 6",
    purpose: "Cobro con tarjeta, OXXO y SPEI. Los pedidos cambian de estado solo con la confirmación real del pago (webhook verificado).",
    keys: ["MERCADOPAGO_ACCESS_TOKEN", "MERCADOPAGO_WEBHOOK_SECRET"],
    how: "mercadopago.com.mx/developers → Tus integraciones → Crear aplicación.",
  },
  {
    name: "Mercado Libre (solo importación)",
    stage: "Etapa 7",
    purpose: "Importar tus publicaciones (fotos, títulos, descripciones) como borradores. No sincroniza stock ni ventas.",
    keys: ["MELI_CLIENT_ID", "MELI_CLIENT_SECRET", "MELI_REDIRECT_URI", "ENCRYPTION_KEY"],
    how: "developers.mercadolibre.com.mx → Crear aplicación (permiso de lectura).",
  },
  {
    name: "AliExpress (dropshipping)",
    stage: "Etapa 8",
    purpose: "Importar productos por enlace con costo real y existencia; crear el pedido al proveedor desde el panel y traer el rastreo. Sin API, el pedido se hace a mano y se registra su número.",
    keys: ["ALIEXPRESS_APP_KEY", "ALIEXPRESS_APP_SECRET", "ALIEXPRESS_REDIRECT_URI"],
    how: "openservice.aliexpress.com → cuenta de desarrollador → app tipo Drop Shipping. Pasos en Panel → AliExpress.",
  },
  {
    name: "Skydropx",
    stage: "Etapa 9",
    purpose: "Cotizar y comparar paqueterías en el checkout, generar guías y rastrear envíos desde tu almacén.",
    keys: ["SKYDROPX_CLIENT_ID", "SKYDROPX_CLIENT_SECRET", "SKYDROPX_WEBHOOK_SECRET"],
    how: "pro.skydropx.com → Conexiones → API (y Conexiones → Webhooks con HMAC). Luego Configuración → Paquetería.",
  },
  {
    name: "Envia.com (opcional)",
    stage: "Etapa 9",
    purpose: "Segunda fuente de cotizaciones / respaldo de Skydropx.",
    keys: ["ENVIA_API_TOKEN"],
    how: "envia.com → Developers.",
  },
];

export default async function IntegracionesPage() {
  await requireStaff();
  return (
    <>
      <PageTitle title="Integraciones" />
      <p className="mb-6 text-sm text-muted">
        Las credenciales se cargan como variables de entorno en el servidor (Vercel → Settings → Environment Variables).
        Nunca se muestran aquí ni llegan al navegador.
      </p>
      <div className="grid gap-4 md:grid-cols-2">
        {INTEGRATIONS.map((i) => {
          const ready = has(...i.keys);
          return (
            <section key={i.name} className="rounded-2xl border border-line bg-white p-5">
              <header className="flex items-start justify-between gap-2">
                <h2 className="font-semibold">{i.name}</h2>
                <Pill tone={ready ? "brand" : "muted"}>{i.stage}</Pill>
              </header>
              <p className="mt-2 text-sm text-ink/80">{i.purpose}</p>
              <p className={`mt-3 flex items-center gap-1.5 text-sm font-medium ${ready ? "text-brand-700" : "text-muted"}`}>
                {ready ? <CheckCircle2 className="size-4" /> : <CircleDashed className="size-4" />}
                {ready ? "Credenciales configuradas" : "Sin credenciales"}
              </p>
              <p className="mt-1 text-xs text-muted">Variables: {i.keys.join(", ")}</p>
              <p className="mt-1 text-xs text-muted">Cómo obtenerlas: {i.how}</p>
            </section>
          );
        })}
      </div>
    </>
  );
}
