import "server-only";
import { aeCall, AliExpressError } from "./client";

/**
 * Llamadas de la Dropshipping API usadas por la tienda, ya normalizadas.
 * La API a veces envuelve las listas ({ ae_item_sku_info_d_t_o: [...] }) y manda números como texto;
 * aquí se aplanan para que el resto del código no dependa de esos detalles.
 */

const SHIP_TO = "MX";
const CURRENCY = "MXN";

type Obj = Record<string, unknown>;
const num = (v: unknown) => (v === undefined || v === null || v === "" ? NaN : Number(String(v).replace(/[^0-9.\-]/g, "")));
const str = (v: unknown) => (v === undefined || v === null ? "" : String(v));
const bool = (v: unknown) => v === true || v === "true";

/** [] | {algo: []} | objeto suelto → arreglo */
function list(v: unknown): Obj[] {
  if (!v) return [];
  if (Array.isArray(v)) return v as Obj[];
  if (typeof v === "object") {
    const vals = Object.values(v as Obj);
    if (vals.length === 1 && Array.isArray(vals[0])) return vals[0] as Obj[];
    return [v as Obj];
  }
  return [];
}

/** Acepta un enlace de AliExpress (cualquier país, app o móvil) o el número del artículo */
export function parseProductId(input: string): string | null {
  const s = input.trim();
  if (/^\d{8,20}$/.test(s)) return s;
  const m = s.match(/\/item\/(?:[^/]*\/)?(\d{8,20})\.html/i) ?? s.match(/[?&](?:productId|itemId)=(\d{8,20})/i);
  return m?.[1] ?? null;
}

export interface AeSku {
  skuId: string;
  skuAttr: string; // se usa al crear el pedido
  title: string; // "Color: Negro / Tamaño: L"
  price: number; // MXN, precio de oferta para DS
  stock: number;
  image?: string;
}

export interface AeProduct {
  productId: string;
  title: string;
  description: string; // HTML del vendedor
  status: string; // onSelling | offline...
  images: string[];
  skus: AeSku[];
  currency: string;
  weightKg: number | null;
  dims: { l: number; w: number; h: number } | null;
  storeName?: string;
  attributes: { name: string; value: string }[];
}

export async function getProduct(productId: string): Promise<AeProduct> {
  const r = await aeCall<Obj>("aliexpress.ds.product.get", {
    product_id: productId,
    ship_to_country: SHIP_TO,
    target_currency: CURRENCY,
    target_language: "es",
    remove_personal_benefit: "true", // sin promociones personales: precio repetible
  });
  if (r.rsp_code && String(r.rsp_code) !== "200") throw new AliExpressError(`AliExpress: ${str(r.rsp_msg) || r.rsp_code}`);
  const res = (r.result ?? {}) as Obj;
  const base = (res.ae_item_base_info_dto ?? {}) as Obj;
  if (!base.subject) throw new AliExpressError("AliExpress no devolvió el producto (¿número correcto o no disponible para México?).");
  const media = (res.ae_multimedia_info_dto ?? {}) as Obj;
  const pkg = (res.package_info_dto ?? {}) as Obj;
  const skus: AeSku[] = list(res.ae_item_sku_info_dtos).map((s) => {
    const props = list(s.ae_sku_property_dtos);
    const title = props.map((p) => `${str(p.sku_property_name)}: ${str(p.property_value_definition_name) || str(p.sku_property_value)}`).join(" / ");
    const price = num(s.offer_sale_price);
    return {
      skuId: str(s.sku_id),
      skuAttr: str(s.sku_attr) || str(s.id),
      title,
      price: Number.isFinite(price) && price > 0 ? price : num(s.sku_price),
      stock: Math.max(0, num(s.sku_available_stock) || 0),
      image: props.map((p) => str(p.sku_image)).find(Boolean),
    };
  });
  const l = num(pkg.package_length), w = num(pkg.package_width), h = num(pkg.package_height);
  return {
    productId,
    title: str(base.subject),
    description: str(base.detail) || str(base.mobile_detail),
    status: str(base.product_status_type),
    images: str(media.image_urls).split(";").map((u) => u.trim()).filter(Boolean),
    skus,
    currency: str(skus.length ? (list(res.ae_item_sku_info_dtos)[0].currency_code ?? CURRENCY) : CURRENCY),
    weightKg: Number.isFinite(num(pkg.gross_weight)) ? num(pkg.gross_weight) : null,
    dims: [l, w, h].every((x) => Number.isFinite(x) && x > 0) ? { l, w, h } : null,
    storeName: str((res.ae_store_info as Obj | undefined)?.store_name) || undefined,
    attributes: list(res.ae_item_properties).map((a) => ({ name: str(a.attr_name), value: str(a.attr_value) })).filter((a) => a.name && a.value),
  };
}

export interface AeShipping {
  code: string; // logistics_service_name para el pedido
  company: string;
  fee: number; // MXN
  minDays: number | null;
  maxDays: number | null;
  tracking: boolean;
}

/** Opciones de envío a México; ordenadas de la más barata a la más cara (con rastreo primero) */
export async function getShipping(productId: string, skuId: string, quantity = 1): Promise<AeShipping[]> {
  const r = await aeCall<Obj>("aliexpress.ds.freight.query", {
    queryDeliveryReq: { quantity, shipToCountry: SHIP_TO, productId, selectedSkuId: skuId, language: "es_MX", locale: "es_MX", currency: CURRENCY },
  });
  const res = (r.result ?? r) as Obj;
  if (res.success !== undefined && !bool(res.success)) throw new AliExpressError(`Envío no disponible a México: ${str(res.msg)}`);
  return list(res.delivery_options)
    .map((o) => ({
      code: str(o.code),
      company: str(o.company) || str(o.code),
      fee: bool(o.free_shipping) ? 0 : num(o.shipping_fee_cent) || 0,
      minDays: Number.isFinite(num(o.min_delivery_days)) ? num(o.min_delivery_days) : null,
      maxDays: Number.isFinite(num(o.max_delivery_days)) ? num(o.max_delivery_days) : null,
      tracking: bool(o.tracking),
    }))
    .filter((o) => o.code)
    .sort((a, b) => Number(b.tracking) - Number(a.tracking) || a.fee - b.fee);
}

export interface PlaceOrderInput {
  outOrderId: string; // idempotencia: AliExpress rechaza un segundo pedido con el mismo id
  address: { fullName: string; phone: string; street: string; street2?: string; city: string; state: string; zip: string };
  items: { productId: string; skuAttr: string; quantity: number; logistics?: string }[];
  memo?: string;
}

/** Crea el pedido en AliExpress SIN pagarlo (try_to_pay=false): el pago lo confirma el dueño en AliExpress. */
export async function placeOrder(p: PlaceOrderInput): Promise<string[]> {
  const r = await aeCall<Obj>("aliexpress.ds.order.create", {
    param_place_order_request4_open_api_d_t_o: {
      out_order_id: p.outOrderId,
      logistics_address: {
        country: SHIP_TO,
        province: p.address.state,
        city: p.address.city,
        address: p.address.street,
        address2: p.address.street2,
        zip: p.address.zip,
        full_name: p.address.fullName,
        contact_person: p.address.fullName,
        mobile_no: p.address.phone.replace(/\D/g, "").slice(-10),
        phone_country: "+52",
        locale: "es_MX",
      },
      product_items: p.items.map((i) => ({
        product_id: i.productId,
        product_count: i.quantity,
        sku_attr: i.skuAttr || undefined,
        logistics_service_name: i.logistics || undefined,
        order_memo: p.memo,
      })),
    },
    ds_extend_request: { payment: { pay_currency: "USD", try_to_pay: "false" } },
  });
  const res = (r.result ?? r) as Obj;
  if (!bool(res.is_success)) throw new AliExpressError(`AliExpress no creó el pedido: ${str(res.error_msg) || str(res.error_code) || "sin detalle"}`, str(res.error_code));
  // [123, 456] o { number: [123, 456] }
  const out = (list(res.order_list) as unknown[]).map((x) => str(typeof x === "object" ? Object.values(x as Obj)[0] : x)).filter(Boolean);
  if (!out.length) throw new AliExpressError("AliExpress no devolvió número de pedido.");
  return out;
}

export interface AeOrderStatus {
  orderStatus: string; // PLACE_ORDER_SUCCESS, WAIT_SELLER_SEND_GOODS, ..., FINISH, IN_CANCEL
  logisticsStatus: string;
  amount: number | null;
  currency: string;
  tracking: { number: string; service: string }[];
}

export async function getOrder(orderId: string): Promise<AeOrderStatus> {
  const r = await aeCall<Obj>("aliexpress.trade.ds.order.get", { single_order_query: { order_id: orderId } });
  const res = (r.result ?? r) as Obj;
  const amt = (res.order_amount ?? {}) as Obj;
  return {
    orderStatus: str(res.order_status),
    logisticsStatus: str(res.logistics_status),
    amount: Number.isFinite(num(amt.amount)) ? num(amt.amount) : null,
    currency: str(amt.currency_code),
    tracking: list(res.logistics_info_list).map((l) => ({ number: str(l.logistics_no), service: str(l.logistics_service) })).filter((t) => t.number),
  };
}

export interface AeTracking {
  number: string;
  carrier: string;
  website?: string;
  events: { at: Date; description: string }[];
}

export async function getTracking(orderId: string): Promise<AeTracking[]> {
  const r = await aeCall<Obj>("aliexpress.ds.order.tracking.get", { ae_order_id: orderId, language: "es_MX" });
  const res = (r.result ?? r) as Obj;
  if (res.ret !== undefined && !bool(res.ret)) return [];
  const data = (res.data ?? {}) as Obj;
  return list(data.tracking_detail_line_list).map((t) => ({
    number: str(t.mail_no),
    carrier: str(t.cp_name) || str(t.carrier_name),
    website: str(t.cp_website_url) || undefined,
    events: list(t.detail_node_list)
      .map((n) => ({ at: new Date(num(n.time_stamp)), description: str(n.tracking_detail_desc) || str(n.tracking_name) }))
      .filter((e) => !Number.isNaN(e.at.getTime())),
  })).filter((t) => t.number);
}
