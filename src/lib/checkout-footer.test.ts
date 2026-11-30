import { describe, expect, it } from 'vitest';
import { checkoutCopyright, checkoutFooterPolicies, checkoutFooterPayments, resolveCheckoutFooter } from './checkout-footer';
import { newCheckoutSchema } from './new-checkout';
import { resolvePaymentMethods } from './payment-methods';
import type { StoreSettings } from './product-types';

const store = { id: 'eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8', name: 'Praxy', slug: 'nova-loja', policies: { privacy: 'Política real' } } as StoreSettings;
describe('checkout footer rules', () => {
  it('uses the approved Praxis data only in its own store', () => {
    const f = resolveCheckoutFooter(undefined, store);
    expect(f.company_name).toBe('PRAXIS'); expect(f.email).toBe('suporte@praxis.com'); expect(f.cnpj).toBe('91.360.733/0001-92');
    expect(f.address).toBe('Rodovia MG-173, Km 15, Monjolinho, Ribeirão Rezende, Cachoeira de Minas – MG, CEP 37545-000.');
    expect(resolveCheckoutFooter(undefined, { ...store, id: 'other', name: 'Outra loja' }).cnpj).toBe('');
  });
  it('does not invent Whatsapp or legal name', () => { const f = resolveCheckoutFooter(undefined, store); expect(f.whatsapp).toBe(''); expect(f.legal_name).toBe(''); });
  it('prioritizes registered values and preserves intentionally cleared fields', () => {
    expect(resolveCheckoutFooter(undefined, { ...store, support_email: 'real@loja.com' }).email).toBe('real@loja.com');
    expect(resolveCheckoutFooter({ email: '' }, store).email).toBe('');
  });
  it('does not import existing store policies or legacy destinations', () => {
    expect(resolveCheckoutFooter(undefined, store).policies).toEqual([]);
    expect(resolveCheckoutFooter({ links: [{ id: 'p', label: 'Privacidade', page: 'privacy', visible: true }] }, store).policies).toEqual([]);
    expect(store.policies.privacy).toBe('Política real');
  });
  it('only displays activated policies with both name and text', () => {
    const footer = resolveCheckoutFooter({ policies: [
      { id: '1', name: 'Privacidade', text: 'Primeiro parágrafo.\n\nSegundo parágrafo.', visible: true },
      { id: '2', name: 'Oculta', text: 'Conteúdo', visible: false },
      { id: '3', name: '   ', text: 'Conteúdo', visible: true },
      { id: '4', name: 'Sem texto', text: '  ', visible: true },
      { id: '5', name: 'Entrega', text: 'Prazo cadastrado', visible: true },
    ] }, store);
    expect(checkoutFooterPolicies(footer).map(p => p.id)).toEqual(['1', '5']);
    expect(checkoutFooterPolicies({ ...footer, policies_visible: false })).toEqual([]);
  });
  it('stores any number of custom policies with paragraphs independently per store', () => {
    const policies = Array.from({ length: 25 }, (_, i) => ({ id: String(i), name: `Política ${i}`, text: 'Um\n\nDois', visible: true }));
    const saved = newCheckoutSchema.parse({ footer: { policies } });
    expect(saved.footer?.policies).toEqual(policies);
    expect(resolveCheckoutFooter(undefined, { ...store, id: 'other', name: 'Outra loja' }).policies).toEqual([]);
  });
  it('only displays enabled payment methods and brands', () => {
    expect(checkoutFooterPayments(resolvePaymentMethods({ pix: { enabled: false }, card: { enabled: false } }))).toEqual([]);
    expect(checkoutFooterPayments(resolvePaymentMethods({ pix: { enabled: true }, card: { brands: [{ id: 'v', name: 'Visa', url: '/visa.svg', enabled: true }, { id: 'e', name: 'Elo', url: '/elo.svg', enabled: false }] } }))).toEqual(['Pix', 'Visa']);
  });
  it('uses the current year supplied to the copyright', () => { expect(checkoutCopyright(resolveCheckoutFooter(undefined, store), 2027)).toBe('© 2027 PRAXIS. Todos os direitos reservados.'); });
  it('persists independent groups, links and styles without changing payment settings', () => {
    const saved = newCheckoutSchema.parse({ footer: { email: 'editado@loja.com', contact_visible: false, links: [{ id: 'p', label: 'Privacidade', page: 'privacy', visible: true }], gap: 18 }, payment: { initial_method: 'none' } });
    expect(saved.footer?.contact_visible).toBe(false); expect(saved.footer?.links?.[0]?.page).toBe('privacy'); expect(saved.footer?.gap).toBe(18); expect(saved.payment?.initial_method).toBe('none');
  });
});