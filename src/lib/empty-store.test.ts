import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({ from: vi.fn(), eq: vi.fn() }));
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
  db.from.mockImplementation(() => {
    const query = { select: () => query, eq: (key: string, value: unknown) => { db.eq(key,value); return query; }, order: () => query, limit: () => query, maybeSingle: async () => ({ data: null, error: null }) };
    return query;
  });
});

describe('new store before its first publication', () => {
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
