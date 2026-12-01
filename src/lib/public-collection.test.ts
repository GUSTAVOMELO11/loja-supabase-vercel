import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { StoreSettings } from './product-types';
const api = vi.hoisted(() => ({ store: vi.fn(), products: vi.fn() }));
vi.mock('./store.functions', () => ({ getStoreSettings: api.store, listActiveProducts: api.products }));
import { publicCollectionQuery, collectionPageHead } from './public-collection';
import { ROOT_STOREFRONT_SLUG } from './storefront-urls';
const collection = { id: 'c', title: 'Câmeras', slug: 'cameras', enabled: true, product_ids: ['b', 'a', 'inactive'] };
const store = { id: 'owned', slug: ROOT_STOREFRONT_SLUG, name: 'Vivellar', home: { collections: [collection] } } as StoreSettings;
beforeEach(() => { vi.clearAllMocks(); api.store.mockResolvedValue(store); api.products.mockResolvedValue([{ id: 'a' }, { id: 'b' }, { id: 'unselected' }]); });
async function load(slug: string, collectionSlug: string) {
  const q = publicCollectionQuery(slug, collectionSlug);
  if (typeof q.queryFn !== 'function') throw new Error('Query unavailable');
  return q.queryFn({} as never);
}
describe('clean collection route data', () => {
  it('reads only the owning active catalog and retains the collection order on the clean route', async () => {
    const data = await load(ROOT_STOREFRONT_SLUG, 'cameras');
    expect(api.store).toHaveBeenCalledWith({ data: { slug: ROOT_STOREFRONT_SLUG, storefrontOnly: true } });
    expect(api.products).toHaveBeenCalledWith({ data: { storeId: 'owned' } });
    expect(data.products.map(p => p.id)).toEqual(['b', 'a']);
    expect(collectionPageHead(data).links).toEqual([{ rel: 'canonical', href: '/colecao/cameras' }]);
  });
  it('rejects missing/disabled collections before reading products and retains named routes for other stores', async () => {
    await expect(load(ROOT_STOREFRONT_SLUG, 'not-found')).rejects.toMatchObject({ isNotFound: true });
    api.store.mockResolvedValue({ ...store, home: { collections: [{ ...collection, enabled: false }] } });
    await expect(load(ROOT_STOREFRONT_SLUG, 'cameras')).rejects.toMatchObject({ isNotFound: true });
    expect(api.products).not.toHaveBeenCalled();
    expect(collectionPageHead({ store: { ...store, slug: 'other' }, collection }).links[0]?.href).toBe('/loja/other/colecao/cameras');
  });
});
