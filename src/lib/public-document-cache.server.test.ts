// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { createDocumentMemoryCache, layeredDocumentCache } from './public-document-cache.server';
const key = (name: string) => new Request('https://www.vivellar.com/' + name);
const document = (body = 'public page') => new Response(body, { headers: { 'content-type': 'text/html', 'x-storefront-document': 'product' } });

describe('bounded prepared documents', () => {
  it('returns independent bodies and headers for concurrent visitors', async () => {
    const cache = createDocumentMemoryCache(); await cache.put(key('a'), document());
    const a = await cache.match(key('a')), b = await cache.match(key('a'));
    a!.headers.set('visitor', 'a');
    expect(b!.headers.has('visitor')).toBe(false);
    expect(await a!.text()).toBe('public page'); expect(await b!.text()).toBe('public page');
  });
  it('expires copies after an hour even if the catalog revision did not change', async () => {
    let now = 0; const cache = createDocumentMemoryCache(() => now);
    await cache.put(key('a'), document()); now = 3600_000;
    expect(await cache.match(key('a'))).toBeUndefined();
  });
  it('evicts the least recently used copy after 16 entries', async () => {
    const cache = createDocumentMemoryCache();
    for (let i = 0; i < 16; i++) await cache.put(key(String(i)), document());
    await cache.match(key('0')); await cache.put(key('16'), document());
    expect(await cache.match(key('0'))).toBeDefined(); expect(await cache.match(key('1'))).toBeUndefined();
  });
  it('limits retained bodies to four MiB in total', async () => {
    const cache = createDocumentMemoryCache();
    for (let i = 0; i < 5; i++) await cache.put(key(String(i)), document('x'.repeat(900 * 1024)));
    expect(await cache.match(key('0'))).toBeUndefined(); expect(await cache.match(key('4'))).toBeDefined();
  });
  it('does not retain an oversized replacement or leave its previous body available', async () => {
    const cache = createDocumentMemoryCache(); await cache.put(key('a'), document());
    await cache.put(key('a'), document('x'.repeat(1024 * 1024 + 1)));
    expect(await cache.match(key('a'))).toBeUndefined();
  });
  it('reuses local copies when the host exposes but rejects shared cache operations', async () => {
    const local = createDocumentMemoryCache(), edge = { match: vi.fn().mockRejectedValue(new Error('hosting restriction')), put: vi.fn().mockRejectedValue(new Error('hosting restriction')) };
    const first = layeredDocumentCache(local, edge);
    expect(await first.match(key('a'))).toBeUndefined(); await first.put(key('a'), document());
    const next = layeredDocumentCache(local, edge), hit = await next.match(key('a'));
    expect(hit!.headers.get('x-storefront-cache-storage')).toBe('memory'); expect(await hit!.text()).toBe('public page');
    expect(edge.match).toHaveBeenCalledOnce(); expect(edge.put).not.toHaveBeenCalled();
  });
  it('a failed shared write cannot invalidate the local prepared document', async () => {
    const local = createDocumentMemoryCache(), edge = { match: vi.fn().mockResolvedValue(undefined), put: vi.fn().mockRejectedValue(new Error('write disabled')) };
    const cache = layeredDocumentCache(local, edge);
    await cache.put(key('a'), document()); expect(await (await cache.match(key('a')))!.text()).toBe('public page');
  });
  it('still uses an available shared copy after a process has restarted', async () => {
    const edge = { match: vi.fn(async () => document()), put: vi.fn() };
    const hit = await layeredDocumentCache(createDocumentMemoryCache(), edge).match(key('a'));
    expect(hit!.headers.get('x-storefront-cache-storage')).toBe('edge'); expect(await hit!.text()).toBe('public page');
  });
});
