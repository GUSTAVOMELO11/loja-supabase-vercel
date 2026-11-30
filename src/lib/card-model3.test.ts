import { describe, expect, it } from 'vitest';
import { createHomeSection, homeSectionSchema } from './home-sections';

describe('Modelo 3 — Carrinho Premium', () => {
  it('novas vitrines continuam sem modelo escolhido (Modelo 1 por padrão)', () => {
    expect(createHomeSection('featured-collection').card_model).toBeUndefined();
  });
  it('salva o Modelo 3 e o botão personalizado apenas na seção escolhida', () => {
    const first = { ...createHomeSection('featured-collection', 'a'), card_model: 'model3' as const,
      card_button: { label: 'Comprar agora', bg: '#7b2a95', text: '#ffffff', icon: '#ffffff', font_size: 15, height: 48, radius: 14 } };
    const second = createHomeSection('featured-collection', 'b');
    const restored = homeSectionSchema.parse(JSON.parse(JSON.stringify(first)));
    expect(restored.card_model).toBe('model3');
    expect(restored.card_button).toEqual({ label: 'Comprar agora', bg: '#7b2a95', text: '#ffffff', icon: '#ffffff', font_size: 15, height: 48, radius: 14 });
    expect(second.card_button).toBeUndefined();
  });
  it('recusa altura de botão menor que 32 px', () => {
    const section = { ...createHomeSection('featured-collection'), card_model: 'model3' as const, card_button: { height: 20 } };
    expect(homeSectionSchema.safeParse(section).success).toBe(false);
  });
  it('aceita cor e espessura de borda do botão (0 a 5 px)', () => {
    const section = { ...createHomeSection('featured-collection'), card_model: 'model3' as const,
      card_button: { bg: '#ffffff', text: '#440125', icon: '#440125', border_color: '#440125', border_width: 2 } };
    const restored = homeSectionSchema.parse(JSON.parse(JSON.stringify(section)));
    expect(restored.card_button?.border_color).toBe('#440125');
    expect(restored.card_button?.border_width).toBe(2);
    expect(homeSectionSchema.safeParse({ ...section, card_button: { border_width: 6 } }).success).toBe(false);
  });
});
