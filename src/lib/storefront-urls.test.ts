import { describe, expect, it } from 'vitest';
import { ROOT_STOREFRONT_ID, ROOT_STOREFRONT_SLUG, canonicalStorefrontHref, canonicalStorefrontPath, legacyStorefrontRedirect, storeCollectionPath, storeHomePath, storefrontAliasHref } from './storefront-urls';

describe('canonical storefront addresses', () => {
  it('opens the existing Florena catalog at the root instead of the empty installation', () => {
    expect(ROOT_STOREFRONT_ID).toBe('55c8c869-b2dd-4320-b9c7-89640f5ff8e1');
    expect(ROOT_STOREFRONT_SLUG).toBe('praxy');
    expect(storeHomePath('praxy')).toBe('/');
    expect(storeCollectionPath('praxy', { id: 'one', slug: 'cozinha' })).toBe('/colecao/cozinha');
  });
  it('normalizes router aliases on Vercel and custom domains without borrowing another store', () => {
    for (const origin of ['https://loja-supabase-vercel.vercel.app', 'https://minha-loja.example']) {
      expect(storefrontAliasHref(origin + '/loja/?utm_source=anuncio#produtos')).toBe('/?utm_source=anuncio#produtos');
      expect(storefrontAliasHref(origin + '/loja/nova-loja')).toBe('/');
      expect(storefrontAliasHref(origin + '/loja/nova-loja/colecao/cozinha?q=1')).toBe('/colecao/cozinha?q=1');
      expect(storefrontAliasHref(origin + '/loja/praxy?utm_source=ad#produtos')).toBe('/?utm_source=ad#produtos');
      expect(storefrontAliasHref(origin + '/loja/praxy/colecao/cozinha?q=1')).toBe('/colecao/cozinha?q=1');
      expect(storefrontAliasHref(origin + '/loja/outra-loja?utm_source=anuncio')).toBeNull();
    }
  });
  it('uses one root for current and retired installation addresses while retaining other store scopes', () => {
    expect(storeHomePath('nova-loja')).toBe('/');
    expect(storeHomePath('principal')).toBe('/');
    expect(storeHomePath('other')).toBe('/loja/other');
    expect(storeCollectionPath('nova-loja', { id: 'one', slug: 'mais-vendidos' })).toBe('/colecao/mais-vendidos');
    expect(storeCollectionPath('other', { id: 'one', slug: 'mais-vendidos' })).toBe('/loja/other/colecao/mais-vendidos');
    expect(storeCollectionPath('nova-loja', { id: 'one' })).toBe('/colecao/one');
  });
  it('redirects only exact legacy home/collection aliases and preserves every tracking parameter', () => {
    const query = '?utm_source=facebook&utm_campaign=one%2Btwo&fbclid=abc';
    for (const path of ['/loja', '/loja/', '/loja/praxy', '/loja/praxy/', '/loja/nova-loja', '/loja/nova-loja/', '/loja/principal']) {
      for (const method of ['GET', 'HEAD']) {
        const response = legacyStorefrontRedirect(new Request('https://vivellar.com' + path + query, { method }));
        expect(response?.status).toBe(308);
        expect(response?.headers.get('Location')).toBe('/' + query);
      }
    }
    expect(legacyStorefrontRedirect(new Request('https://vivellar.com/loja/nova-loja/colecao/cameras-de-seguranca/' + query))?.headers.get('Location')).toBe('/colecao/cameras-de-seguranca' + query);
    expect(legacyStorefrontRedirect(new Request('https://loja-supabase-vercel.vercel.app/loja/praxy/colecao/cozinha/' + query))?.headers.get('Location')).toBe('/colecao/cozinha' + query);
    for (const path of ['/', '/colecao/mais-vendidos', '/produto/lavadora', '/pagamento', '/loja/another', '/loja/praxy-other', '/loja/nova-loja-other', '/loja/another/colecao/sale', '/loja/praxy/pagina/sobre', '/loja/nova-loja/pagina/sobre']) expect(canonicalStorefrontPath(path)).toBeNull();
    expect(legacyStorefrontRedirect(new Request('https://vivellar.com/loja/nova-loja', { method: 'POST' }))).toBeNull();
  });
  it('normalizes saved menu/footer addresses without rewriting external destinations, custom pages or anchors', () => {
    expect(canonicalStorefrontHref('/loja/nova-loja?utm_term=one%20two#produtos')).toBe('/?utm_term=one%20two#produtos');
    expect(canonicalStorefrontHref('/loja/praxy?utm_term=one%20two#produtos')).toBe('/?utm_term=one%20two#produtos');
    expect(canonicalStorefrontHref('https://vivellar.com/loja/nova-loja/colecao/cozinha?utm_source=x')).toBe('https://vivellar.com/colecao/cozinha?utm_source=x');
    for (const href of ['https://external.test/loja/nova-loja', '//external.test/loja/nova-loja', '/loja/another', '/loja/nova-loja/pagina/sobre', '/produto/lavadora', '#colecao-one', 'mailto:email@example.test']) expect(canonicalStorefrontHref(href)).toBe(href);
  });
});
