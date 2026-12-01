/** Internal store identity stays unchanged; these are its public addresses. */
export const ROOT_STOREFRONT_ID = 'eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8';
export const ROOT_STOREFRONT_SLUG = 'nova-loja';
export function storeHomePath(slug?: string | null): string {
  return !slug || slug === 'principal' || slug === ROOT_STOREFRONT_SLUG ? '/' : `/loja/${encodeURIComponent(slug)}`;
}
export function storeCollectionPath<T extends { id: string; slug?: string }>(slug: string, collection: T): string {
  const home = storeHomePath(slug);
  return `${home === '/' ? '' : home}/colecao/${encodeURIComponent(collection.slug || collection.id)}`;
}

/** Only aliases owned by the root storefront are redirected. */
export function canonicalStorefrontPath(path: string): string | null {
  if (/^\/loja(?:\/(?:nova-loja|principal))?\/?$/.test(path)) return '/';
  const collection = path.match(/^\/loja\/nova-loja\/colecao\/([^/]+)\/?$/);
  return collection ? `/colecao/${collection[1]}` : null;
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
