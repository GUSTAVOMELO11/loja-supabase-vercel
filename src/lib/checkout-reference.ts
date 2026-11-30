import { resolveNewCheckout, type NewCheckoutConfig, type NcSharedStyle } from './new-checkout';

// The approved redesign belongs to this store, not every tenant using checkout-v1.
const REFERENCE_STORE = 'eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8';
export const CHECKOUT_REFERENCE_STYLE: NcSharedStyle = {
  font_heading: 'inter', font_body: 'inter', font_button: 'inter',
  title_size: 18, text_size: 14, title_weight: 600, text_weight: 400,
  button_size: 16, button_weight: 700, button_height: 48,
  radius: 8, field_radius: 6, button_radius: 6,
  card_padding: 16, card_border_width: 1, card_border_style: 'solid',
  section_gap: 16, field_gap: 18, shadow: false,
  max_width: 480, max_width_tablet: 480, max_width_desktop: 1266,
  typography: {
    title: { font: 'inter', size: 18, weight: 600, line_height: 1 },
    content: { font: 'inter', size: 14, weight: 400, line_height: 1.45 },
    secondary: { font: 'inter', size: 12, weight: 400, line_height: 1.4 },
    auxiliary: { font: 'inter', size: 10, weight: 700, line_height: 1.4 },
    value: { font: 'inter', size: 12, weight: 400, line_height: 1.4 },
    total: { font: 'inter', size: 17, weight: 700, line_height: 1.3 },
    product: { font: 'inter', size: 12, weight: 600, line_height: 1.4 },
    button: { font: 'inter', size: 16, weight: 700, line_height: 1.5 },
    field_label: { font: 'inter', size: 10, weight: 700, line_height: 1.4 },
    field_input: { font: 'inter', size: 15, weight: 400, line_height: 1.2 },
  },
};

/** Upgrade old visual settings once. Editor writes retain this version so later
 * manual changes work normally. No row write, publication or payment mutation. */
export function prepareReferenceCheckout(raw: NewCheckoutConfig | undefined, storeId: string): NewCheckoutConfig {
  if (storeId !== REFERENCE_STORE || raw?.reference_version === 1) return raw ?? {};
  const current = resolveNewCheckout(raw);
  // Method cards may currently inherit general colors; retain those effective
  // colors when giving their geometry its independent reference shape.
  const general = current.style.shared ?? {};
  const inherited = !current.payment.custom_style;
  const border = inherited && general.border !== undefined ? general.border : current.payment.card_border_color;
  const background = inherited && general.card_bg !== undefined ? general.card_bg : current.payment.card_bg;
  return {
    ...raw,
    reference_version: 1,
    style: { ...raw?.style, shared: { ...raw?.style?.shared, ...CHECKOUT_REFERENCE_STYLE } },
    payment: {
      ...raw?.payment,
      custom_style: true, card_border_color: border, card_border_width: 1, card_border_style: 'solid',
      corner_shape: 'custom', corner_radius: 6, card_bg: background, card_shadow: false,
      card_padding: 16, card_gap: 10, radio_size: 16, radio_border_width: 1,
      radio_gap: 8,
    },
  };
}
