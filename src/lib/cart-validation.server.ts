import { cartItemKey, type CartItem } from "./cart-items";
import { productPixPercent } from "./payment-methods";
import {
  comboKeyFor,
  findCombo,
  variantImage,
  variantPricing,
  type Product,
} from "./product-types";

export type BasketProduct = Pick<
  Product,
  | "id"
  | "slug"
  | "title"
  | "price"
  | "previous_price"
  | "stock"
  | "variants"
  | "variant_combos"
  | "sections"
  | "media"
  | "active"
> & { store_id: string | null };
export type OrderCartItem = CartItem & {
  product_id: string;
  title: string;
  unit_price: number;
  image: string | null;
  variant_labels: Record<string, string>;
  sku: string | null;
  sections?: { pix_discount_percent?: number };
};

/** Banco e mesma loja são obrigatórios. Consolida duplicatas antes de conferir o estoque. */
export function validateCartProducts(
  items: CartItem[],
  products: BasketProduct[],
  storeId: string,
): { ok: true; items: OrderCartItem[]; subtotalCents: number } | { ok: false; error: string } {
  const merged = new Map<string, CartItem>();
  for (const item of items) {
    const product = products.find((p) => p.slug === item.slug);
    if (!product || !product.active || product.store_id !== storeId)
      return { ok: false, error: "Um produto do carrinho está indisponível nesta loja." };
    const groups = product.variants ?? [];
    if (groups.length && !comboKeyFor(groups, item.variant))
      return { ok: false, error: "Selecione todas as opções do produto." };
    const variant = Object.fromEntries(groups.map((g) => [g.name, item.variant[g.name]!]));
    const canonical = { ...item, variant };
    const key = cartItemKey(canonical);
    const previous = merged.get(key);
    merged.set(key, { ...canonical, quantity: item.quantity + (previous?.quantity ?? 0) });
  }
  const demand = new Map<string, number>();
  const result: OrderCartItem[] = [];
  for (const item of merged.values()) {
    const p = products.find((p) => p.slug === item.slug)!;
    const pricing = variantPricing(
      {
        ...p,
        price: Number(p.price),
        previous_price: Number(p.previous_price),
        stock: Number(p.stock),
      },
      item.variant,
    );
    if (!pricing.available) return { ok: false, error: "Essa combinação está indisponível." };
    const combo = findCombo(p as unknown as Product, item.variant);
    const inventoryKey = combo?.stock != null ? cartItemKey(item) : p.slug;
    const requested = (demand.get(inventoryKey) ?? 0) + item.quantity;
    demand.set(inventoryKey, requested);
    if (item.quantity > 20 || requested > pricing.stock)
      return { ok: false, error: "Estoque insuficiente para essa quantidade." };
    const unit = Math.round(Number(pricing.price) * 100);
    if (!Number.isSafeInteger(unit) || unit <= 0)
      return { ok: false, error: "Preço indisponível." };
    const groups = p.variants ?? [];
    const percent = productPixPercent(p.sections);
    result.push({
      ...item,
      product_id: p.id,
      title: p.title,
      unit_price: unit / 100,
      image: variantImage(p as unknown as Product, item.variant) ?? null,
      variant_labels: Object.fromEntries(
        groups.map((g) => [
          g.label || g.name,
          g.options.find((o) => o.value === item.variant[g.name])?.label ?? item.variant[g.name]!,
        ]),
      ),
      sku: pricing.sku,
      ...(percent !== null ? { sections: { pix_discount_percent: percent } } : {}),
    });
  }
  return {
    ok: true,
    items: result,
    subtotalCents: result.reduce((s, i) => s + Math.round(i.unit_price * 100) * i.quantity, 0),
  };
}
