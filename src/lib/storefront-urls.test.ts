import { describe, expect, it } from 'vitest';
import { canonicalStorefrontHref, canonicalStorefrontPath, legacyStorefrontRedirect, storeCollectionPath, storeHomePath, storefrontAliasHref } from './storefront-urls';

describe('canonical storefront addresses', () => {
  it('normalizes router aliases on Vercel and custom domains without borrowing another store', () => {
    for (const origin of ['https://loja-supabase-vercel.vercel.app', 'https://minha-loja.example']) {
      expect(storefrontAliasHref(origin + '/loja/?utm_source=anuncio#produtos')).toBe('/?utm_source=anuncio#produtos');
      expect(storefrontAliasHref(origin + '/loja/nova-loja')).toBe('/');
      expect(storefrontAliasHref(origin + '/loja/nova-loja/colecao/cozinha?q=1')).toBe('/colecao/cozinha?q=1');
      expect(storefrontAliasHref(origin + '/loja/outra-loja?utm_source=anuncio')).toBeNull();
    }
  });
  it('uses the root and clean collections for Vivellar while retaining other store scopes', () => {
    expect(storeHomePath('nova-loja')).toBe('/');
    expect(storeHomePath('principal')).toBe('/');
    expect(storeHomePath('other')).toBe('/loja/other');
    expect(storeCollectionPath('nova-loja', { id: 'one', slug: 'mais-vendidos' })).toBe('/colecao/mais-vendidos');
    expect(storeCollectionPath('other', { id: 'one', slug: 'mais-vendidos' })).toBe('/loja/other/colecao/mais-vendidos');
    expect(storeCollectionPath('nova-loja', { id: 'one' })).toBe('/colecao/one');
  });
  it('redirects only exact legacy home/collection aliases and preserves every tracking parameter', () => {
    const query = '?utm_source=facebook&utm_campaign=one%2Btwo&fbclid=abc';
    for (const path of ['/loja', '/loja/', '/loja/nova-loja', '/loja/nova-loja/', '/loja/principal']) {
      for (const method of ['GET', 'HEAD']) {
        const response = legacyStorefrontRedirect(new Request('https://vivellar.com' + path + query, { method }));
        expect(response?.status).toBe(308);
        expect(response?.headers.get('Location')).toBe('/' + query);
      }
    }
    expect(legacyStorefrontRedirect(new Request('https://vivellar.com/loja/nova-loja/colecao/cameras-de-seguranca/' + query))?.headers.get('Location')).toBe('/colecao/cameras-de-seguranca' + query);
    for (const path of ['/', '/colecao/mais-vendidos', '/produto/lavadora', '/pagamento', '/loja/another', '/loja/nova-loja-other', '/loja/another/colecao/sale', '/loja/nova-loja/pagina/sobre']) expect(canonicalStorefrontPath(path)).toBeNull();
    expect(legacyStorefrontRedirect(new Request('https://vivellar.com/loja/nova-loja', { method: 'POST' }))).toBeNull();
  });
  it('normalizes saved menu/footer addresses without rewriting external destinations, custom pages or anchors', () => {
    expect(canonicalStorefrontHref('/loja/nova-loja?utm_term=one%20two#produtos')).toBe('/?utm_term=one%20two#produtos');
    expect(canonicalStorefrontHref('https://vivellar.com/loja/nova-loja/colecao/cozinha?utm_source=x')).toBe('https://vivellar.com/colecao/cozinha?utm_source=x');
    for (const href of ['https://external.test/loja/nova-loja', '//external.test/loja/nova-loja', '/loja/another', '/loja/nova-loja/pagina/sobre', '/produto/lavadora', '#colecao-one', 'mailto:email@example.test']) expect(canonicalStorefrontHref(href)).toBe(href);
  });
});
