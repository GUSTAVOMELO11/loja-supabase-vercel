import type { CSSProperties } from 'react';
import type { StoreSettings } from './product-types';

export const FLORITA_STORE_ID = '55c8c869-b2dd-4320-b9c7-89640f5ff8e1';
export const WINE_PALETTE_VERSION = 'florita-wine-cream-v1' as const;
export const WINE_PALETTE = {
  header: '#9b2c2c', headerEnd: '#7f1d1d', primary: '#9b2c2c', hover: '#7f1d1d',
  gold: '#fef3c7', cream: '#fdf2d6', page: '#fdfdfd', card: '#fdfdfd', white: '#ffffff',
  soft: '#f0ebe8', heading: '#1a1a1a', text: '#1a1a1a', muted: '#57534e',
  border: '#f5e8d2', footer: '#9b2c2c', secondaryText: '#805500',
} as const;
type VisualStore = Pick<StoreSettings, 'id' | 'home' | 'header' | 'checkout'>;
const p = WINE_PALETTE;
const brandColors = new Set([
  '#440125', '#652541', '#8815b2', '#6e0d46', '#c2185b', '#700ca6', '#570f8d',
  '#a0216e', '#ff4fa3', '#e32636', '#e91c36', '#ff365e', '#fe2c55', '#bd1424',
  '#b35309', '#944507', '#642900', '#ffac27', '#ff9f1c', '#ff6b00', '#d45b00',
  '#713e52', '#9a6070', '#854d63', '#66374a',
]);
const textColors = new Set(['#202024', '#0b0b0d', '#0b0e0d', '#111827', '#4a3b2b', '#3c1d34', '#382731']);
const mutedColors = new Set(['#62626b', '#626262', '#5d5661', '#555562', '#58625c', '#57534e', '#78716c', '#6b7280', '#50444a', '#776770']);
const softColors = new Set(['#fff3f6', '#fff5f6', '#ffe7ee', '#fff0f2', '#fff7f8', '#ffe7ea', '#fce8eb', '#f3e9da', '#f8f0f3', '#fffbfc']);
const borderColors = new Set(['#f1dce3', '#e5e7eb', '#e8e8ed', '#e4d9bc', '#e4dcef', '#efdce1', '#e7d8de']);

/** Only complete appearance values are transformed. Copy, HTML, URLs, IDs,
 * visibility, pricing and operational rules are deliberately left intact. */
function recolor(value: unknown, path = '', key = ''): unknown {
  if (/(?:^|\.)(?:shipping|discounts|payment_methods|rating|ratings|star|stars|error|danger|destructive|warning|success|pix)(?:[._]|$)/.test(path)) return value;
  if (Array.isArray(value)) return value.map(v => recolor(v, path, key));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, recolor(v, `${path}.${k}`, k)]));
  if (typeof value !== 'string' || !/^#[\da-f]{6}$/i.test(value)) return value;
  if (!/(?:^|_)(?:bg|background|foreground|color|border|accent|hover|fill|stroke|text)$/.test(key)
    && !/^(?:primary|active|color[123]|gradient_colors|gradient_from|gradient_to|dot_active|dot_inactive)$/.test(key)) return value;
  if (/(?:button_bg|buy_bg|cart_bg|cta_bg)$/.test(path)) return p.primary;
  if (/(?:button_text|buy_color|cart_color|cart_icon)$/.test(path)) return p.white;
  const color = value.toLowerCase();
  if (color === '#fffbfc') return p.page;
  if (brandColors.has(color)) return p.primary;
  if (textColors.has(color)) return p.heading;
  if (mutedColors.has(color)) return p.muted;
  if (softColors.has(color)) return p.soft;
  if (borderColors.has(color)) return p.border;
  if (color === '#ffffff' && /^(?:bg|background|page_bg|card_bg|field_bg|section_bg|input_bg)$/.test(key)) return p.card;
  if (color === '#edd3af' || color === '#fff8ed') return p.gold;
  return value;
}

/** One visual preset for the current independent store. Reapplying a published
 * preset is inert, so later merchant edits and restored versioned drafts win. */
export function applyWineStorePalette<T extends VisualStore>(store: T): T {
  if (store.id !== FLORITA_STORE_ID || store.home?.palette_version === WINE_PALETTE_VERSION) return store;
  const out = structuredClone(store);
  out.header = recolor(out.header ?? {}) as NonNullable<T['header']>;
  out.home = recolor(out.home ?? {}) as NonNullable<T['home']>;
  out.checkout = { ...out.checkout, primary_color: p.primary };
  const h = out.home!;
  h.palette_version = WINE_PALETTE_VERSION;
  h.typography = {
    ...h.typography, source: 'custom',
    heading: { font: 'poppins', weight: 600, size: 20, line_height: 1.35, letter_spacing: -0.02 },
    product_title: { font: 'poppins', weight: 600, line_height: 1.4 },
    subheading: { font: 'poppins', weight: 600, size: 16, line_height: 1.4 },
    body: { font: 'poppins', weight: 400, size: 14, line_height: 1.65 },
    price: { font: 'poppins', weight: 600 },
    button: { font: 'poppins', weight: 600, line_height: 1.4 },
  };
  const header = out.header;
  out.header = {
    ...header, header_bg: p.header, icon_color: p.white, topbar_bg: p.hover, topbar_text_color: p.white,
    premium: { ...header?.premium, surface: 'glass', background: p.header, logo_position: 'center',
      icon_color: p.white, cart_color: p.white, search_bg: p.card, search_button_bg: p.gold, search_icon_color: p.hover,
      search_leading_icon: 'search', search_placeholder: 'Buscar produtos' },
    gradient_line: { ...header?.gradient_line, color1: p.header, color2: p.gold, color3: p.headerEnd },
    drawer: { ...header?.drawer, bg: p.card, text: p.heading, active: p.primary, divider: p.border,
      search_bg: p.page, search_border: p.border, search_text: p.text },
    ...(header?.ticker ? { ticker: { ...header.ticker, bg: p.hover, text_color: p.white, icon_color: p.gold, highlight_color: p.gold, separator_color: p.gold, border_color: p.header } } : {}),
  };
  h.marquee_bg = p.header; h.marquee_text = p.white;
  if (h.marquee_look) h.marquee_look = { ...h.marquee_look, border_top_color: p.border, border_bottom_color: p.border };
  h.collection_icon_color = p.primary;
  if (h.collection_list) h.collection_list = { ...h.collection_list, background: p.card, text_color: p.heading, icon_background: p.header, icon_color: p.white, separator_color: p.border, title_size: 20 };
  h.cart_drawer = { ...h.cart_drawer, panel_bg: p.page, card_bg: p.card, title_color: p.heading,
    button_bg: p.primary, button_text: p.white, continue_color: p.primary };
  if (h.product_purchase) {
    const purchase = { cart_bg: p.primary, cart_color: p.white, cart_icon: p.white, buy_bg: p.primary, buy_color: p.white, price_color: p.heading };
    h.product_purchase = { ...h.product_purchase, ...purchase,
      vision: { ...h.product_purchase.vision, ...purchase },
      ...(h.product_purchase.sticky_bar ? { sticky_bar: { ...h.product_purchase.sticky_bar, background: p.card, button_bg: p.primary, button_color: p.white } } : {}),
    };
  }
  if (h.product_gallery) h.product_gallery = { ...h.product_gallery, thumb_accent: p.primary };
  if (h.sections) h.sections = h.sections.map(section => ({
    ...section, title_color: p.heading, subtitle_color: p.text, title_size: 20, subtitle_size: 14,
    ...(section.type === 'info-badges' || section.type === 'icon-benefits' ? { icon_color: p.white } : {}),
    ...(section.badges ? { badges: section.badges.map(badge => ({ ...badge, icon_color: p.white, title_color: p.heading, subtitle_color: p.text })) } : {}),
    ...(section.benefit_items ? { benefit_items: section.benefit_items.map(item => ({ ...item, icon_color: p.white, title_color: p.heading, description_color: p.text, title_size: 16, description_size: 14 })) } : {}),
    ...(section.benefits_style ? { benefits_style: { ...section.benefits_style, finish: section.benefits_style.finish ?? 'luminous', title_color: p.heading, description_color: p.text, title_size: 16, description_size: 14, heading_weight: '600' as const } } : {}),
  }));
  const nc = h.new_checkout ?? {};
  h.new_checkout = {
    ...nc,
    header: { ...nc.header, bg: p.header, visual_finish: nc.header?.visual_finish ?? 'glass', security_icon_color: p.white, security_text_color: p.white },
    coupon: { ...nc.coupon, title_color: p.heading, button_bg: p.primary },
    payment: { ...nc.payment, radio_color: p.primary, radio_fill: p.primary },
    footer: { ...nc.footer, bg: p.header, text_color: p.white, accent: p.hover },
    style: { ...nc.style, shared: { ...nc.style?.shared, primary: p.primary, accent: p.primary,
      button_bg: p.primary, button_text: p.white, page_bg: p.page, card_bg: p.card, border: p.border,
      field_bg: p.card, field_border: p.border, text: p.text, heading_color: p.heading, muted: p.muted, label_color: p.heading,
      font_heading: 'poppins', font_body: 'poppins', font_button: 'poppins', text_size: 14, title_size: 18, button_size: 14,
      typography: { ...nc.style?.shared?.typography,
        title: { font: 'poppins', size: 16, weight: 600, line_height: 1.35 },
        content: { font: 'poppins', size: 14, weight: 400, line_height: 1.6 },
        secondary: { font: 'poppins', size: 13, weight: 400, line_height: 1.5 },
        auxiliary: { font: 'poppins', size: 12, weight: 400, line_height: 1.5 },
        value: { font: 'poppins', size: 14, weight: 500, line_height: 1.4 },
        total: { font: 'poppins', size: 18, weight: 700, line_height: 1.35 },
        product: { font: 'poppins', size: 14, weight: 600, line_height: 1.4 },
        button: { font: 'poppins', size: 14, weight: 600, line_height: 1.4 },
        field_label: { font: 'poppins', size: 13, weight: 500, line_height: 1.4 },
        field_input: { font: 'poppins', size: 16, weight: 400, line_height: 1.4 },
      },
    } },
  };
  if (h.footer) {
    h.footer.appearance = { ...h.footer.appearance, bg_color: p.footer, gradient_colors: [p.header, p.headerEnd],
      title_color: p.white, text_color: p.white, link_color: p.white, icon_color: p.white, divider_color: p.border };
    if (h.footer.logo) h.footer.logo = { ...h.footer.logo, invert: true };
    if (h.footer.decoration) h.footer.decoration = { ...h.footer.decoration, colors: [p.primary, p.hover] };
    if (h.footer.text) h.footer.text = { ...h.footer.text, font: 'poppins', title_weight: 600, body_size: 14, link_size: 14 };
    if (h.footer.slogan) h.footer.slogan = { ...h.footer.slogan, color: p.white, font: 'poppins' };
    if (h.footer.socials) h.footer.socials = { ...h.footer.socials, icon_color: p.white, border_color: p.border };
    if (h.footer.contact) h.footer.contact = { ...h.footer.contact, icon_color: p.white };
    if (h.footer.legal) h.footer.legal = { ...h.footer.legal, icon_color: p.white, box_color: p.hover };
    if (h.footer.tracking) h.footer.tracking = { ...h.footer.tracking, background: p.hover, border_color: p.headerEnd, icon_color: p.white, button_bg: p.gold, button_text: p.hover };
  }
  return out;
}

export function winePaletteVars(store: VisualStore): CSSProperties {
  const brand = store.header?.premium?.background || p.header;
  const whiteIcons = store.home?.sections?.some(section => (section.type === 'icon-benefits' || section.type === 'info-badges') && section.icon_color?.toLowerCase() === p.white);
  const homeIcons = store.home?.sections?.find(section => (section.type === 'icon-benefits' || section.type === 'info-badges') && section.icon_background);
  const iconSurface = homeIcons?.icon_background || (whiteIcons ? brand : p.gold);
  const iconInk = homeIcons?.icon_color || (whiteIcons ? p.white : p.primary);
  return {
    '--primary': store.checkout?.primary_color || p.primary, '--primary-foreground': p.white,
    '--primary-soft': p.soft, '--background': p.page, '--surface': p.page, '--card': p.card, '--card-foreground': p.heading,
    '--tracking-page-background': p.page,
    '--foreground': p.text, '--muted': p.soft, '--muted-foreground': p.muted, '--border': p.border, '--input': p.border,
    '--ring': p.primary, '--accent': p.gold, '--accent-foreground': p.hover,
    '--popover': p.card, '--popover-foreground': p.text, '--secondary': p.cream, '--secondary-foreground': p.secondaryText,
    '--radius': '0.375rem', '--font-sans': '"Poppins", ui-sans-serif, system-ui, sans-serif',
    '--sn-ink': p.heading, '--sn-soft': p.muted, '--sn-panel': p.soft, '--sn-line': p.border, '--sn-ink-foreground': p.white,
    '--sn-price': p.heading,
    '--footer': brand, '--footer-foreground': p.white, '--brand-action': brand,
    '--collection-indicator-active-default': brand, '--florita-icon': iconInk, '--florita-icon-surface': iconSurface,
    '--florita-heading-size': `${store.home?.typography?.heading?.size ?? 20}px`,
    '--custom-finish-shadow': p.hover, '--custom-finish-dark': p.header,
  } as CSSProperties;
}
