// @vitest-environment node
import { webcrypto } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CACHED_STOREFRONT_ID, publicRenderRevision } from './public-render-revision.server';
import { ROOT_STOREFRONT_SLUG } from './storefront-urls';

const at = '2026-11-27T12:00:00Z', later = '2026-11-27T12:01:00Z';
const store = () => ({ id: CACHED_STOREFRONT_ID, active: true, updated_at: at, pages: [{ id: 'terms', updated_at: at }] });
const product = () => ({ id: 'product-a', store_id: CACHED_STOREFRONT_ID, updated_at: at, store: store() });
let row: unknown;
const fetcher = vi.fn();
beforeEach(() => {
  vi.stubGlobal('crypto', webcrypto);
  vi.stubGlobal('fetch', fetcher);
  vi.stubEnv('SUPABASE_URL', 'https://db.example.test');
  vi.stubEnv('SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_fixture');
  row = product();
  fetcher.mockReset().mockImplementation(async () => Response.json(row ? [row] : []));
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe('live public render revision', () => {
  it('uses one anonymous timestamp-only query and the owning product/store relation', async () => {
    expect(await publicRenderRevision({ kind: 'product', slug: 'mini-lavadora' })).toMatch(/^[a-f0-9]{64}$/);
    expect(fetcher).toHaveBeenCalledOnce();
    const [url, init] = fetcher.mock.calls[0]!;
    expect(url.pathname).toBe('/rest/v1/products');
    expect(url.searchParams.get('slug')).toBe('eq.mini-lavadora');
    expect(url.searchParams.get('active')).toBe('eq.true');
    expect(url.searchParams.get('select')).not.toMatch(/customer|orders|secret|token|reviews|content/);
    expect(init.headers.get('apikey')).toBe('sb_publishable_fixture');
    expect(init.headers.has('authorization')).toBe(false);
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(init.redirect).toBe('manual');
  });
  it('retains the anonymous bearer required by older public Supabase keys', async () => {
    vi.stubEnv('SUPABASE_PUBLISHABLE_KEY', 'legacy-public-fixture');
    await publicRenderRevision({ kind: 'product', slug: 'mini-lavadora' });
    expect(fetcher.mock.calls[0]![1].headers.get('authorization')).toBe('Bearer legacy-public-fixture');
  });
  it('uses this installation store without changing the database default store', async () => {
    row = { ...store(), products: [] };
    expect(await publicRenderRevision({ kind: 'home' })).toBeTruthy();
    const url = fetcher.mock.calls[0]![0] as URL;
    expect(url.searchParams.get('id')).toBe(`eq.${CACHED_STOREFRONT_ID}`);
    expect(url.searchParams.has('order')).toBe(false);
    expect(url.searchParams.has('is_default')).toBe(false);
  });
  it('isolates the root collection catalog from other stores', async () => {
    row = { ...store(), products: [] };
    expect(await publicRenderRevision({ kind: 'collection', slug: 'mais-vendidos' })).toBeTruthy();
    expect(fetcher.mock.calls[0]![0].searchParams.get('slug')).toBe(`eq.${ROOT_STOREFRONT_SLUG}`);
    row = { ...store(), id: 'different-store', products: [] };
    expect(await publicRenderRevision({ kind: 'home' })).toBeNull();
  });
  it('invalidates edited price/stock/reviews, published theme and published policy changes', async () => {
    const page = { kind: 'product', slug: 'mini-lavadora' } as const;
    const initial = await publicRenderRevision(page);
    row = { ...product(), updated_at: later };
    expect(await publicRenderRevision(page)).not.toBe(initial);
    row = { ...product(), store: { ...store(), updated_at: later } };
    expect(await publicRenderRevision(page)).not.toBe(initial);
    row = { ...product(), store: { ...store(), pages: [] } };
    expect(await publicRenderRevision(page)).not.toBe(initial);
    row = { ...product(), store: { ...store(), pages: [{ id: 'terms', updated_at: later }] } };
    expect(await publicRenderRevision(page)).not.toBe(initial);
  });
  it('invalidates catalog deletions and edits without depending on database row order', async () => {
    const a = { id: 'a', active: true, updated_at: at }, b = { id: 'b', active: true, updated_at: at };
    row = { ...store(), products: [a, b] };
    const initial = await publicRenderRevision({ kind: 'home' });
    row = { ...store(), products: [b, a] };
    expect(await publicRenderRevision({ kind: 'home' })).toBe(initial);
    row = { ...store(), products: [a] };
    expect(await publicRenderRevision({ kind: 'home' })).not.toBe(initial);
    row = { ...store(), products: [a, { ...b, updated_at: later }] };
    expect(await publicRenderRevision({ kind: 'home' })).not.toBe(initial);
  });
  it.each([
    () => null,
    () => ({ ...product(), store_id: 'other-store' }),
    () => ({ ...product(), store: { ...store(), id: 'other-store' } }),
    () => ({ ...product(), store: { ...store(), active: false } }),
    () => ({ ...product(), updated_at: 'invalid' }),
    () => ({ ...product(), store: { ...store(), pages: null } }),
  ])('does not reuse a page when its current ownership/publication cannot be verified (%#)', async make => {
    row = make();
    expect(await publicRenderRevision({ kind: 'product', slug: 'mini-lavadora' })).toBeNull();
  });
  it('declines a potentially truncated metadata list rather than missing an update', async () => {
    row = { ...store(), products: Array.from({ length: 1000 }, (_, i) => ({ id: String(i), active: true, updated_at: at })) };
    expect(await publicRenderRevision({ kind: 'home' })).toBeNull();
  });
  it('never uses a stale revision after timeout, database error or missing configuration', async () => {
    fetcher.mockRejectedValueOnce(new Error('timeout'));
    expect(await publicRenderRevision({ kind: 'home' })).toBeNull();
    fetcher.mockResolvedValueOnce(new Response('unavailable', { status: 503 }));
    expect(await publicRenderRevision({ kind: 'home' })).toBeNull();
    vi.stubEnv('SUPABASE_PUBLISHABLE_KEY', '');
    expect(await publicRenderRevision({ kind: 'home' })).toBeNull();
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it('does not follow redirects or forward an API key to another endpoint', async () => {
    fetcher.mockResolvedValueOnce(new Response(null, { status: 302, headers: { location: 'https://other.example.test' } }));
    expect(await publicRenderRevision({ kind: 'product', slug: 'mini-lavadora' })).toBeNull();
    expect(fetcher).toHaveBeenCalledOnce();
    expect(fetcher.mock.calls[0]![1].redirect).toBe('manual');
  });
});
