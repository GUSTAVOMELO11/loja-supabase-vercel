/**
 * Ações do Carrinho Lateral Clean sobre o MESMO rascunho que o checkout lê
 * (src/lib/checkout-store.ts). Não cria outro carrinho nem altera preços.
 */
import { emptyDraft, readDraft, writeDraft } from "./checkout-store";
import {
  cartAvailableQuantity,
  cartMaxQuantity,
  clampCartQuantity,
  openSideCart,
  selectionComplete,
} from "./cart-drawer";
import { initialShippingId, shippingOptions } from "./shipping";
import { trackAddToCart } from "./meta-pixel";
import { variantPricing, type Product, type StoreSettings } from "./product-types";
import { cartItemKey, draftCartItems, MAX_CART_LINES, withCartItems } from "./cart-items";

/**
 * Adiciona direto quando a escolha da página já está completa e vendável, e abre o painel.
 * Retorna false quando ainda falta escolher algo — aí a janela de opções existente assume.
 */
export function addToCartDirect(
  product: Product,
  store: StoreSettings | undefined,
  quantity: number,
  selection: Record<string, string> | undefined,
): boolean {
  const variant = selection ?? {};
  if (!selectionComplete(product, variant)) return false;
  if (!variantPricing(product, variant).available) return false;
  const qty = clampCartQuantity(quantity, cartMaxQuantity(product, variant));
  const current = readDraft() ?? emptyDraft;
  const sameStore = store?.id
    ? current.store_id === store.id || (!current.store_id && current.slug === product.slug)
    : !current.store_id;
  const items = sameStore ? draftCartItems(current) : [];
  const key = cartItemKey({ slug: product.slug, variant });
  const available = cartAvailableQuantity(product, variant, items);
  if (available < 1) return false;
  const existing = items.find((i) => cartItemKey(i) === key);
  if (!existing && items.length >= MAX_CART_LINES) return false;
  const next = existing
    ? items.map((i) =>
        cartItemKey(i) === key
          ? { ...i, quantity: clampCartQuantity(i.quantity + qty, available) }
          : i,
      )
    : [
        ...items,
        {
          slug: product.slug,
          variant: { ...variant },
          quantity: clampCartQuantity(qty, available),
        },
      ];
  writeDraft(
    withCartItems(
      {
        ...current,
        store_id: store?.id,
        shipping_id: sameStore && (!store || shippingOptions(undefined, store.home?.shipping).some(o => o.id === current.shipping_id))
          ? current.shipping_id : initialShippingId(store?.home?.shipping),
      },
      next,
    ),
  );
  void trackAddToCart(store?.id, product, qty);
  openSideCart();
  return true;
}

export function updateCartQuantity(quantity: number, max: number, key?: string) {
  const current = readDraft();
  if (!current?.slug) return;
  const qty = clampCartQuantity(quantity, max);
  const items = draftCartItems(current);
  writeDraft(
    withCartItems(
      current,
      items.map((i, index) =>
        (key ? cartItemKey(i) === key : index === 0) ? { ...i, quantity: qty } : i,
      ),
    ),
  );
}

/** Tira o produto do carrinho preservando dados do cliente já digitados. */
export function removeCartItem(key?: string) {
  const current = readDraft();
  if (!current) return;
  writeDraft(
    withCartItems(
      current,
      key ? draftCartItems(current).filter((i) => cartItemKey(i) !== key) : [],
    ),
  );
}
