import { emptyDraft, readDraft, writeDraft } from "./checkout-store";
import {
  cartAvailableQuantity,
  cartMaxQuantity,
  clampCartQuantity,
  selectionComplete,
} from "./cart-drawer";
import { initialShippingId, shippingOptions } from "./shipping";
import { cartItemKey, draftCartItems, withCartItems, MAX_CART_LINES } from "./cart-items";
import { trackInitiateCheckout } from "./meta-pixel";
import { variantPricing, type Product, type StoreSettings } from "./product-types";

/** This correction is limited to Praxis; other stores retain their current purchase interface. */
export function directProductCheckoutEnabled(store: Pick<StoreSettings, "id">): boolean {
  return store.id === "eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8";
}

/** Shared confirmation from BuySheet; the current page can call it without rendering the picker. */
export function persistProductSelection(
  product: Product,
  quantity: number,
  selection: Record<string, string>,
  store?: StoreSettings,
): boolean {
  if (!selectionComplete(product, selection) || !variantPricing(product, selection).available)
    return false;
  const current = readDraft() ?? emptyDraft;
  const sameStore = store?.id
    ? current.store_id === store.id || (!current.store_id && current.slug === product.slug)
    : !current.store_id;
  const items = sameStore ? draftCartItems(current) : [];
  const available = cartAvailableQuantity(product, selection, items);
  if (available < 1) return false;
  const selected = {
    slug: product.slug,
    quantity: clampCartQuantity(quantity, available),
    variant: { ...selection },
  };
  const key = cartItemKey(selected);
  if (!items.some((i) => cartItemKey(i) === key) && items.length >= MAX_CART_LINES) return false;
  const next = [selected, ...items.filter((i) => cartItemKey(i) !== key)];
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
  return true;
}

export function initiateProductCheckout(
  product: Product,
  store: StoreSettings | undefined,
  quantity: number,
  selection: Record<string, string>,
  navigate: () => void,
): boolean {
  if (!persistProductSelection(product, quantity, selection, store)) return false;
  void trackInitiateCheckout(
    store?.id,
    product,
    clampCartQuantity(quantity, cartMaxQuantity(product, selection)),
  );
  navigate();
  return true;
}
