import { describe, expect, it } from 'vitest';
import { publicStorePayload } from './public-store-payload';
import { hasStoreTypography } from './store-fonts';
import type { StoreSettings } from './product-types';
const store = { id: 'own', home: { product_pages: { a: { mode: 'custom', sections: [{ id: 'one' }] }, b: { mode: 'custom', sections: [{ id: 'two' }] } }, discounts: { pix_global: { enabled: true, percent: 5 } }, collections: [{ id: 'c', product_ids: ['a','b'] }], product_purchase: { enabled: true } }, pages: [{ id: 'policy', content: 'legal' }], checkout: { primary_color: '#b35309' } } as unknown as StoreSettings;
describe('public storefront payload', () => {
  it('omits unused editorial layouts from catalog pages while retaining policies, cart/payment rules and catalog order', () => {
    const result = publicStorePayload(store, { storefrontOnly: true });
    expect(result.home).not.toHaveProperty('product_pages');
    expect(result.pages).toBe(store.pages);
    expect(result.checkout).toBe(store.checkout);
    expect(result.home?.discounts).toBe(store.home?.discounts);
    expect(result.home?.collections).toBe(store.home?.collections);
    expect(result.home?.product_purchase).toBe(store.home?.product_purchase);
    expect(store.home?.product_pages).toHaveProperty('b');
  });
  it('retains exactly the requested product layout without mutating the full editor store or inventing a layout', () => {
    expect(publicStorePayload(store, { productId: 'a' }).home?.product_pages).toEqual({ a: store.home?.product_pages?.['a'] });
    expect(publicStorePayload(store, { productId: 'missing' }).home?.product_pages).toEqual({});
    expect(publicStorePayload(store, {})).toBe(store);
    expect(Object.keys(store.home?.product_pages ?? {})).toEqual(['a','b']);
  });
  it('keeps legacy/admin font loading while avoiding a second font stylesheet on scoped storefront pages', () => {
    expect(hasStoreTypography(['__root__','/'])).toBe(true);
    expect(hasStoreTypography(['__root__','/produto/$slug'])).toBe(true);
    expect(hasStoreTypography(['__root__','/colecao/$collectionSlug'])).toBe(true);
    expect(hasStoreTypography(['__root__','/loja/$slug'])).toBe(true);
    expect(hasStoreTypography(['__root__','/loja/$slug/colecao/$collectionSlug'])).toBe(true);
    expect(hasStoreTypography(['__root__','/_authenticated/admin'])).toBe(false);
    expect(hasStoreTypography(['__root__','/politica-de-entrega'])).toBe(false);
  });
});

describe('product information stays off catalog payloads', () => {
  it('keeps review appearance only on product/editor payloads without changing product-card data', () => {
    const settings = { ...store, home: { product_reviews: { colors: { stars: '#112233' } }, collections: store.home!.collections! } };
    expect(publicStorePayload(settings, { storefrontOnly: true }).home).not.toHaveProperty('product_reviews');
    expect(publicStorePayload(settings, { productId: 'a' }).home?.product_reviews).toEqual(settings.home.product_reviews);
    expect(settings.home.product_reviews.colors.stars).toBe('#112233');
    expect(publicStorePayload(settings, { storefrontOnly: true }).home?.collections).toBe(settings.home.collections);
  });
  const product_info = { added: true, cards: [{ id: 'shipping', enabled: true, icon: 'truck', title: 'Frete Grátis', description: 'Prazo no checkout' }] };
  const withCards = { ...store, home: { ...store.home, product_info } };
  it('omits product information on the home even without product-specific pages', () => {
    const { product_pages: _pages, ...home } = withCards.home;
    expect(publicStorePayload({ ...withCards, home }, { storefrontOnly: true }).home).not.toHaveProperty('product_info');
    expect(publicStorePayload(withCards, { storefrontOnly: true }).home).not.toHaveProperty('product_info');
  });
  it('keeps the configured cards on product pages and does not mutate the original settings', () => {
    expect(publicStorePayload(withCards, { productId: 'a' }).home?.product_info).toEqual(product_info);
    expect(withCards.home.product_info).toEqual(product_info);
  });
});
