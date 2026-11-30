import { publicRenderRevision, type PublicRenderPage } from './public-render-revision.server';
import { publicDocumentCache } from './public-document-cache.server';

declare const __STOREFRONT_CACHE_BUILD__: string;
type LifetimeRequest = Request & { waitUntil?: (task: Promise<unknown>) => void };
function publishedHost(host: string): boolean {
  const configured = process.env['PUBLIC_SITE_URL'] || (process.env['VERCEL_PROJECT_PRODUCTION_URL'] ? `https://${process.env['VERCEL_PROJECT_PRODUCTION_URL']}` : '');
  try {
    const url = new URL(configured);
    return url.protocol === 'https:' && (host === url.hostname || (url.hostname.startsWith('www.') && host === url.hostname.slice(4)));
  } catch { return false; }
}
const AD_QUERY = /^(?:utm_[a-z0-9_]+|src|sck|fbclid|gclid|dclid|gbraid|wbraid|msclkid|ttclid|gad_source|gad_campaignid|_gl)$/i;
const TRACKING_COOKIE = /^(?:_fbp|_fbc|_ga(?:_[a-z0-9]+)?|_gid|_gat(?:_[a-z0-9_]+)?|_gcl_au|_clck|_clsk|__cf_bm|cf_clearance|_cfuvid)$/i;
const BROWSER_CACHE_CONTROL = 'no-cache, must-revalidate, max-age=0';

/** Unknown queries, auth/session cookies, previews and non-document fetches use
 * the original handler. Only the three public storefront document routes qualify. */
export function publicRenderPage(request: Request): PublicRenderPage | null {
  const url = new URL(request.url), headers = request.headers;
  if (request.method !== 'GET' || url.protocol !== 'https:' || !publishedHost(url.hostname) || url.port) return null;
  if (headers.has('authorization') || headers.has('range') || headers.has('x-tsr-serverfn') || headers.has('x-tsr-redirect') || headers.has('x-tss-shell')) return null;
  if (!/(?:text\/html|\*\/\*)/i.test(headers.get('accept') ?? '*/*')) return null;
  if (headers.get('sec-fetch-dest') && headers.get('sec-fetch-dest') !== 'document') return null;
  if ([...url.searchParams.keys()].some(key => !AD_QUERY.test(key))) return null;
  const cookies = (headers.get('cookie') ?? '').split(';').map(part => part.trim().split('=')[0]).filter(Boolean);
  if (cookies.some(name => !TRACKING_COOKIE.test(name!))) return null;
  if (url.pathname === '/') return { kind: 'home' };
  const match = url.pathname.match(/^\/(produto|colecao)\/([a-z0-9][a-z0-9-]{0,159})$/);
  return match ? { kind: match[1] === 'produto' ? 'product' : 'collection', slug: match[2]! } : null;
}

function documentRequest(request: Request): LifetimeRequest {
  const url = new URL(request.url);
  url.search = '';
  // No visitor's cookies, referrer, click ID or auth can enter shared HTML.
  const clean = new Request(url, { headers: { accept: 'text/html' }, signal: request.signal }) as LifetimeRequest;
  const lifetime = (request as LifetimeRequest).waitUntil;
  if (lifetime) clean.waitUntil = lifetime.bind(request);
  return clean;
}

function delivered(response: Response, result: 'HIT' | 'MISS' | 'BYPASS'): Response {
  const headers = new Headers(response.headers);
  headers.set('Cache-Control', BROWSER_CACHE_CONTROL);
  headers.set('X-Storefront-Cache', result);
  headers.delete('age');
  headers.delete('x-storefront-document');
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

function cacheable(response: Response, page: PublicRenderPage): boolean {
  const headers = response.headers;
  return response.status === 200 && headers.get('x-storefront-document') === page.kind
    && /text\/html/i.test(headers.get('content-type') ?? '')
    && !headers.has('set-cookie') && !headers.has('location')
    && !/(?:private|no-store)/i.test(headers.get('cache-control') ?? '')
    && !(headers.get('vary') ?? '').split(',').some(value => value.trim() && value.trim().toLowerCase() !== 'accept-encoding')
    && !/nonce-/i.test(headers.get('content-security-policy') ?? '');
}

async function uncached(request: Request, render: (request: Request) => Promise<Response>, page: PublicRenderPage, reason: string): Promise<Response> {
  const response = await render(request);
  if (cacheable(response, page)) {
    try {
      response.headers.set('X-Storefront-Cache', 'BYPASS');
      response.headers.set('X-Storefront-Cache-Reason', reason);
    } catch { /* Immutable response headers never interrupt normal rendering. */ }
  }
  return response;
}

/** Revision-keyed edge copies require a fresh public timestamp check. Checkout,
 * orders, tracking, APIs and admin never enter this path. Unsupported runtimes
 * and cache failures retain the existing rendering behavior. */
export async function withStorefrontCache(request: Request, render: (request: Request) => Promise<Response>): Promise<Response> {
  const page = publicRenderPage(request);
  const cache = page ? publicDocumentCache() : undefined;
  const build = typeof __STOREFRONT_CACHE_BUILD__ === 'string' ? __STOREFRONT_CACHE_BUILD__ : '';
  if (!page) return render(request);
  if (!cache || !build) return uncached(request, render, page, !cache ? 'runtime' : 'build');
  const revision = await publicRenderRevision(page);
  if (!revision) return uncached(request, render, page, 'revision');
  const keyUrl = new URL(request.url);
  keyUrl.search = '';
  keyUrl.searchParams.set('__storefront_build', build);
  keyUrl.searchParams.set('__storefront_revision', revision);
  const key = new Request(keyUrl, { headers: { accept: 'text/html' } });
  try {
    const hit = await cache.match(key);
    if (hit && cacheable(hit, page)) return delivered(hit, 'HIT');
  } catch { return uncached(request, render, page, 'cache-read'); }

  const response = await render(documentRequest(request));
  if (!cacheable(response, page)) return response;
  const copy = response.clone(), headers = new Headers(copy.headers);
  // This TTL is internal only. Browsers/CDNs must still run the revision check.
  headers.set('Cache-Control', 'public, max-age=3600');
  const task = Promise.resolve().then(() => cache.put(key, new Response(copy.body, { status: copy.status, headers }))).catch(() => {});
  try {
    const lifetime = (request as LifetimeRequest).waitUntil;
    if (lifetime) lifetime.call(request, task);
    else await task;
  } catch { await task; }
  return delivered(response, 'MISS');
}
