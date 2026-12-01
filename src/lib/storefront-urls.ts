import identity from '../../standalone/identity.json';

/** Runtime, cache and installation share the identity of the existing catalog. */
export const ROOT_STOREFRONT_ID = identity.store_id;
export const ROOT_STOREFRONT_SLUG = identity.store_slug;
// The empty installation's old address remains a bookmark, not a second home.
const rootAliases = new Set([ROOT_STOREFRONT_SLUG, 'principal', 'nova-loja']);
export function storeHomePath(slug?: string | null): string {
  return !slug || rootAliases.has(slug) ? '/' : `/loja/${encodeURIComponent(slug)}`;
}
export function storeCollectionPath<T extends { id: string; slug?: string }>(slug: string, collection: T): string {
  const home = storeHomePath(slug);
  return `${home === '/' ? '' : home}/colecao/${encodeURIComponent(collection.slug || collection.id)}`;
}

/** Only aliases owned by the root storefront are redirected. */
export function canonicalStorefrontPath(path: string): string | null {
  if (/^\/loja\/?$/.test(path)) return '/';
  const alias = path.match(/^\/loja\/([^/]+)(?:\/colecao\/([^/]+))?\/?$/);
  if (!alias || !rootAliases.has(alias[1]!)) return null;
  return alias[2] ? `/colecao/${alias[2]}` : '/';
}

/** Router locations belong to this app, including its Vercel and custom domains. */
export function storefrontAliasHref(href: string): string | null {
  const url = new URL(href, 'https://store.invalid');
  const path = canonicalStorefrontPath(url.pathname);
  return path ? `${path}${url.search}${url.hash}` : null;
}
export function canonicalStorefrontHref(href: string): string {
  try {
    const relative = href.startsWith('/') && !href.startsWith('//');
    const url = new URL(href, 'https://www.vivellar.com');
    if (!relative && !['vivellar.com', 'www.vivellar.com', 'vivellar.lovable.app', 'vitrinebrasil.lovable.app'].includes(url.hostname)) return href;
    const path = canonicalStorefrontPath(url.pathname);
    if (!path) return href;
    return `${relative ? '' : url.origin}${path}${url.search}${url.hash}`;
  } catch { return href; }
}
export function legacyStorefrontRedirect(request: Request): Response | null {
  if (request.method !== 'GET' && request.method !== 'HEAD') return null;
  const href = storefrontAliasHref(request.url);
  return href ? new Response(null, { status: 308, headers: { Location: href } }) : null;
}
