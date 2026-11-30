import { describe, expect, it } from 'vitest';
import { applyReferenceFooter, companyAddress, createDefaultFooter, footerLinkHref, normalizeFooter } from './store-footer';
import { resolvePolicyPage } from './policy-page';
import { builtinPages } from './store-pages';

const store = { slug: 'nova-loja', pages: builtinPages({ policies: { privacy: 'x', refund: '', shipping: '', terms: '' } } as never), collections: [{ id: 'c1', title: 'Ofertas', enabled: true, product_ids: [], slug: 'ofertas' }, { id: 'c2', title: 'Oculta', enabled: false, product_ids: [] }] };

describe('rodapé modelo referência', () => {
  it('cria Institucional, Categorias e Termos e Políticas só com páginas e coleções reais', () => {
    const f = applyReferenceFooter(createDefaultFooter({}), store as never);
    expect(f.model).toBe('reference');
    expect(f.tabs.items.map(t => t.title)).toEqual(['Institucional', 'Categorias', 'Termos e Políticas']);
    expect(f.tabs.items[1]!.links.map(l => l.label)).toEqual(['Ofertas']);
    const hrefs = f.tabs.items[2]!.links.map(l => footerLinkHref(l, store, store.collections as never));
    expect(hrefs).toEqual(['/termos-de-uso?loja=nova-loja', '/politica-de-privacidade?loja=nova-loja', '/politica-de-entrega?loja=nova-loja', '/politica-de-reembolso?loja=nova-loja']);
    expect(footerLinkHref(f.tabs.items[1]!.links[0]!, store, store.collections as never)).toBe('/colecao/ofertas');
  });
  it('usa sempre o modelo preto em colunas, mesmo em configurações antigas', () => {
    expect(normalizeFooter({ ...createDefaultFooter({}), model: 'reference' })!.model).toBe('reference');
    const { model: _m, ...old } = createDefaultFooter({});
    expect(normalizeFooter(old)!.model).toBe('reference');
    expect(normalizeFooter({ ...createDefaultFooter({}), model: 'classic' as never })!.model).toBe('reference');
  });
  it('monta o endereço da Praxis com os campos cadastrados', () => {
    const fields = createDefaultFooter({}).company.fields;
    const set = (k: keyof typeof fields, value: string) => { fields[k] = { value, show: true }; };
    set('street', 'Rodovia MG-173'); set('number', 's/n'); set('complement', 'Km 15, Monjolinho'); set('district', 'Ribeirão Rezende'); set('city', 'Cachoeira de Minas'); set('state', 'MG'); set('zip', '37545-000');
    expect(companyAddress(fields)).toBe('Rodovia MG-173, s/n, Km 15, Monjolinho, Ribeirão Rezende, Cachoeira de Minas – MG, CEP 37545-000');
  });
});
describe('modelo das políticas', () => {
  it('só vale quando ligado', () => {
    expect(resolvePolicyPage(undefined)).toBeNull();
    expect(resolvePolicyPage({ enabled: false })).toBeNull();
    expect(resolvePolicyPage({ enabled: true })?.back_label).toBe('Voltar para a loja');
  });
});
