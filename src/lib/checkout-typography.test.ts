import { describe, expect, it } from 'vitest';
import { NC_FONT_DEFAULTS, ncTypography, resolveCheckoutFontStyle } from './checkout-typography';
import { resolveNewCheckout, type NewCheckoutConfig } from './new-checkout';

const cases: Array<NewCheckoutConfig | undefined> = [
  undefined,
  {},
  { style: { font_body: 'poppins-semibold', text_weight: 500, button_weight: 600, button_size: 18 } },
  { style: { font_heading: 'montserrat', shared: { font_body: 'inter', text_weight: 450, button_size: 17 } } },
  { style: { text_weight: 700, shared: { typography: { content: { font: 'poppins', weight: 400 }, total: { weight: 500 }, button: { font: 'inter', size: 16 } } } } },
  { style: { font_body: undefined, shared: { font_body: 'montserrat-semibold', text_weight: 400, typography: { field_label: { size: 12 }, field_input: { weight: 500 } } } } },
];

describe('checkout font rules shared with the storefront', () => {
  it.each(cases.map((config, index) => ({ config, index })))('matches complete checkout font resolution for saved case $index', ({ config }) => {
    const before = structuredClone(config);
    const lightweight = resolveCheckoutFontStyle(config?.style);
    const complete = resolveNewCheckout(config).style;
    for (const key of Object.keys(NC_FONT_DEFAULTS) as Array<keyof typeof NC_FONT_DEFAULTS>) expect(lightweight[key]).toEqual(complete[key]);
    expect(ncTypography(lightweight)).toEqual(ncTypography(complete));
    expect(config).toEqual(before);
  });

  it('keeps mutable resolved roles separate from defaults and other stores', () => {
    const roles = ncTypography(resolveCheckoutFontStyle());
    roles.content.font = 'poppins'; roles.button.weight = 900;
    expect(ncTypography(resolveCheckoutFontStyle()).content.font).toBe('arial');
    expect(ncTypography(resolveCheckoutFontStyle()).button.weight).toBe(700);
    expect(NC_FONT_DEFAULTS.font_body).toBe('current');
  });
});
