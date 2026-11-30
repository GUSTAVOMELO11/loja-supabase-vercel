/**
 * Itens extras gravados no pedido pelo checkout novo: produto adicional (Oferta adicional) e cupom.
 * Pedidos sem esses campos (checkout atual) ficam com extra 0 e seguem idênticos.
 */
import type { OrderCartItem } from "./cart-validation.server";
type Snapshot =
  | { addon?: { price?: unknown; title?: unknown } | null; coupon?: { amount?: unknown } | null }
  | null
  | undefined;

/** Linhas canônicas gravadas pelo servidor; pedidos históricos continuam sem esta lista. */
export function orderCartItems(snapshot: unknown): OrderCartItem[] {
  const value = (snapshot as { cart_items?: unknown } | null)?.cart_items;
  return Array.isArray(value) ? (value as OrderCartItem[]) : [];
}

export function orderProductLines(order: {
  product_snapshot?: unknown;
  product_id?: string | null;
  quantity: number;
  unit_price?: unknown;
}) {
  const s = order.product_snapshot as {
    title?: string;
    image?: string;
    sku?: string;
    variant_labels?: Record<string, string>;
    addon?: { product_id?: string; title?: string; price?: unknown; image?: string };
  } | null;
  const cart = orderCartItems(s);
  return [
    ...(cart.length
      ? cart.map((i) => ({
          product_id: i.product_id,
          title: i.title,
          quantity: i.quantity,
          unit_price: i.unit_price,
          image: i.image,
          sku: i.sku,
          variant_labels: i.variant_labels ?? {},
        }))
      : [
          {
            product_id: order.product_id ?? "",
            title: s?.title ?? "Produto",
            quantity: order.quantity,
            unit_price: cents(order.unit_price) / 100,
            image: s?.image ?? null,
            sku: s?.sku ?? null,
            variant_labels: s?.variant_labels ?? {},
          },
        ]),
    ...(s?.addon
      ? [
          {
            product_id: s.addon.product_id ?? "",
            title: s.addon.title ?? "Produto adicional",
            quantity: 1,
            unit_price: cents(s.addon.price) / 100,
            image: s.addon.image ?? null,
            sku: null,
            variant_labels: {},
          },
        ]
      : []),
  ];
}

const cents = (v: unknown) => Math.round(Number(String(v ?? 0)) * 100) || 0;

/** Centavos somados aos produtos: + produto adicional − desconto do cupom. */
export function orderExtrasCents(snapshot: unknown): number {
  const s = (snapshot && typeof snapshot === "object" ? snapshot : null) as Snapshot;
  return (
    orderCartItems(snapshot)
      .slice(1)
      .reduce((total, i) => total + cents(i.unit_price) * i.quantity, 0) +
    cents(s?.addon?.price) -
    cents(s?.coupon?.amount)
  );
}

/** Pedido com produto adicional ou cupom (itens enviados ao gateway como uma linha só). */
export function orderHasExtras(snapshot: unknown): boolean {
  const s = (snapshot && typeof snapshot === "object" ? snapshot : null) as Snapshot;
  return Boolean(orderCartItems(snapshot).length > 1 || s?.addon || s?.coupon);
}

/** Título da linha única quando há extras: "2x Produto + Adicional". */
export function orderItemsTitle(title: string, quantity: number, snapshot: unknown): string {
  const s = (snapshot && typeof snapshot === "object" ? snapshot : null) as Snapshot;
  const addon = typeof s?.addon?.title === "string" && s.addon.title ? ` + ${s.addon.title}` : "";
  const items = orderCartItems(snapshot);
  const names = items.length
    ? items.map((i) => `${i.quantity}x ${i.title}`).join(" + ")
    : `${quantity > 1 ? `${quantity}x ` : ""}${title}`;
  return `${names}${addon}`.slice(0, 200);
}
