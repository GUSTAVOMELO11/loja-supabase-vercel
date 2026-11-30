import { describe, expect, it } from 'vitest';
import { newCheckoutSchema, resolveNewCheckout } from './new-checkout';
describe('initial Pix summary preference', () => {
  it('untouched stores keep highlighting off', () => {
    expect(resolveNewCheckout(undefined).summary.highlight_pix_initially).toBe(false);
  });
  it.each([true, false])('preserves %s through the visual publication schema', value => {
    const saved = newCheckoutSchema.parse({ summary: { highlight_pix_initially: value }, payment: { initial_method: 'none' } });
    expect(resolveNewCheckout(JSON.parse(JSON.stringify(saved))).summary.highlight_pix_initially).toBe(value);
    expect(resolveNewCheckout(saved).payment.initial_method).toBe('none');
  });
});
