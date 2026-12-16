import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { getCompany, getPolicy, getSalesSettings, getShipping, getSkydropxSettings, POLICY_PAGES } from "@/lib/settings";
import { saveSalesAction } from "@/modules/sales/actions";
import { saveSkydropxAction } from "@/modules/shipping/actions";
import { skyConfigured } from "@/modules/shipping/skydropx";
import { ActionForm, Submit } from "@/components/forms";
import { inputCls } from "@/components/input-class";
import { saveCompanyAction, savePolicyAction, saveShippingAction } from "@/modules/admin/actions";
import { mpConfigured } from "@/modules/payments/mercadopago";
import { Card, PageTitle } from "../ui";

export const metadata = { title: "Configuración" };

export default async function ConfiguracionPage() {
  await requireAdmin();
  const [c, s, k, noWeight, sales] = await Promise.all([
    getCompany(),
    getShipping(),
    getSkydropxSettings(),
    db.variant.count({ where: { isActive: true, weightG: null, product: { status: "ACTIVE", origin: { not: "ALIEXPRESS" } } } }),
    getSalesSettings(),
  ]);
  const policies = await Promise.all(POLICY_PAGES.map(async (p) => ({ ...p, body: (await getPolicy(p.slug)) ?? "" })));
  const f = (name: string, label: string, value: string | null, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="block text-sm font-medium">
      {label}
      <input name={name} defaultValue={value ?? ""} className={inputCls} {...props} />
    </label>
  );

  return (
    <>
      <PageTitle title="Configuración" />
      <Card title="Datos de la empresa (footer y contacto)">
        <ActionForm action={saveCompanyAction}>
          <div className="grid gap-4 sm:grid-cols-2">
            {f("name", "Nombre comercial", c.name, { required: true })}
            {f("tagline", "Lema", c.tagline)}
          </div>
          <label className="block text-sm font-medium">Descripción breve
            <textarea name="description" rows={3} defaultValue={c.description ?? ""} className={inputCls} />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            {f("address", "Dirección física", c.address)}
            {f("warehousePostalCode", "C.P. del almacén (para cotizar envíos)", c.warehousePostalCode, { required: true, inputMode: "numeric", maxLength: 5 })}
            {f("phone", "Teléfono", c.phone, { type: "tel" })}
            {f("whatsapp", "WhatsApp (con lada, p.ej. 52993…)", c.whatsapp, { inputMode: "numeric" })}
            {f("email", "Correo de contacto", c.email, { type: "email" })}
            {f("hours", "Horario de atención", c.hours, { placeholder: "Lun a Vie 9:00–18:00, Sáb 9:00–14:00" })}
            {f("facebook", "Facebook (URL)", c.social.facebook)}
            {f("instagram", "Instagram (URL)", c.social.instagram)}
            {f("tiktok", "TikTok (URL)", c.social.tiktok)}
            {f("youtube", "YouTube (URL)", c.social.youtube)}
          </div>
          <Submit>Guardar datos</Submit>
        </ActionForm>
      </Card>

      <div className="mt-6" />
      <Card title="Envío y pagos">
        <p className="mb-3 text-sm text-muted">
          Tarifa fija de respaldo: solo se usa mientras las cotizaciones de Skydropx (abajo) no estén activas. Si dejas la tarifa vacía y Skydropx está apagado, la tienda no ofrece envío a domicilio.
          El “envío gratis a partir de” también aplica a Skydropx (la opción más económica sale gratis).
          Pagos con Mercado Pago: {mpConfigured() ? <strong className="text-brand-700">activos</strong> : <strong className="text-alert">sin credenciales</strong>}
          {mpConfigured() && !process.env.MERCADOPAGO_WEBHOOK_SECRET && " (falta la clave secreta de notificaciones)"}.
        </p>
        <ActionForm action={saveShippingAction}>
          <div className="grid gap-4 sm:grid-cols-2">
            {f("flatRate", "Envío estándar a todo México ($, IVA incluido)", s.flatRate?.toString() ?? null, { inputMode: "decimal" })}
            {f("freeOver", "Envío gratis a partir de ($, opcional)", s.freeOver?.toString() ?? null, { inputMode: "decimal" })}
            {f("etaText", "Tiempo de entrega mostrado", s.etaText, { placeholder: "3 a 6 días hábiles" })}
            {f("reservationMinutes", "Minutos que se aparta la mercancía mientras pagan", String(s.reservationMinutes), { type: "number", min: 15, required: true })}
          </div>
          <label className="flex items-center gap-2 text-sm font-medium">
            <input type="checkbox" name="pickupEnabled" defaultChecked={s.pickupEnabled} className="accent-brand-500" /> Permitir recoger en tienda
          </label>
          {f("pickupInstructions", "Instrucciones para recoger", s.pickupInstructions, { placeholder: "Te avisamos por WhatsApp cuando esté listo. Trae tu número de pedido." })}
          <Submit>Guardar envío</Submit>
        </ActionForm>
      </Card>

      <div className="mt-6" />
      <Card title="Herramientas de venta">
        <ActionForm action={saveSalesAction}>
          <p className="text-sm font-semibold">Meses sin intereses</p>
          <p className="-mt-2 text-sm text-muted">
            Se muestra en cada producto y en el carrito (“Hasta 6 MSI de $166.67”). Primero activa la promoción de meses sin intereses en tu cuenta
            de Mercado Pago (Tu negocio → Costos → Meses sin intereses): tú pagas la comisión de esos meses. Si no la activas, no lo muestres.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-medium">Meses sin intereses que ofreces
              <select name="msiMonths" defaultValue={sales.msiMonths ?? ""} className={inputCls}>
                <option value="">No mostrar</option>
                {[3, 6, 9, 12, 18].map((m) => <option key={m} value={m}>{m} meses</option>)}
              </select>
            </label>
            {f("msiMinAmount", "A partir de ($)", String(sales.msiMinAmount), { inputMode: "decimal", required: true })}
          </div>
          <p className="pt-2 text-sm font-semibold">Carritos abandonados</p>
          <p className="-mt-2 text-sm text-muted">
            A clientes con sesión iniciada que dejan piezas en el carrito sin pagar se les manda un correo de recordatorio (una sola vez por carrito).
            Necesita los correos automáticos (Resend) configurados.
          </p>
          <label className="flex items-center gap-2 text-sm font-medium">
            <input type="checkbox" name="abandonedCartEnabled" defaultChecked={sales.abandonedCartEnabled} className="accent-brand-500" /> Mandar recordatorio de carrito abandonado
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            {f("abandonedCartHours", "Horas sin pagar antes del recordatorio", String(sales.abandonedCartHours), { type: "number", min: 1, max: 48, required: true })}
            {f("abandonedCartCoupon", "Cupón que se incluye (opcional, créalo en Cupones)", sales.abandonedCartCoupon, { placeholder: "REGRESA10" })}
          </div>
          <Submit>Guardar herramientas de venta</Submit>
        </ActionForm>
      </Card>

      <div className="mt-6" />
      <Card title="Paquetería (Skydropx)">
        <p className="mb-3 text-sm text-muted">
          Credenciales: {skyConfigured() ? <strong className="text-brand-700">configuradas</strong> : <strong className="text-alert">faltan SKYDROPX_CLIENT_ID y SKYDROPX_CLIENT_SECRET</strong>}
          {skyConfigured() && !process.env.SKYDROPX_WEBHOOK_SECRET && " (falta la clave del webhook; el rastreo se actualizará solo por consulta)"}.
          El cliente ve tarifas reales de la paquetería según su C.P.; las guías se generan desde cada pedido y se cobran de tus créditos Skydropx.
        </p>
        <ActionForm action={saveSkydropxAction}>
          <label className="flex items-center gap-2 text-sm font-medium">
            <input type="checkbox" name="enabled" defaultChecked={k.enabled} className="accent-brand-500" /> Cotizar envíos con Skydropx en el checkout
          </label>
          <h3 className="pt-2 text-sm font-semibold uppercase text-muted">Remitente (desde dónde sale el paquete)</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            {f("name", "Nombre de quien envía (máx. 30)", k.origin?.name ?? null, { maxLength: 30 })}
            {f("company", "Empresa", k.origin?.company ?? c.name, { maxLength: 60 })}
            {f("phone", "Teléfono (10 dígitos)", k.origin?.phone ?? c.phone, { type: "tel", inputMode: "numeric" })}
            {f("email", "Correo", k.origin?.email ?? c.email, { type: "email" })}
            {f("street", "Calle y número (máx. 45)", k.origin?.street ?? null, { maxLength: 45 })}
            {f("neighborhood", "Colonia", k.origin?.neighborhood ?? null)}
            {f("city", "Municipio / ciudad", k.origin?.city ?? null)}
            {f("state", "Estado", k.origin?.state ?? null)}
            {f("postalCode", "C.P.", k.origin?.postalCode ?? c.warehousePostalCode, { inputMode: "numeric", maxLength: 5 })}
            {f("reference", "Referencia (máx. 30)", k.origin?.reference ?? null, { maxLength: 30 })}
          </div>
          <h3 className="pt-2 text-sm font-semibold uppercase text-muted">Paquete</h3>
          <p className="text-xs text-muted">
            En cada pedido se suma el volumen de las piezas (con 25 % de holgura para relleno) y su peso, y se usa el empaque más chico donde cabe
            la pieza más grande. Si no cabe en ninguno se reparte en varios. Captura peso y medidas en Productos → Pesos y medidas.
          </p>
          {noWeight > 0 && (
            <p className="rounded-lg bg-alert-50 px-3 py-2 text-sm text-alert">
              {noWeight} variante(s) activa(s) de tu inventario no tienen peso. Captúralo en Productos → Pesos y medidas.
            </p>
          )}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="text-left text-xs text-muted">
                <tr><th className="py-1 pr-2">Empaque</th><th className="pr-2">Largo (cm)</th><th className="pr-2">Ancho (cm)</th><th className="pr-2">Alto (cm)</th><th className="pr-2">Peso vacío (g)</th><th>Peso máx. (kg)</th></tr>
              </thead>
              <tbody>
                {Array.from({ length: 8 }, (_, i) => {
                  const b = k.boxes[i];
                  return (
                    <tr key={i}>
                      <td className="py-1 pr-2"><input name={`box_name_${i}`} defaultValue={b?.name ?? ""} maxLength={40} className={inputCls} placeholder={i >= k.boxes.length ? "Nuevo empaque" : undefined} /></td>
                      <td className="pr-2"><input name={`box_l_${i}`} defaultValue={b?.lengthCm ?? ""} inputMode="decimal" className={inputCls} /></td>
                      <td className="pr-2"><input name={`box_w_${i}`} defaultValue={b?.widthCm ?? ""} inputMode="decimal" className={inputCls} /></td>
                      <td className="pr-2"><input name={`box_h_${i}`} defaultValue={b?.heightCm ?? ""} inputMode="decimal" className={inputCls} /></td>
                      <td className="pr-2"><input name={`box_empty_${i}`} defaultValue={b?.emptyWeightG ?? ""} inputMode="numeric" className={inputCls} /></td>
                      <td><input name={`box_max_${i}`} defaultValue={b ? b.maxWeightG / 1000 : ""} inputMode="decimal" className={inputCls} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted">Para quitar un empaque borra su fila completa.</p>
          <div className="grid gap-4 sm:grid-cols-3">
            {f("defaultItemWeightG", "Peso por defecto si falta (g, opcional)", k.defaultItemWeightG?.toString() ?? null, { inputMode: "numeric" })}
          </div>
          <h3 className="pt-2 text-sm font-semibold uppercase text-muted">Precio al cliente</h3>
          <div className="grid gap-4 sm:grid-cols-3">
            {f("markupPercent", "Sumar a la tarifa (%)", String(k.markupPercent), { inputMode: "decimal" })}
            {f("markupFixed", "Sumar por envío ($, empaque/manejo)", String(k.markupFixed), { inputMode: "decimal" })}
            {f("maxOptions", "Opciones a mostrar", String(k.maxOptions), { type: "number", min: 1, max: 10 })}
          </div>
          {f("carriers", "Solo estas paqueterías (códigos separados por coma; vacío = todas las de tu cuenta)", k.carriers.join(", "), { placeholder: "fedex, estafeta, dhl" })}
          <h3 className="pt-2 text-sm font-semibold uppercase text-muted">Guías</h3>
          <div className="grid gap-4 sm:grid-cols-3">
            {f("consignmentNote", "Código Carta Porte del contenido", k.consignmentNote, { placeholder: "Catálogo SAT (ver README)" })}
            {f("packageType", "Código de empaque", k.packageType, { placeholder: "p. ej. caja de cartón" })}
            <label className="block text-sm font-medium">
              Formato de etiqueta
              <select name="printingFormat" defaultValue={k.printingFormat} className={inputCls}>
                <option value="standard">Carta / PDF estándar</option>
                <option value="thermal">Térmica (4×6)</option>
              </select>
            </label>
          </div>
          <Submit>Guardar paquetería</Submit>
        </ActionForm>
      </Card>

      <h2 className="mb-3 mt-8 font-display text-2xl font-bold uppercase">Páginas legales y políticas</h2>
      <p className="mb-4 text-sm text-muted">Redáctalas con la información real de tu negocio (o con apoyo de un abogado para el aviso de privacidad). Si una página está vacía, la tienda muestra “Contenido pendiente”.</p>
      <div className="space-y-4">
        {policies.map((p) => (
          <Card key={p.slug} title={p.title}>
            <ActionForm action={savePolicyAction}>
              <input type="hidden" name="slug" value={p.slug} />
              <textarea name="body" rows={6} defaultValue={p.body} className={inputCls} />
              <Submit>Guardar</Submit>
            </ActionForm>
          </Card>
        ))}
      </div>
    </>
  );
}
