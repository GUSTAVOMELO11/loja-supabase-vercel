// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ revision: vi.fn() }));
vi.mock('./public-render-revision.server', () => ({ publicRenderRevision: mocks.revision }));
import { publicRenderPage, withStorefrontCache } from './storefront-cache.server';

const productPath = '/produto/mini-lavadora';
const request = (path = productPath, init?: RequestInit) => new Request('https://www.vivellar.com' + path, init);
const html = (body = 'public product', headers: HeadersInit = {}, status = 200) => new Response(body, { status, headers: { 'content-type': 'text/html', 'x-storefront-document': 'product', ...headers } });
let entries: Map<string, Response>;
const cache = { match: vi.fn(), put: vi.fn() };
let buildNumber = 0;
beforeEach(() => {
  vi.stubEnv('PUBLIC_SITE_URL', 'https://www.vivellar.com');
  entries = new Map();
  vi.clearAllMocks();
  vi.stubGlobal('__STOREFRONT_CACHE_BUILD__', 'test-build-' + ++buildNumber);
  vi.stubGlobal('caches', { default: cache });
  mocks.revision.mockReset().mockResolvedValue('revision-a');
  cache.match.mockReset().mockImplementation(async key => entries.get(key.url)?.clone());
  cache.put.mockReset().mockImplementation(async (key, value) => { entries.set(key.url, value.clone()); });
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe('public document boundary', () => {
  it('uses only the new configured production host, leaving the original store outside its cache', () => {
    vi.stubEnv('PUBLIC_SITE_URL', 'https://nova-loja.vercel.app');
    expect(publicRenderPage(new Request('https://nova-loja.vercel.app/'))).toEqual({ kind: 'home' });
    expect(publicRenderPage(request('/'))).toBeNull();
    expect(publicRenderPage(new Request('https://other.vercel.app/'))).toBeNull();
  });
  it.each(['/', '/produto/mini-lavadora', '/colecao/mais-vendidos'])('accepts only a public storefront document: %s', path => {
    expect(publicRenderPage(request(path))).toBeTruthy();
  });
  it.each([
    '/admin', '/admin/loja/id', '/checkout-v1', '/checkout-novo', '/rastrear-pedido', '/pedido/id',
    '/api/public/media/photo.webp', '/_serverFn/id', '/loja/other', '/produto/a/extra',
    productPath + '?preview=true', productPath + '?pedido=123', productPath + '?token=private',
    productPath + '?store_id=foreign', '/colecao/a?min=20',
  ])('bypasses private, functional, preview and unknown-query requests: %s', path => {
    expect(publicRenderPage(request(path))).toBeNull();
  });
  it.each([
    { method: 'POST' }, { method: 'HEAD' }, { headers: { authorization: 'Bearer fixture' } },
    { headers: { cookie: 'sb-project-auth-token.0=fixture' } }, { headers: { cookie: 'session=fixture' } },
    { headers: { accept: 'application/json' } }, { headers: { range: 'bytes=0-10' } },
    { headers: { 'sec-fetch-dest': 'empty' } }, { headers: { 'x-tsr-serverfn': 'true' } },
  ])('keeps authenticated/non-document requests on the original path (%#)', init => {
    expect(publicRenderPage(request(productPath, init))).toBeNull();
  });
  it('never caches a preview host or an unrecognized public host', () => {
    expect(publicRenderPage(new Request('https://id-preview--fixture.lovable.app' + productPath))).toBeNull();
    expect(publicRenderPage(new Request('https://other.example' + productPath))).toBeNull();
  });
});

describe('revision-keyed public HTML', () => {
  it('reuses the prepared document after checking the current revision on every visit', async () => {
    const render = vi.fn(async () => html());
    expect((await withStorefrontCache(request(), render)).headers.get('x-storefront-cache')).toBe('MISS');
    const hit = await withStorefrontCache(request(), render);
    expect(hit.headers.get('x-storefront-cache')).toBe('HIT');
    expect(await hit.text()).toBe('public product');
    expect(render).toHaveBeenCalledOnce();
    expect(mocks.revision).toHaveBeenCalledTimes(2);
    expect(hit.headers.get('cache-control')).toBe('no-cache, must-revalidate, max-age=0');
    expect(hit.headers.has('x-storefront-document')).toBe(false);
    expect(cache.put.mock.calls[0]![1].headers.get('cache-control')).toBe('public, max-age=3600');
  });
  it('a price, stock, review or theme revision makes the next visitor receive a newly rendered page', async () => {
    const render = vi.fn().mockImplementationOnce(async () => html('price 100')).mockImplementationOnce(async () => html('price 90'));
    await withStorefrontCache(request(), render);
    mocks.revision.mockResolvedValue('revision-b');
    const changed = await withStorefrontCache(request(), render);
    expect(changed.headers.get('x-storefront-cache')).toBe('MISS');
    expect(await changed.text()).toBe('price 90');
    expect(await (await withStorefrontCache(request(), render)).text()).toBe('price 90');
    expect(render).toHaveBeenCalledTimes(2);
  });
  it('different ads reuse public HTML without sharing click IDs, cookies, referrers or browser URLs', async () => {
    const render = vi.fn(async (r: Request) => html(r.url));
    const a = request(productPath + '?utm_source=ad-a&fbclid=click-a', { headers: { cookie: '_fbp=visitor-a', referer: 'https://example.test/private?email=a' } });
    const b = request(productPath + '?utm_source=ad-b&fbclid=click-b', { headers: { cookie: '_fbp=visitor-b' } });
    await withStorefrontCache(a, render);
    const hit = await withStorefrontCache(b, render);
    expect(await hit.text()).toBe('https://www.vivellar.com' + productPath);
    expect(render.mock.calls[0]![0].headers.has('cookie')).toBe(false);
    expect(render.mock.calls[0]![0].headers.has('referer')).toBe(false);
    expect(b.url).toContain('utm_source=ad-b&fbclid=click-b');
    expect(render).toHaveBeenCalledOnce();
  });
  it('new deployments and different public origins cannot reuse an old document', async () => {
    const render = vi.fn(async () => html());
    await withStorefrontCache(request(), render);
    vi.stubGlobal('__STOREFRONT_CACHE_BUILD__', 'build-b');
    await withStorefrontCache(request(), render);
    await withStorefrontCache(new Request('https://vivellar.com' + productPath), render);
    expect(render).toHaveBeenCalledTimes(3);
  });
  it('a missing/deleted/inactive product or failed revision read never serves the previously saved page', async () => {
    const render = vi.fn().mockImplementationOnce(async () => html()).mockImplementationOnce(async () => html('not found', {}, 404));
    await withStorefrontCache(request(), render);
    mocks.revision.mockResolvedValue(null);
    const response = await withStorefrontCache(request(), render);
    expect(response.status).toBe(404);
    expect(await response.text()).toBe('not found');
    expect(render).toHaveBeenCalledTimes(2);
  });
  it.each([
    () => html('error', {}, 500), () => html('missing', {}, 404),
    () => html('private', { 'cache-control': 'private' }), () => html('private', { 'cache-control': 'no-store' }),
    () => html('session', { 'set-cookie': 'session=fixture' }),
    () => html('varies', { vary: 'Cookie' }), () => html('nonce', { 'content-security-policy': "script-src 'nonce-fixture'" }),
    () => html('wrong route', { 'x-storefront-document': 'home' }),
    () => new Response('soft error', { headers: { 'content-type': 'text/html' } }),
    () => Response.json({ private: true }),
  ])('does not retain errors, sessions, soft-error fallbacks or personalized responses (%#)', async make => {
    const original = make();
    expect(await withStorefrontCache(request(), async () => original)).toBe(original);
    expect(cache.put).not.toHaveBeenCalled();
  });
  it('a runtime without shared cache can still reuse an admitted public document locally', async () => {
    vi.stubGlobal('caches', undefined);
    const original = request(productPath + '?utm_source=ad', { headers: { cookie: '_fbp=visitor' } });
    const render = vi.fn(async () => html());
    expect((await withStorefrontCache(original, render)).headers.get('x-storefront-cache')).toBe('MISS');
    const hit = await withStorefrontCache(original, render);
    expect(hit.headers.get('x-storefront-cache')).toBe('HIT');
    expect(hit.headers.get('x-storefront-cache-storage')).toBe('memory');
    expect(render).toHaveBeenCalledOnce();
    expect(original.url).toContain('utm_source=ad');
    expect(mocks.revision).toHaveBeenCalledTimes(2);
  });
  it('exposes a non-sensitive revision bypass diagnostic without changing the normal response', async () => {
    mocks.revision.mockResolvedValue(null);
    const response = html();
    expect(await withStorefrontCache(request(), async () => response)).toBe(response);
    expect(response.headers.get('x-storefront-cache-reason')).toBe('revision');
    expect(await response.text()).toBe('public product');
  });
  it('cache read/write failures do not break a working public page', async () => {
    cache.match.mockRejectedValueOnce(new Error('edge unavailable'));
    const render = vi.fn(async () => html());
    expect(await (await withStorefrontCache(request(), render)).text()).toBe('public product');
    mocks.revision.mockResolvedValue('revision-after-read-failure');
    cache.put.mockImplementationOnce(() => { throw new Error('put unavailable'); });
    expect(await (await withStorefrontCache(request(), render)).text()).toBe('public product');
  });
  it('retains the cache write beyond the response using the actual request lifetime hook', async () => {
    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    cache.put.mockReturnValue(pending);
    const tasks: Promise<unknown>[] = [];
    const req = Object.assign(request(), { waitUntil: (task: Promise<unknown>) => { tasks.push(task); } });
    const response = await withStorefrontCache(req, async () => html());
    expect(await response.text()).toBe('public product');
    expect(tasks).toHaveLength(1);
    release(); await tasks[0];
  });
});
