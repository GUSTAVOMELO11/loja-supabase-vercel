import { describe, expect, it } from 'vitest';
import { cartDrawerClean, cartDrawerSchema, cartLine, cartModel, cartVariantLines, clampCartQuantity, resolveCartLook, selectionComplete, cartShipping } from './cart-drawer';
import type { Product } from './product-types';

const product = {
  id: 'p1', slug: 'petit', name: 'Mini Máquina de Lavar Petit', title: 'Petit', price: 137.9, previous_price: 419, stock: 50,
  media: [{ type: 'image', url: 'https://img/1.jpg' }],
  variants: [{ name: 'voltagem', label: 'Voltagem', options: [{ value: '127', label: '127V' }, { value: '220', label: '220V' }] }],
  variant_combos: [],
} as unknown as Product;

describe('Carrinho Lateral Clean', () => {
  it('matches the selected or configured delivery fee and does not advertise unselected delivery as free', () => {
    const settings = { default_id: 'paid', options: [
      { id: 'gratis', name: 'Entrega econômica', price_cents: 0, min_days: 6, max_days: 9 },
      { id: 'paid', name: 'Expressa', price_cents: 990, min_days: 1, max_days: 2 },
    ] };
    expect(cartShipping(settings)).toEqual({ free: false, price: 9.9 });
    expect(cartShipping(settings, 'gratis')).toEqual({ free: true, price: 0 });
    expect(cartLine(product, { voltagem: '127' }, 2, settings).total).toBe(285.7);
    expect(cartLine(product, { voltagem: '127' }, 2, settings, 'gratis').total).toBe(275.8);
    expect(cartShipping({ ...settings, default_id: null })).toEqual({ free: false, price: 0, pending: true });
  });
  it('carrinho anterior removido: toda loja usa o Carrinho Lateral Clean', () => {
    expect(cartModel(undefined)).toBe('clean');
    expect(cartDrawerClean({})).toBe(true);
    expect(cartDrawerClean({ model: 'legacy' })).toBe(true);
  });

  it('cores iniciais seguem a identidade Praxis', () => {
    const l = resolveCartLook(undefined);
    expect(l.panel_bg).toBe('#f7f7fa');
    expect(l.card_bg).toBe('#ffffff');
    expect(l.title_color).toBe('#202027');
    expect(l.text_color).toBe('#6b7280');
    expect(l.button_bg).toBe('#440125');
  });

  it('mostra a voltagem realmente escolhida', () => {
    expect(cartVariantLines(product, { voltagem: '220' })).toEqual(['Voltagem: 220V']);
    expect(cartVariantLines(product, {})).toEqual([]);
  });

  it('total igual ao subtotal do checkout (preço × quantidade, frete grátis)', () => {
    const line = cartLine(product, { voltagem: '127' }, 2);
    expect(line.subtotal).toBe(275.8);
    expect(line.total).toBe(275.8);
  });

  it('não aceita quantidades inválidas', () => {
    expect(clampCartQuantity(0, 20)).toBe(1);
    expect(clampCartQuantity(25, 20)).toBe(20);
    expect(cartLine(product, { voltagem: '127' }, 99).quantity).toBe(20);
  });

  it('só adiciona direto com todas as variações escolhidas', () => {
    expect(selectionComplete(product, {})).toBe(false);
    expect(selectionComplete(product, { voltagem: '127' })).toBe(true);
  });

  it('rejeita cores inválidas na publicação', () => {
    expect(cartDrawerSchema.safeParse({ button_bg: 'vermelho' }).success).toBe(false);
    expect(cartDrawerSchema.safeParse({ model: 'clean', button_bg: '#440125' }).success).toBe(true);
  });
});
