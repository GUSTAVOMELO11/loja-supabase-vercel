import type { StoreSettings } from "./product-types";

/** Purchase reads exclude editorial content; charging still revalidates the database. */
export const CART_PRODUCT_COLUMNS = "id, slug, active, name, title, subtitle, price, previous_price, stock, rating, reviews_count, sold_count, media, variants, variant_combos, shipping, sort_order, sections, display, catalog";

/** Checkout has its own policy dialogs and never renders product editorial pages. */
export function checkoutStoreSettings(store: StoreSettings): StoreSettings {
  const { pages: _pages, ...result } = store;
  if (!result.home) return result;
  const { product_pages: _productPages, ...home } = result.home;
  return { ...result, home };
}