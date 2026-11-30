import { describe, expect, it } from 'vitest';
import { pixDiscountCents, resolvePaymentMethods } from './payment-methods';
import { globalPixPercent, parseDiscountPercent, storeDiscountsSchema, withPixDiscounts } from './store-discounts';

const pixOn = resolvePaymentMethods({ pix: { enabled: true } });
const home = (percent: number, enabled = true) => ({ discounts: { pix_global: { enabled, percent } } });
const off = (cents: number, h: unknown, sections: unknown, cfg = pixOn) => pixDiscountCents(cents, withPixDiscounts(cfg, h, sections));

describe('Desconto global no Pix', () => {
  it('produto sem desconto individual usa o global de 10%: R$ 297,90 → R$ 268,11', () => {
    expect(off(29790, home(10), {})).toBe(2979);
  });
  it('produto sem individual usa o global de 5%', () => {
    expect(off(10000, home(5), {})).toBe(500);
  });
  it('individual maior que o global prevalece (10% sobre global 5%), sem somar', () => {
    expect(off(10000, home(5), { pix_discount_percent: 10 })).toBe(1000);
  });
  it('individual menor que o global prevalece (3% sobre global 5%)', () => {
    expect(off(10000, home(5), { pix_discount_percent: 3 })).toBe(300);
  });
  it('individual 0% não herda o global', () => {
    expect(off(10000, home(5), { pix_discount_percent: 0 })).toBe(0);
  });
  it('global desativado mantém a regra de Pagamentos da loja', () => {
    const store = resolvePaymentMethods({ pix: { enabled: true, discount_enabled: true, discount_type: 'percent', discount_value: 2 } });
    expect(off(10000, home(5, false), {}, store)).toBe(200);
    expect(off(10000, undefined, {}, store)).toBe(200);
  });
  it('global ativo substitui (não soma) o desconto de Pagamentos', () => {
    const store = resolvePaymentMethods({ pix: { enabled: true, discount_enabled: true, discount_type: 'percent', discount_value: 2 } });
    expect(off(10000, home(5), {}, store)).toBe(500);
  });
  it('Pix desligado na loja não gera desconto', () => {
    expect(off(10000, home(5), {}, resolvePaymentMethods({ pix: { enabled: false } }))).toBe(0);
  });
  it('lojas diferentes usam cada uma sua própria configuração', () => {
    expect(off(10000, home(5), {})).toBe(500);
    expect(off(10000, home(3), {})).toBe(300);
  });
  it('aceita 0–100 com 2 casas e rejeita negativo, acima de 100 ou texto', () => {
    expect(parseDiscountPercent('7,5')).toBe(7.5);
    expect(parseDiscountPercent('3%')).toBe(3);
    expect(parseDiscountPercent(-1)).toBeNull();
    expect(parseDiscountPercent(101)).toBeNull();
    expect(parseDiscountPercent('abc')).toBeNull();
    expect(storeDiscountsSchema.safeParse({ pix_global: { enabled: true, percent: 120 } }).success).toBe(false);
    expect(storeDiscountsSchema.safeParse({ pix_global: { enabled: true, percent: -2 } }).success).toBe(false);
    expect(globalPixPercent(home(5, false))).toBeNull();
  });
});
