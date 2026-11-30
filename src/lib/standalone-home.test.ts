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
    expect(api.products).not.toHaveBeenCalled();
  });
  it('loads only the catalog owned by this installation store', async () => {
    api.store.mockResolvedValue({ id: ROOT_STOREFRONT_ID });
    await load();
    expect(api.products).toHaveBeenCalledExactlyOnceWith({ data: { storeId: ROOT_STOREFRONT_ID } });
  });
});
