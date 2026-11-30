import { describe, expect, it } from 'vitest';
import { newCheckoutSchema, resolveNewCheckout } from './new-checkout';

describe('independent payment badge preferences', () => {
  it('starts with Pix visible and card hidden, including old combined configurations', () => {
    for (const raw of [undefined, { payment: { show_badges: true } }, { payment: { show_badges: false } }]) {
      const { payment } = resolveNewCheckout(raw);
      expect(payment.show_pix_badge).toBe(true);
      expect(payment.show_card_badge).toBe(false);
    }
  });

  it.each([[true, true], [true, false], [false, true], [false, false]])(
    'preserves Pix=%s and card=%s through draft JSON and publication validation', (pix, card) => {
      const config = { payment: { show_pix_badge: pix, show_card_badge: card } };
      const saved = newCheckoutSchema.parse(JSON.parse(JSON.stringify(config)));
      const { payment } = resolveNewCheckout(saved);
      expect(payment.show_pix_badge).toBe(pix);
      expect(payment.show_card_badge).toBe(card);
    },
  );

  it('resolves stores independently', () => {
    const first = resolveNewCheckout({ payment: { show_pix_badge: false, show_card_badge: true } });
    const second = resolveNewCheckout({ payment: { show_pix_badge: true, show_card_badge: false } });
    first.payment.show_pix_badge = true;
    expect(second.payment.show_card_badge).toBe(false);
    expect(resolveNewCheckout({ payment: { show_pix_badge: false } }).payment.show_pix_badge).toBe(false);
  });
});