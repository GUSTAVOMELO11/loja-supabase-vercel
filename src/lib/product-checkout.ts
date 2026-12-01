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

/** Persists the validated selection from the product page before checkout. */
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
