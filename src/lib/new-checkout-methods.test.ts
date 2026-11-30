import { describe, expect, it } from 'vitest';
import { ncAvailableSelection, ncInitialMethod, ncPaymentOrder, newCheckoutSchema, resolveNewCheckout, updateCheckoutStyle } from './new-checkout';

describe('checkout method preferences', () => {
  it('general style edits preserve the explicitly independent method-card style', () => {
    const raw = { payment: { custom_style: true, card_padding: 17, corner_shape: 'soft' as const } };
    const updated = updateCheckoutStyle(raw, { card_padding: 28, radius: 24 });
    expect(updated.payment?.card_padding).toBe(17);
    expect(updated.payment?.corner_shape).toBe('soft');
    expect(updated.style?.shared?.card_padding).toBe(28);
  });
  it('orders Pix first independently of the selected card', () => {
    expect(ncPaymentOrder('pix_first', true, true)).toEqual(['pix', 'card']);
    expect(ncInitialMethod('card', true, true)).toBe('card');
  });
  it('orders card first independently of the selected Pix', () => {
    expect(ncPaymentOrder('card_first', true, true)).toEqual(['card', 'pix']);
    expect(ncInitialMethod('pix', true, true)).toBe('pix');
  });
  it('none leaves both methods unselected even with a single active method', () => {
    expect(ncInitialMethod('none', true, true)).toBeNull();
    expect(ncInitialMethod('none', true, false)).toBeNull();
  });
  it('never displays disabled methods', () => {
    expect(ncPaymentOrder('card_first', true, false)).toEqual(['pix']);
    expect(ncPaymentOrder('pix_first', false, true)).toEqual(['card']);
    expect(ncPaymentOrder('pix_first', false, false)).toEqual([]);
  });
  it('falls back to the sole available method when the configured default is disabled', () => {
    expect(ncInitialMethod('pix', false, true)).toBe('card');
    expect(ncInitialMethod('card', true, false)).toBe('pix');
    expect(ncInitialMethod('pix', false, false)).toBeNull();
  });
  it('reconciles an existing selection without resetting an available customer choice', () => {
    expect(ncAvailableSelection('card', true, true)).toBe('card');
    expect(ncAvailableSelection('card', true, false)).toBe('pix');
    expect(ncAvailableSelection('pix', false, false)).toBeNull();
  });
  it('preserves the legacy order and initialization until edited', () => {
    const p = resolveNewCheckout({}).payment;
    expect(p.order).toBe('card_first');
    expect(p.initial_method).toBe('legacy');
    expect(ncInitialMethod(p.initial_method, true, true)).toBeNull();
    expect(ncInitialMethod(p.initial_method, true, false)).toBeNull();
    expect(ncInitialMethod(p.initial_method, false, true)).toBe('card');
  });
  it('keeps preferences in the validated per-store checkout JSON', () => {
    const config = newCheckoutSchema.parse({ payment: { order: 'card_first', initial_method: 'pix', custom_style: true } });
    expect(resolveNewCheckout(config).payment.initial_method).toBe('pix');
    expect(resolveNewCheckout(config).payment.order).toBe('card_first');
    expect(() => newCheckoutSchema.parse({ payment: { initial_method: 'disabled' } })).toThrow();
  });
});