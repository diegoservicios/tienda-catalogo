/**
 * Eventos para Google Analytics 4 y Meta Pixel. Si no están configurados, no hace nada.
 * Nombres de GA4: add_to_cart, purchase, view_item. Meta: AddToCart, Purchase, ViewContent.
 */
type Item = { sku: string; title: string; price: number; quantity?: number };

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    fbq?: (...args: unknown[]) => void;
  }
}

const gaItems = (items: Item[]) => items.map((i) => ({ item_id: i.sku, item_name: i.title, price: i.price, quantity: i.quantity ?? 1 }));
const total = (items: Item[]) => items.reduce((n, i) => n + i.price * (i.quantity ?? 1), 0);

function safe(fn: () => void) {
  try {
    if (typeof window !== "undefined") fn();
  } catch {
    // La medición nunca debe romper la compra
  }
}

export function trackAddToCart(item: Item) {
  safe(() => {
    window.gtag?.("event", "add_to_cart", { currency: "MXN", value: total([item]), items: gaItems([item]) });
    window.fbq?.("track", "AddToCart", { currency: "MXN", value: total([item]), content_ids: [item.sku], content_type: "product" });
  });
}

export function trackViewItem(item: Item) {
  safe(() => {
    window.gtag?.("event", "view_item", { currency: "MXN", value: item.price, items: gaItems([item]) });
    window.fbq?.("track", "ViewContent", { currency: "MXN", value: item.price, content_ids: [item.sku], content_type: "product" });
  });
}

export function trackPurchase(orderNumber: string, value: number, items: Item[]) {
  safe(() => {
    // Una sola vez por pedido, aunque el cliente recargue la página
    const key = `tracked-purchase-${orderNumber}`;
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, "1");
    window.gtag?.("event", "purchase", { transaction_id: orderNumber, currency: "MXN", value, items: gaItems(items) });
    window.fbq?.("track", "Purchase", { currency: "MXN", value, content_ids: items.map((i) => i.sku), content_type: "product" });
  });
}
