import { beforeEach, describe, expect, it, vi } from 'vitest';
const api = vi.hoisted(() => ({ store: vi.fn(), products: vi.fn() }));
vi.mock('./store.functions', () => ({ getStoreSettings: api.store, listActiveProducts: api.products }));
vi.mock('@/components/sn/SnHome', () => ({ SnHome: () => null }));
vi.mock('@tanstack/react-router', () => ({ createFileRoute: () => (options: unknown) => ({ options }) }));
import { Route } from '../routes/index';
import { ROOT_STOREFRONT_ID } from './storefront-urls';
const load = () => (Route as unknown as { options: { loader: () => Promise<{ store: { id: string }; products: unknown[] }> } }).options.loader();
beforeEach(() => { vi.clearAllMocks(); api.products.mockResolvedValue([]); });
describe('independent home catalog', () => {
  it('keeps an unpublished installation empty instead of borrowing another store catalog', async () => {
    api.store.mockResolvedValue({ id: '' });
    expect((await load()).products).toEqual([]);
    expect(api.products).toHaveBeenCalledExactlyOnceWith({ data: { storeId: ROOT_STOREFRONT_ID } });
  });
  it('loads only the catalog owned by this installation store', async () => {
    const store = { id: ROOT_STOREFRONT_ID, slug: 'praxy', name: 'Florena' };
    const products = [{ id: 'existing-product', store_id: ROOT_STOREFRONT_ID }];
    api.store.mockResolvedValue(store);
    api.products.mockResolvedValue(products);
    expect(await load()).toEqual({ store, products });
    expect(api.store).toHaveBeenCalledExactlyOnceWith({ data: { storefrontOnly: true } });
    expect(api.products).toHaveBeenCalledExactlyOnceWith({ data: { storeId: ROOT_STOREFRONT_ID } });
  });
  it('starts the scoped catalog while settings are still in flight', async () => {
    let resolveStore!: (store: { id: string }) => void;
    api.store.mockReturnValue(new Promise(resolve => { resolveStore = resolve; }));
    const pending = load();
    expect(api.products).toHaveBeenCalledExactlyOnceWith({ data: { storeId: ROOT_STOREFRONT_ID } });
    resolveStore({ id: ROOT_STOREFRONT_ID });
    await pending;
  });
  it('does not display speculative catalog results for an unavailable or mismatched store', async () => {
    api.products.mockResolvedValue([{ id: 'root-product' }]);
    for (const id of ['', 'another-store']) {
      api.store.mockResolvedValue({ id });
      expect((await load()).products).toEqual([]);
    }
  });
});
