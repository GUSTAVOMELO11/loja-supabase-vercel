import type { StoreSettings } from './product-types';

export const SOLAR_PALETTE_VERSION = 'vivellar-solar-dusk-v1' as const;
export const SOLAR_PALETTE = {
  primary: '#b35309', hover: '#944507', page: '#fdfbf7', card: '#ffffff',
  soft: '#f3e9da', heading: '#4a3b2b', text: '#57534e', muted: '#78716c', border: '#e4d9bc',
} as const;
type VisualStore = Pick<StoreSettings, 'id' | 'home' | 'header' | 'checkout'>;
const STORE_ID = 'eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8';
const p = SOLAR_PALETTE;

const colors: Record<string, string> = {
  '#e32636': p.primary, '#e91c36': p.primary, '#ff365e': p.primary, '#ef4444': p.primary, '#bd1424': p.hover,
  '#440125': p.primary, '#652541': p.primary, '#8815b2': p.primary, '#3b82f6': p.primary,
  '#0b0b0d': p.heading, '#202024': p.heading, '#242027': p.heading, '#231b26': p.heading,
  '#0b0e0d': p.heading, '#111827': p.heading, '#111111': p.heading, '#171717': p.heading,
  '#474747': p.heading, '#000000': p.heading,
  '#62626b': p.text, '#626262': p.text, '#5d5661': p.text, '#555562': p.text,
  '#58616c': p.text, '#58625c': p.text, '#374151': p.text,
  '#667085': p.muted, '#6b7280': p.muted,
  '#f5f5f7': p.page, '#f8fafc': p.page, '#f9fafb': p.soft,
  '#fff3f6': p.soft, '#fff5f6': p.soft, '#ffe7ee': p.soft, '#fff0f2': p.soft,
  '#fff7f8': p.soft, '#ffe7ea': p.soft, '#fce8eb': p.soft, '#fbf7fd': p.soft,
  '#f1dce3': p.border, '#f2dfe3': p.border, '#efdce1': p.border, '#f3dde0': p.border,
  '#e5e7eb': p.border, '#e8e8ed': p.border, '#d1d5db': p.border, '#cbd5e1': p.border,
  '#c8c9ce': p.border, '#d8dad5': p.border, '#e4dcef': p.border, '#efe8f7': p.border,
  '#d9c8f0': p.border,
};

/** Only whole color values in appearance fields; never HTML, URLs, copy or
 * operational values. Rating, error and success colors retain their meaning. */
function recolor(value: unknown, path = '', key = ''): unknown {
  if (Array.isArray(value)) return value.map((v, i) => recolor(v, `${path}.${i}`, key));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, recolor(v, `${path}.${k}`, k)]));
  if (typeof value !== 'string' || !/^#[\da-f]{6}$/i.test(value)) return value;
  if (/(?:^|[._])(?:rating|star|stars|error|danger|destructive|invalid|warning)(?:[._]|$)/.test(path)) return value;
  const colorField = /(?:^|_)(?:bg|background|foreground|color|border|accent|hover|fill|stroke|text)$/.test(key)
    || /^(?:primary|muted|success|active|color[123]|gradient_colors|gradient_from|gradient_to|dot_active|dot_inactive)$/.test(key)
    || (key === 'text' && /\.(?:drawer|card_button|shared|style)\.text$/.test(path))
    || (key === 'icon' && /\.card_button\.icon$/.test(path));
  if (!colorField) return value;
  const color = value.toLowerCase();
  if (key === 'muted' && color === '#000000') return p.muted;
  if (path.startsWith('.header.') && /(?:bg|background)$/.test(key) && color === '#0b0b0d') return p.primary;
  if (color === '#ffac27' || color === '#ff9f1c') return /bg$/.test(key) ? p.soft : p.primary;
  return colors[color] ?? value;
}

/** Explicit store-scoped appearance upgrade. Keeps IDs, copy, media, geometry,
 * visibility, pricing, payment methods and merchant header edits intact. */
export function applySolarStorePalette<T extends VisualStore>(store: T): T {
  if (store.id !== STORE_ID || store.home?.palette_version === SOLAR_PALETTE_VERSION) return store;
  const out = structuredClone(store);
  if (out.header) out.header = recolor(out.header, '.header') as NonNullable<T['header']>;
  out.home = recolor(out.home ?? {}, '.home') as NonNullable<T['home']>;
  out.checkout = { ...out.checkout, primary_color: p.primary };
  const h = out.home!;
  h.palette_version = SOLAR_PALETTE_VERSION;
  const nc = h.new_checkout ?? {};
  h.new_checkout = {
    ...nc,
    pix: { ...nc.pix, timer_color: nc.pix?.timer_color ?? p.primary },
    style: { ...nc.style, shared: {
      ...nc.style?.shared, primary: p.primary, accent: p.primary, button_bg: p.primary,
      button_text: p.card, page_bg: p.page, card_bg: p.card, border: p.border,
      field_bg: p.card, field_border: p.border, text: p.text, heading_color: p.heading,
      muted: p.muted, label_color: p.primary,
    } },
  };
  if (h.footer) {
    h.footer.appearance = { ...h.footer.appearance, bg_color: p.heading, gradient_colors: [p.heading, '#392a20'], text_color: p.soft, icon_color: p.border, divider_color: '#7a6650' };
    if (h.footer.contact) h.footer.contact = { ...h.footer.contact, icon_color: p.border };
    if (h.footer.legal) h.footer.legal = { ...h.footer.legal, icon_color: p.border, box_color: '#392a20' };
    if (h.footer.slogan) h.footer.slogan = { ...h.footer.slogan, color: p.border };
  }
  return out;
}
