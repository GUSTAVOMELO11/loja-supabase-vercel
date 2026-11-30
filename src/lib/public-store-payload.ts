import type { StoreSettings } from './product-types';

/** Catalog pages never render product editorial sections. A product needs only
 * its own layout; legal pages and all purchase rules remain available. */
export function publicStorePayload(store: StoreSettings, options: { storefrontOnly?: boolean | undefined; productId?: string | undefined }): StoreSettings {
  const pages = store.home?.product_pages;
  if (!pages) return store;
  if (options.storefrontOnly) {
    const { product_pages: _pages, ...home } = store.home!;
    return { ...store, home };
  }
  if (!options.productId) return store;
  const own = pages[options.productId];
  return { ...store, home: { ...store.home, product_pages: own ? { [options.productId]: own } : {} } };
}
