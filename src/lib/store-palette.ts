import { prepareCleanCart } from './cart-drawer';
import { prepareStoreCollectionList } from './collection-list';
import type { CSSProperties } from 'react';
import type { StoreSettings } from './product-types';
import { applySolarStorePalette, SOLAR_PALETTE, SOLAR_PALETTE_VERSION } from './store-solar-palette';
import { prepareHomeLuminousFinish } from './home-luminous-finish';
import { prepareCollectionCardFinish } from './product-card';
import { prepareBronzeStoreHeader } from './header-bronze';
import { applyRoseStorePalette, FLORITA_STORE_ID, ROSE_PALETTE_VERSION, rosePaletteVars } from './store-rose-palette';

const LEGACY_PALETTE_VERSION = 'black-red-v1' as const;
export const STORE_PALETTE_VERSION = SOLAR_PALETTE_VERSION;
export const STORE_PALETTE = { black: '#0b0b0d', red: '#e32636', hover: '#bd1424', page: '#f5f5f7', white: '#ffffff', ink: '#202024', pix: '#16a34a' } as const;
const STORE_ID = 'eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8';
type VisualStore = Pick<StoreSettings, 'id' | 'home' | 'header' | 'checkout'>;

/** Recolor visual action fields and retire purple accents without touching
 * product HTML, image URLs or operational settings. Keep rating gold. */
function recolor(value: unknown, path = ''): unknown {
  if (Array.isArray(value)) return value.map(v => recolor(v, path));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, recolor(v, `${path}.${k}`)]));
  if (typeof value !== 'string' || !/^#[\da-f]{6}$/i.test(value)) return value;
  if (/(?:button_bg|buy_bg|cart_bg|cta_bg|card_button\.bg|indicator\.bg)$/.test(path)) return STORE_PALETTE.red;
  if (/(?:button_text|buy_color|cart_color|cart_icon|card_button\.(?:text|icon))$/.test(path)) return STORE_PALETTE.white;
  const [r, g, b] = [1, 3, 5].map(i => parseInt(value.slice(i, i + 2), 16));
  const purple = b! > g! * 1.12 && r! > g! * 1.12 && Math.max(r!, b!) - g! > 12;
  if (!purple) return value;
  if (/pix/i.test(path)) return /(?:bg|background)$/.test(path) ? '#edf9f0' : STORE_PALETTE.pix;
  if (/(?:price_color|title_color|text_color|description_color|subtitle_color)$/.test(path)) return STORE_PALETTE.ink;
  return Math.min(r!, g!, b!) > 180 ? '#fff5f6' : STORE_PALETTE.red;
}

/** Store-scoped, one-time visual upgrade. Versioned editor snapshots retain later
 * manual edits; rendering never writes a row or publishes another store. */
function applyLegacyStorePalette<T extends VisualStore>(store: T): T {
  if (store.id !== STORE_ID) return store;
  if (store.home?.palette_version === LEGACY_PALETTE_VERSION) {
    const cart = prepareCleanCart(store.home.cart_drawer, store.id);
    return prepareStoreCollectionList(cart === store.home.cart_drawer ? store : { ...store, home: { ...store.home, cart_drawer: cart } });
  }
  const p = STORE_PALETTE;
  const out = structuredClone(store);
  out.header = recolor(out.header ?? {}) as NonNullable<T['header']>;
  out.home = recolor(out.home ?? {}) as NonNullable<T['home']>;
  const h = out.home!;
  h.palette_version = LEGACY_PALETTE_VERSION;
  out.checkout = { ...out.checkout, primary_color: p.red };
  out.header = {
    ...out.header, header_bg: p.black, icon_color: p.white, topbar_bg: p.black, topbar_text_color: p.white,
    premium: { ...out.header?.premium, background: p.black, icon_color: p.white, cart_color: p.white, search_bg: p.white, search_button_bg: p.red, search_icon_color: p.white },
    gradient_line: { ...out.header?.gradient_line, color1: p.red, color2: p.hover, color3: p.red },
    drawer: { ...out.header?.drawer, bg: p.white, text: p.ink, active: p.red },
  };
  h.marquee_bg = p.black; h.marquee_text = p.white; h.collection_icon_color = p.red;
  h.cart_drawer = { ...h.cart_drawer, panel_bg: p.page, card_bg: p.white, title_color: p.ink, button_bg: p.red, button_text: p.white, shipping_color: p.pix, continue_color: p.red };
  const purchaseColors = { cart_bg: p.red, cart_color: p.white, cart_icon: p.white, buy_bg: p.red, buy_color: p.white, price_color: p.ink, pix_bg: '#edf9f0', pix_text: p.pix, pix_secondary: p.ink, pix_badge_bg: p.pix, pix_badge_color: p.white, pix_icon: p.pix };
  if (h.product_purchase) h.product_purchase = { ...h.product_purchase, ...purchaseColors, vision: { ...h.product_purchase?.vision, ...purchaseColors }, sticky_bar: { ...h.product_purchase?.sticky_bar, background: p.white, button_bg: p.red, button_color: p.white } };
  if (h.sections) h.sections = h.sections.map(s => ({
    ...s, section_bg: p.page, title_color: p.ink, subtitle_color: '#62626b', more_color: p.red, highlight_color: p.red, gradient_enabled: false,
    ...((s.card_style || s.card_model === 'model4') ? { card_style: { ...s.card_style, bg: p.white, title_color: p.ink, price_color: p.ink, pix_color: p.pix, button_bg: p.red, button_text: p.white, button_color: p.red, button_style: 'solid' as const } } : {}),
    ...(s.card_button ? { card_button: { ...s.card_button, bg: p.red, text: p.white, icon: p.white } } : {}),
    ...(s.locator ? { locator: { ...s.locator, input_bg: p.white, input_text: p.ink, button_bg: p.red, button_text: p.white, card_bg: p.white, card_icon_color: p.red, card_text_color: p.ink } } : {}),
    ...(s.testimonials ? { testimonials: { ...s.testimonials, card_bg: p.white, text_color: p.ink, name_color: p.ink, circle_color: p.red, initials_color: p.white, accent: p.red } } : {}),
    ...(s.benefits_style ? { benefits_style: { ...s.benefits_style, title_color: p.ink, description_color: '#62626b' } } : {}),
  }));
  h.product_gallery = { ...h.product_gallery, thumb_accent: p.red };

  const nc = h.new_checkout ?? {};
  h.new_checkout = {
    ...nc, header: { ...nc.header, bg: p.black }, coupon: { ...nc.coupon, title_color: p.red, button_bg: p.red },
    style: { ...nc.style, shared: { ...nc.style?.shared, primary: p.red, accent: p.red, label_color: p.red, button_bg: p.red, button_text: p.white, page_bg: p.page, card_bg: p.white, text: p.ink, heading_color: p.ink, success: p.pix } },
    payment: { ...nc.payment, radio_color: p.red, radio_fill: p.red },
    footer: { ...nc.footer, accent: p.red },
  };
  if (h.footer) h.footer = { ...h.footer, appearance: { ...h.footer.appearance, bg_color: p.black, gradient_colors: [p.black, '#202024'], title_color: p.white, text_color: '#d1d1d6', link_color: p.white, icon_color: p.red }, ...(h.footer.contact ? { contact: { ...h.footer.contact, icon_color: p.red } } : {}), ...(h.footer.legal ? { legal: { ...h.footer.legal, icon_color: p.red } } : {}) };
  h.cart_drawer = prepareCleanCart(h.cart_drawer, store.id)!;
  return prepareStoreCollectionList(out);
}

export function applyStorePalette<T extends VisualStore>(store: T): T {
  if (store.id === FLORITA_STORE_ID) return applyRoseStorePalette(store);
  if (store.id !== STORE_ID) return store;
  if (store.home?.palette_version === SOLAR_PALETTE_VERSION) {
    const cart = prepareCleanCart(store.home.cart_drawer, store.id);
    return prepareBronzeStoreHeader(prepareCollectionCardFinish(prepareHomeLuminousFinish(prepareStoreCollectionList(cart === store.home.cart_drawer ? store : { ...store, home: { ...store.home, cart_drawer: cart } }))));
  }
  return prepareBronzeStoreHeader(prepareCollectionCardFinish(prepareHomeLuminousFinish(applySolarStorePalette(applyLegacyStorePalette(store)))));
}

export function storePaletteVars(store: VisualStore): CSSProperties | undefined {
  if (store.id === FLORITA_STORE_ID && store.home?.palette_version === ROSE_PALETTE_VERSION) return rosePaletteVars(store);
  if (store.home?.palette_version === SOLAR_PALETTE_VERSION) {
    const p = SOLAR_PALETTE, primary = store.checkout?.primary_color || p.primary;
    return { '--primary': primary, '--primary-foreground': p.card, '--background': p.page, '--card': p.card,
      '--foreground': p.text, '--muted': p.soft, '--muted-foreground': p.muted, '--border': p.border,
      '--input': p.border, '--ring': primary, '--sn-ink': p.heading, '--sn-soft': p.muted,
      '--sn-panel': p.soft, '--sn-line': p.border, '--sn-ink-foreground': p.card,
      '--footer': p.heading, '--footer-foreground': p.card, '--brand-action': primary,
      '--custom-finish-shadow': '#4a3b2b', '--custom-finish-dark': '#71370b',
    } as CSSProperties;
  }
  if (store.home?.palette_version !== LEGACY_PALETTE_VERSION) return undefined;
  const p = STORE_PALETTE, primary = store.checkout?.primary_color || p.red;
  return { '--primary': primary, '--primary-foreground': p.white, '--background': p.page, '--card': p.white, '--foreground': p.ink, '--sn-ink': p.ink, '--sn-panel': p.page, '--sn-line': '#e5e7eb', '--sn-ink-foreground': p.white, '--footer': p.black, '--footer-foreground': p.white, '--brand-action': primary } as CSSProperties;
}
