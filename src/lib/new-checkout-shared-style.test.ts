import { describe, expect, it } from 'vitest';
import { newCheckoutSchema, resolveNewCheckout, updateCheckoutStyle, type NewCheckoutConfig } from './new-checkout';

describe('shared checkout appearance compatibility', () => {
  it('can enable and undo the decorative step finish without replacing colors, content or payment preferences', () => {
    const original: NewCheckoutConfig = {
      style: { shared: { accent: '#e32636', border: '#d1d5db', text: '#202024' } },
      payment: { order: 'pix_first', initial_method: 'pix', card_notice_text: 'Texto original' },
      finish: { security_text: 'Seus dados são protegidos', show_savings: true },
    };
    const enabled = newCheckoutSchema.parse(updateCheckoutStyle(original, { step_finish: 'luminous' }));
    expect(resolveNewCheckout(enabled).style.step_finish).toBe('luminous');
    const disabled = newCheckoutSchema.parse(updateCheckoutStyle(enabled, { step_finish: 'standard' }));
    expect(resolveNewCheckout(disabled).style.step_finish).toBe('standard');
    const { step_finish: _, ...colors } = disabled.style!.shared!;
    expect(colors).toEqual(original.style!.shared);
    expect(disabled.payment).toEqual(original.payment);
    expect(disabled.finish).toEqual(original.finish);
    expect(resolveNewCheckout(original).style.step_finish).toBe('standard');
  });

  const legacy: NewCheckoutConfig = {
    style: { accent: '#440125', radius: 6, card_padding: 11, max_width: 479 },
    customer: { title: 'Seus dados' },
    payment: { title: 'Pagamento', corner_shape: 'rounded', card_padding: 16, card_bg: '#ffffff' },
  };
  it('preserves saved legacy values without creating shared overrides on read', () => {
    const resolved = resolveNewCheckout(legacy);
    expect(resolved.style.radius).toBe(6);
    expect(resolved.style.card_padding).toBe(11);
    expect(resolved.style.max_width_tablet).toBe(479);
    expect(resolved.payment.card_padding).toBe(16);
    expect(resolved.style.shared).toBeUndefined();
  });
  it('stores a shared edit only once and retires competing legacy overrides', () => {
    const updated = updateCheckoutStyle(legacy, { radius: 8, card_padding: 20 });
    expect(updated.style?.shared).toEqual({ radius: 8, card_padding: 20 });
    expect(updated.style?.radius).toBeUndefined();
    expect(updated.payment?.corner_shape).toBeUndefined();
    expect(updated.payment?.card_padding).toBeUndefined();
    expect(resolveNewCheckout(updated).style.card_padding).toBe(20);
    expect(updated.customer).toEqual(legacy.customer);
    expect(updated.payment?.title).toBe('Pagamento');
    expect(legacy.payment?.card_padding).toBe(16);
  });
  it('keeps independent device widths through publication validation', () => {
    const updated = updateCheckoutStyle(legacy, { max_width: 360, max_width_tablet: 700, max_width_desktop: 1100 });
    const resolved = resolveNewCheckout(newCheckoutSchema.parse(updated));
    expect([resolved.style.max_width, resolved.style.max_width_tablet, resolved.style.max_width_desktop]).toEqual([360, 700, 1100]);
  });
});
