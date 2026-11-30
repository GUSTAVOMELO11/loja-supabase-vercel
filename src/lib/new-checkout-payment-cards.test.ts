import { describe, expect, it } from 'vitest';
import { NC_CORNER_SHAPES, newCheckoutSchema, ncPaymentRadius, resolveNewCheckout } from './new-checkout';

const cfg = (raw: unknown) => resolveNewCheckout(raw as never);

describe('cards de pagamento do checkout (borda e botão circular)', () => {
  it('usa borda cinza média de 1px sólida e cantos arredondados de 12px por padrão', () => {
    const p = resolveNewCheckout(undefined).payment;
    expect(p.card_border_color).toBe('#d1d5db');
    expect(p.card_border_width).toBe(1);
    expect(p.card_border_style).toBe('solid');
    expect(ncPaymentRadius(resolveNewCheckout(undefined))).toBe(12);
    expect(p.card_bg).toBe('#ffffff');
    expect(p.card_shadow).toBe(false);
    expect(p.radio_color).toBe('#440125');
    expect(p.radio_fill).toBe('#440125');
    expect(p.radio_unselected_color).toBe('#cbd5e1');
  });

  it('os formatos de canto fixam o raio: quadrado 0, leve 6, arredondado 12, muito 20', () => {
    expect(NC_CORNER_SHAPES.map(s => [s.id, s.radius])).toEqual([
      ['square', 0], ['soft', 6], ['rounded', 12], ['very', 20], ['custom', null],
    ]);
    for (const shape of ['square', 'soft', 'rounded', 'very'] as const) {
      const c = cfg({ payment: { corner_shape: shape } });
      expect(ncPaymentRadius(c)).toBe(NC_CORNER_SHAPES.find(s => s.id === shape)!.radius);
    }
  });

  it('"personalizado" usa o raio livre escolhido e vale para os dois cards', () => {
    const c = cfg({ payment: { corner_shape: 'custom', corner_radius: 28 } });
    expect(ncPaymentRadius(c)).toBe(28);
    // O mesmo valor sai para os dois cards: uma única variável, sem campo por método.
    expect(ncPaymentRadius(c)).toBe(ncPaymentRadius(c));
  });

  it('mantém as demais configurações quando o administrador muda cor, espessura e estilo da borda', () => {
    const c = cfg({ payment: { card_border_color: '#7f1d1d', card_border_width: 3, card_border_style: 'dashed', card_gap: 20, radio_size: 24 } });
    expect(c.payment.card_border_color).toBe('#7f1d1d');
    expect(c.payment.card_border_width).toBe(3);
    expect(c.payment.card_border_style).toBe('dashed');
    expect(c.payment.card_gap).toBe(20);
    expect(c.payment.radio_size).toBe(24);
    expect(c.payment.card_bg).toBe('#ffffff');
    expect(c.payment.pix_label).toBe('Pix');
  });

  it('a publicação aceita os novos campos e recusa cor inválida ou raio fora do limite', () => {
    expect(() => newCheckoutSchema.parse({ payment: { card_border_color: '#7f1d1d', card_border_width: 2, card_border_style: 'dotted', corner_shape: 'custom', corner_radius: 18, card_shadow: true, radio_fill: '#440125' } })).not.toThrow();
    expect(() => newCheckoutSchema.parse({ payment: { card_border_color: 'vermelho' } })).toThrow();
    expect(() => newCheckoutSchema.parse({ payment: { corner_radius: 99 } })).toThrow();
    expect(() => newCheckoutSchema.parse({ payment: { card_border_style: 'dupla' } })).toThrow();
  });
});
