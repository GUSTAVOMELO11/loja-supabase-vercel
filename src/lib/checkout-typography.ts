import { findFontOption } from './store-fonts';

/** Shared font rules; storefront typography must not import the complete checkout configuration. */
export const NC_TYPE_ROLES = ['title', 'content', 'secondary', 'auxiliary', 'value', 'total', 'product', 'button', 'field_label', 'field_input'] as const;
export type NcTypeRole = (typeof NC_TYPE_ROLES)[number];
export type NcTypeRule = { font: string; size: number; weight: number; line_height: number };
export const NC_FONT_DEFAULTS = {
  font_heading: 'current', font_body: 'current', font_button: 'current',
  text_weight: 400, button_weight: 700, button_size: 15,
};
type FontFields = typeof NC_FONT_DEFAULTS;
type OptionalFields<T> = { [K in keyof T]?: T[K] | undefined };
type FontOverrides = OptionalFields<FontFields> & { typography?: OptionalFields<Record<NcTypeRole, OptionalFields<NcTypeRule>>> | undefined };
type FontStyle = FontFields & { shared?: FontOverrides | undefined };

/** Same legacy/shared precedence as resolveNewCheckout, restricted to the fields used by fonts. */
export function resolveCheckoutFontStyle(raw?: OptionalFields<FontFields> & { shared?: FontOverrides | undefined }): FontStyle {
  const style = { ...NC_FONT_DEFAULTS };
  for (const key of Object.keys(style) as Array<keyof FontFields>) {
    if (raw?.[key] !== undefined) Object.assign(style, { [key]: raw[key] });
  }
  return { ...style, ...raw?.shared, shared: raw?.shared } as FontStyle;
}

export function ncFontWeight(id: string): number | undefined { return findFontOption(id).weight; }

/** Exact rendered summary metrics; inherited weight remains the store's saved weight. */
export function ncTypography(style: FontStyle): Record<NcTypeRole, NcTypeRule> {
  const weight = style.shared?.text_weight ?? ncFontWeight(style.font_body) ?? style.text_weight;
  const defaults: Record<NcTypeRole, NcTypeRule> = {
    title: { font: 'arial', size: 15, weight: 700, line_height: 1.3 },
    content: { font: 'arial', size: 14, weight, line_height: 1.45 },
    secondary: { font: 'arial', size: 12, weight, line_height: 1.4 },
    auxiliary: { font: 'arial', size: 10, weight, line_height: 1.4 },
    value: { font: 'arial', size: 12, weight, line_height: 1.4 },
    total: { font: 'arial', size: 17, weight: 800, line_height: 1.3 },
    product: { font: 'arial', size: 12, weight: 700, line_height: 1.4 },
    button: { font: 'arial', size: style.button_size, weight: style.button_weight, line_height: 1.5 },
    field_label: { font: 'inter', size: 11, weight: 700, line_height: 1.4 },
    field_input: { font: 'inter', size: 16, weight: 400, line_height: 1.4 },
  };
  for (const role of NC_TYPE_ROLES) Object.assign(defaults[role], style.shared?.typography?.[role]);
  return defaults;
}
