import { describe, expect, it } from 'vitest';
import { createHomeSection, homeSectionSchema } from './home-sections';
import { cardPricing, prepareCollectionCardFinish, resolveCompleteCard } from './product-card';

const pixStore = (pct: number) => ({ checkout: { payment_methods: { pix: { enabled: true, discount_enabled: true, discount_type: 'percent', discount_value: pct } } }, home: {} });

describe('Modelo 4 — Card Completo', () => {
  it.each([undefined, 'model1', 'model2', 'model3', 'model4'])('normalizes saved card %s to the only supported model without losing its style', card_model => {
    const section = { ...createHomeSection('featured-collection'), card_model,
      card_style: { button_show: false, radius: 0, price_color: '#9b2c2c' },
      card_button: { label: 'Retirado' }, card_ribbon: 'Retirado', show_shipping: true };
    const parsed = homeSectionSchema.parse(JSON.parse(JSON.stringify(section)));
    expect(parsed.card_model ?? 'model4').toBe('model4');
    expect(parsed.card_style).toEqual(section.card_style);
    for (const key of ['card_button', 'card_ribbon', 'show_shipping']) expect(parsed).not.toHaveProperty(key);
  });
  it('creates new collection sections with the complete card as their default', () => {
    expect(createHomeSection('featured-collection').card_model).toBe('model4');
  });
  it('upgrades only Vivellar complete cards once, keeping later manual colors, hidden badges and simple finishes', () => {
    const section = { ...createHomeSection('featured-collection', 'own'), card_model: 'model4' as const, card_style: { badge_bg: '#4a3b2b', button_radius: 3, badge_show: false } };
    const store = { id: 'eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8', home: { sections: [section] } };
    const upgraded = prepareCollectionCardFinish(store);
    expect(upgraded.home.sections[0]?.card_style).toMatchObject({ badge_bg: '#b35309', button_radius: 8, badge_show: false, finish: 'luminous', badge_format: 'arrow', finish_version: 1 });
    expect(store.home.sections[0]?.card_style.badge_bg).toBe('#4a3b2b');
    const edited = { ...upgraded, home: { sections: upgraded.home.sections.map(s => ({ ...s, card_style: { ...s.card_style, finish: 'standard' as const, badge_bg: '#80522f', button_radius: 0 } })) } };
    expect(prepareCollectionCardFinish(edited)).toBe(edited);
    expect(prepareCollectionCardFinish({ ...store, id: 'other' }).home).toBe(store.home);
    const custom = { ...store, home: { sections: [{ ...section, card_style: { badge_bg: '#80522f', button_radius: 0 } }] } };
    expect(prepareCollectionCardFinish(custom).home.sections[0]?.card_style).toMatchObject({ badge_bg: '#80522f', button_radius: 0 });
  });
  it('padrão: botão "Adicionar" com contorno, avaliações, Pix e selo ligados', () => {
    expect(resolveCompleteCard(undefined)).toMatchObject({ button_label: 'Adicionar', button_style: 'outline', rating_show: true, pix_show: true, badge_show: true });
  });
  it('desconto calculado pelos preços reais: R$ 137,90 de R$ 419,00 = 67%', () => {
    expect(cardPricing({ price: 137.9, previous_price: 419 }, pixStore(3))).toMatchObject({ off: 67, compare: 419 });
  });
  it('sem preço comparado maior, sem selo nem preço riscado', () => {
    expect(cardPricing({ price: 100, previous_price: 100 }, undefined)).toMatchObject({ off: null, compare: null });
  });
  it('Pix com 3% da loja: R$ 137,90 vira R$ 133,76', () => {
    expect(cardPricing({ price: 137.9, previous_price: 419 }, pixStore(3)).pixCents).toBe(13376);
  });
  it('desconto Pix do produto vence o da loja e nunca soma', () => {
    expect(cardPricing({ price: 100, previous_price: 0, sections: { pix_discount_percent: 10 } }, pixStore(3)).pixCents).toBe(9000);
  });
  it('sem desconto Pix configurado, não mostra valor no Pix', () => {
    expect(cardPricing({ price: 100, previous_price: 0 }, { checkout: { payment_methods: { pix: { enabled: true } } } }).pixCents).toBeNull();
  });
  it('seções antigas continuam válidas e o Modelo 4 aceita só valores dentro dos limites', () => {
    const base = createHomeSection('featured-collection');
    expect(homeSectionSchema.safeParse(base).success).toBe(true);
    expect(homeSectionSchema.safeParse({ ...base, card_model: 'model4', card_style: { radius: 14, button_style: 'outline' } }).success).toBe(true);
    expect(homeSectionSchema.safeParse({ ...base, card_model: 'model4', card_style: { radius: 99 } }).success).toBe(false);
  });
});
