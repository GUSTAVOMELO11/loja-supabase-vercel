import { describe, expect, it } from 'vitest';
import { productPurchaseSchema } from './product-purchase';
import { resolveStickyPurchase } from './sticky-purchase';

describe('Barra fixa reutiliza compra e rascunho', () => {
  it('preserva exibição existente por dispositivo quando não configurada', () => {
    expect(resolveStickyPurchase(undefined)).toMatchObject({enabled: true, mobile: true, desktop: true, action: 'buy'});
  });
  it('guarda desativação e ação de carrinho sem perder o outro modelo', () => {
    const value = {model: 'vision', buy_bg: '#123456', vision: {buy_bg: '#654321'}, sticky_bar: {enabled: false, mobile: false, desktop: true, action: 'cart'}};
    const parsed = productPurchaseSchema.parse(JSON.parse(JSON.stringify(value)));
    expect(parsed).toEqual(value);
    expect(resolveStickyPurchase(parsed.sticky_bar, parsed)).toMatchObject({enabled: false, mobile: false, desktop: true, action: 'cart', button_bg: '#654321'});
  });
  it('cor própria substitui herança sem alterar botões existentes', () => {
    const purchase = {buy_bg: '#123456'};
    expect(resolveStickyPurchase({button_bg: '#abcdef'}, purchase).button_bg).toBe('#abcdef');
    expect(purchase.buy_bg).toBe('#123456');
  });
});