import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({ from: vi.fn(), eq: vi.fn(), row: null as object | null }));
vi.mock('@supabase/supabase-js', () => ({ createClient: () => db }));
vi.mock('@tanstack/react-start', () => ({
  createServerFn: () => {
    const chain = { inputValidator: () => chain, handler: (fn: unknown) => fn };
    return chain;
  },
}));
import { getStoreSettings } from './store.functions';
import { ROOT_STOREFRONT_ID } from './storefront-urls';

beforeEach(() => {
  vi.clearAllMocks();
  db.row = null;
  db.from.mockImplementation((table: string) => {
    const query = { select: () => query, eq: (key: string, value: unknown) => { db.eq(key,value); return query; }, order: () => query, limit: () => query, maybeSingle: async () => ({ data: db.row, error: null }), then: (resolve: (value: object) => unknown) => resolve({ data: table === 'store_pages' ? [] : db.row, error: null }) };
    return query;
  });
});

describe('new store before its first publication', () => {
  it('loads the existing root settings and only its published pages', async () => {
    db.row = { id: '55c8c869-b2dd-4320-b9c7-89640f5ff8e1', slug: 'praxy', name: 'Florena' };
    const store = await (getStoreSettings as unknown as (ctx: { data: object }) => Promise<{ id: string; name: string; pages: unknown[] }>)({ data: { storefrontOnly: true } });
    expect(store.id).toBe('55c8c869-b2dd-4320-b9c7-89640f5ff8e1');
    expect(store.name).toBe('Florena');
    expect(store.pages.length).toBeGreaterThan(0);
    expect(db.from.mock.calls.map(c => c[0])).toEqual(['store_settings', 'store_pages']);
    expect(db.eq).toHaveBeenCalledWith('id', store.id);
    expect(db.eq).toHaveBeenCalledWith('store_id', store.id);
  });
  it('returns the empty storefront without querying pages with an invalid store UUID', async () => {
    const store = await (getStoreSettings as unknown as (ctx: { data: object }) => Promise<{ id: string; pages: unknown[] }>)({ data: {} });
    expect(store.id).toBe('');
    expect(Array.isArray(store.pages)).toBe(true);
    expect(db.from.mock.calls.map(c => c[0])).toEqual(['store_settings']);
    expect(db.eq).toHaveBeenCalledWith('id', ROOT_STOREFRONT_ID);
    expect(db.eq).not.toHaveBeenCalledWith('is_default', true);
  });
  it('keeps a missing named store unavailable', async () => {
    const store = await (getStoreSettings as unknown as (ctx: { data: object }) => Promise<unknown>)({ data: { slug: 'missing-store' } });
    expect(store).toBeNull();
    expect(db.from).toHaveBeenCalledTimes(1);
  });
});
