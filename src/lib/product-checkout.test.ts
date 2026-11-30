import { beforeEach, describe, expect, it, vi } from 'vitest';
import { directProductCheckoutEnabled, initiateProductCheckout, persistProductSelection } from './product-checkout';
import { emptyDraft, readDraft, writeDraft } from './checkout-store';
import { variantPricing, type Product, type StoreSettings } from './product-types';
import { trackInitiateCheckout } from './meta-pixel';

vi.mock('./meta-pixel', () => ({ trackInitiateCheckout: vi.fn() }));
const product = {
  slug: 'camera', price: 117.98, previous_price: 146.89, stock: 10,
  variants: [
    { name: 'cor', label: 'Cor', options: [{ value: 'branco', label: 'Branco' }, { value: 'preto', label: 'Preto' }] },
    { name: 'voltagem', label: 'Voltagem', options: [{ value: '110', label: '110V' }, { value: '220', label: '220V' }] },
  ],
  variant_combos: [{ key: 'preto|220', price: 139, previous_price: 159, stock: 5, sku: 'P220' }],
} as Product;

beforeEach(() => { localStorage.clear(); vi.clearAllMocks(); });
describe('Confirmação compartilhada de compra', () => {
  it('initializes fresh carts from the store preference and preserves valid choices when the preference changes', () => {
    const shipping = { default_id: 'paid' as string | null, options: [
      { id: 'gratis', name: 'Entrega econômica', price_cents: 0, min_days: 6, max_days: 9 },
      { id: 'paid', name: 'Expressa', price_cents: 990, min_days: 1, max_days: 2 },
    ] };
    const store = { id: 'store-a', home: { shipping } } as StoreSettings;
    const plain = { ...product, variants: [], variant_combos: [] };
    expect(persistProductSelection(plain, 1, {}, store)).toBe(true);
    expect(readDraft()?.shipping_id).toBe('paid');
    shipping.default_id = 'gratis';
    persistProductSelection(plain, 1, {}, store);
    expect(readDraft()?.shipping_id).toBe('paid');
    localStorage.clear();
    shipping.default_id = null;
    persistProductSelection(plain, 1, {}, store);
    expect(readDraft()?.shipping_id).toBe('');
  });
  it('limita a mudança de interface à Praxis, sem ativar em outras lojas', () => {
    expect(directProductCheckoutEnabled({ id: 'eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8' })).toBe(true);
    expect(directProductCheckoutEnabled({ id: 'outra-loja' })).toBe(false);
  });
  it('preserva cor, voltagem, quantidade e resolução real de preço e SKU', () => {
    const navigate = vi.fn();
    expect(initiateProductCheckout(product, undefined, 3, { cor: 'preto', voltagem: '220' }, navigate)).toBe(true);
    const draft = readDraft();
    expect(draft).toMatchObject({ slug: 'camera', quantity: 3, variant: { cor: 'preto', voltagem: '220' } });
    expect(variantPricing(product, draft?.variant ?? {})).toMatchObject({ price: 139, sku: 'P220' });
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(trackInitiateCheckout).toHaveBeenCalledTimes(1);
  });
  it('não inicia compra nem grava rascunho quando falta voltagem', () => {
    const navigate = vi.fn();
    expect(initiateProductCheckout(product, undefined, 2, { cor: 'preto' }, navigate)).toBe(false);
    expect(readDraft()).toBeNull();
    expect(navigate).not.toHaveBeenCalled();
    expect(trackInitiateCheckout).not.toHaveBeenCalled();
  });
  it('rejeita combinações ausentes sem redirecionar ou substituir o carrinho', () => {
    writeDraft({ ...emptyDraft, slug: 'outro-produto', quantity: 4 });
    const navigate = vi.fn();
    expect(initiateProductCheckout(product, undefined, 2, { cor: 'branco', voltagem: '220' }, navigate)).toBe(false);
    expect(readDraft()).toMatchObject({ slug: 'outro-produto', quantity: 4 });
    expect(navigate).not.toHaveBeenCalled();
  });
  it('compra produto sem variantes com a quantidade explícita, não a de um rascunho antigo', () => {
    writeDraft({ ...emptyDraft, slug: 'camera', quantity: 1, shipping_id: 'expresso' });
    const plain = { ...product, variants: [], variant_combos: [] };
    expect(persistProductSelection(plain, 4, {})).toBe(true);
    expect(readDraft()).toMatchObject({ quantity: 4, variant: {}, shipping_id: 'expresso' });
  });
  it('respeita estoque da combinação na mesma confirmação usada pela janela existente', () => {
    expect(persistProductSelection(product, 9, { cor: 'preto', voltagem: '220' })).toBe(true);
    expect(readDraft()?.quantity).toBe(5);
  });
});
