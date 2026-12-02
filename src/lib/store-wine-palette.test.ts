import { describe, expect, it, vi } from 'vitest';
vi.mock('../assets/fonts/poppins/poppins.css?url', () => ({ default: '/assets/poppins-test.css' }));
import { applyStorePalette, storePaletteVars } from './store-palette';
import { checkoutTheme } from './checkout-theme';
import { applyWineStorePalette, FLORITA_STORE_ID, WINE_PALETTE, WINE_PALETTE_VERSION } from './store-wine-palette';
import { resolveActivePurchase, purchaseModelActive } from './product-purchase';
import { newCheckoutSchema, resolveNewCheckout } from './new-checkout';
import { createHomeSection } from './home-sections';
import { storeTypographySchema, typographyFontsHref } from './store-fonts';
import { createDefaultFooter } from './store-footer';
import type { StoreSettings } from './product-types';

function fixture(): StoreSettings {
  const seals = { ...createHomeSection('info-badges'), badges: [{ id: 'seal', icon: 'truck', title: 'Envio', subtitle: 'Acompanhe sua entrega', icon_color: '#b35309' }] };
  const benefits = { ...createHomeSection('icon-benefits'), benefit_items: [{ id: 'benefit', icon: 'heart', enabled: false, title: 'Atendimento', description: 'Texto original', icon_color: '#c2185b' }] };
  return {
    id: FLORITA_STORE_ID, name: 'Nome cadastrado', slug: 'praxy', logo_url: 'https://example.test/logo.webp',
    header: { model: 'premium', logo_width_mobile: 149, premium: { show_account: false, row_height: 56 }, drawer: { tab1_links: [{ label: 'Loja', href: '/loja/praxy' }] } },
    checkout: { primary_color: '#000000', payment_methods: { pix: { enabled: false, discount_value: 7 }, card: { enabled: true, provider: 'wappi' } } },
    home: {
      footer: createDefaultFooter({ logo_url: 'https://example.test/logo.webp' }),
      banners: [{ image: 'https://example.test/banner.webp', link: '/produto/real' }],
      sections: [seals, benefits], section_order: [benefits.id, seals.id], section_visibility: { [seals.id]: false },
      collections: [{ id: 'category', title: 'Cozinha', enabled: false, product_ids: ['product'], icon: 'armchair' }],
      collection_list: { model: 'clean', finish: 'standard', layout: 'carousel', size: 70 },
      shipping: { name: 'Frete original', price_cents: 2390, min_days: 3, max_days: 8 },
      discounts: { pix_global: { enabled: false, percent: 7 } },
      product_purchase: { model: 'vision', enabled: false },
      product_pages: { product: { mode: 'custom', sections: [{ id: 'section', type: 'highlight', hidden: true, title: 'Título original', text: '<p style="color:#c2185b">Texto original</p>', image: 'https://example.test/#b35309.webp', style: { accent_color: '#c2185b' } }] } },
      new_checkout: {
        payment: { order: 'card_first', initial_method: 'none', pix_label: 'Meu Pix' },
        pix: { show_pending: false, timer_color: '#d10000' },
        notice: { visible: false, timer_enabled: false, text: 'Aviso original' },
        footer: { policies: [{ id: 'privacy', name: 'Privacidade', text: 'Minha política', visible: true }] },
        style: { shared: { error: '#e32636', success: '#16a34a', radius: 0 } },
      },
    },
  } as unknown as StoreSettings;
}

describe('Florita wine and cream appearance', () => {
  it('replaces an older saved theme instead of retaining an active rose layer', () => {
    const store = fixture();
    Object.assign(store.home!, { palette_version: 'florita-rose-v1' });
    store.header!.premium!.background = '#713e52';
    store.home!.product_pages!['product']!.sections[0]!.style = { accent_color: '#854d63', bg: '#fffbfc', text_color: '#50444a' };
    const next = applyStorePalette(store);
    expect(next.home?.palette_version).toBe(WINE_PALETTE_VERSION);
    expect(next.header?.premium?.background).toBe('#9b2c2c');
    expect(next.home?.product_pages?.['product']?.sections[0]?.style).toMatchObject({ accent_color: '#9b2c2c', bg: '#fdfdfd', text_color: '#57534e' });
    expect(storePaletteVars(next)).toMatchObject({ '--background': '#fdfdfd', '--card': '#fdfdfd', '--tracking-page-background': '#fdfdfd', '--primary': '#9b2c2c', '--border': '#f5e8d2', '--accent': '#fef3c7' });
    expect(checkoutTheme(next)).toMatchObject({ '--surface': '#fdfdfd', '--primary': '#9b2c2c' });
    expect(applyStorePalette(next)).toBe(next);
  });
  it('preserves the live catalog, branding, ordering, content and transactional preferences', () => {
    const before = fixture(), original = structuredClone(before), next = applyStorePalette(before);
    expect(before).toEqual(original);
    for (const key of ['id', 'name', 'slug', 'logo_url'] as const) expect(next[key]).toEqual(before[key]);
    expect(next.checkout.payment_methods).toEqual(before.checkout.payment_methods);
    for (const key of ['banners', 'collections', 'section_order', 'section_visibility', 'shipping', 'discounts'] as const) expect(next.home?.[key]).toEqual(before.home?.[key]);
    for (const key of ['pix', 'notice'] as const) expect(next.home?.new_checkout?.[key]).toEqual(before.home?.new_checkout?.[key]);
    expect(next.home?.new_checkout?.footer?.policies).toEqual(before.home?.new_checkout?.footer?.policies);
    expect(next.home?.new_checkout?.footer).toMatchObject({ bg: WINE_PALETTE.header, text_color: '#ffffff', accent: WINE_PALETTE.hover });
    expect(next.home?.new_checkout?.payment).toMatchObject(before.home!.new_checkout!.payment!);
    expect(next.header?.drawer?.tab1_links).toEqual(before.header?.drawer?.tab1_links);
    expect(next.header?.premium).toMatchObject({ show_account: false, row_height: 56 });
    expect(next.header?.logo_width_mobile).toBe(149);
    expect(next.home?.footer?.appearance).toMatchObject({ bg_color: WINE_PALETTE.header, text_color: '#ffffff', title_color: '#ffffff', link_color: '#ffffff', icon_color: '#ffffff' });
    expect(next.home?.footer?.logo).toMatchObject({ url: 'https://example.test/logo.webp', invert: true });
    expect(next.home?.product_pages?.['product']?.sections[0]).toMatchObject({ hidden: true, title: 'Título original', text: '<p style="color:#c2185b">Texto original</p>', image: 'https://example.test/#b35309.webp' });
    expect(next.home?.new_checkout?.style?.shared).toMatchObject({ error: '#e32636', success: '#16a34a', radius: 0 });
  });

  it('uses white category, seal and benefit glyphs on the current header color', () => {
    const before = fixture(), next = applyStorePalette(before);
    expect(next.home?.collection_icon_color).toBe(WINE_PALETTE.primary);
    expect(next.home?.collection_list).toMatchObject({ icon_background: WINE_PALETTE.header, icon_color: WINE_PALETTE.white, model: 'clean', finish: 'standard', layout: 'carousel', size: 70 });
    expect(next.home?.sections?.[0]?.badges?.[0]).toMatchObject({ icon: 'truck', icon_color: WINE_PALETTE.white });
    expect(next.home?.sections?.[1]?.benefit_items?.[0]).toMatchObject({ icon: 'heart', enabled: false, icon_color: WINE_PALETTE.white, title_size: 16, description_size: 14 });
    next.header!.premium!.background='#430011';
    expect(storePaletteVars(next)).toMatchObject({'--florita-icon':'#ffffff','--florita-icon-surface':'#430011'});
    expect(next.header?.premium).toMatchObject({ logo_position: 'center', search_leading_icon: 'search', search_placeholder: 'Buscar produtos' });
  });

  it('uses the wine buy colors even when an active Vision model has no saved style', () => {
    const before = fixture(); before.home!.product_purchase!.enabled = true;
    const purchase = applyStorePalette(before).home?.product_purchase;
    expect(resolveActivePurchase(purchase)).toMatchObject({ buy_bg: WINE_PALETTE.primary, cart_bg: WINE_PALETTE.primary, buy_color: WINE_PALETTE.white });
    expect(purchaseModelActive(applyStorePalette(fixture()).home?.product_purchase)).toBe(false);
  });

  it('keeps later manual colors, icon choices and typography, including after snapshot serialization', () => {
    const next = applyStorePalette(fixture());
    next.header!.premium!.background = '#123456';
    next.home!.typography!.body!.font = 'arial';
    next.home!.collection_icon_color = '#234567';
    expect(next.home?.palette_version).toBe(WINE_PALETTE_VERSION);
    expect(applyStorePalette(next)).toBe(next);
    const restored = JSON.parse(JSON.stringify(next));
    expect(applyStorePalette(restored)).toBe(restored);
  });

  it('does not create products, sections, benefits or purchase activation in an empty store', () => {
    const next = applyStorePalette({ ...fixture(), home: {} } as StoreSettings);
    expect(next.home?.sections).toBeUndefined();
    expect(next.home?.collections).toBeUndefined();
    expect(next.home?.benefits).toBeUndefined();
    expect(purchaseModelActive(next.home?.product_purchase)).toBe(false);
  });

  it('ignores other store IDs and retains their original object', () => {
    const other = { ...fixture(), id: 'another-store' };
    expect(applyStorePalette(other)).toBe(other);
    expect(storePaletteVars(other)).toBeUndefined();
    expect(checkoutTheme(other)).toEqual({ '--primary': '#000000' });
    const rootStore = { ...fixture(), id: 'eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8' };
    expect(applyWineStorePalette(rootStore)).toBe(rootStore);
  });

  it('validates published font sizes and checkout appearance with a single font family', () => {
    const next = applyStorePalette(fixture());
    const typography = storeTypographySchema.parse(next.home?.typography);
    expect(typography.body).toMatchObject({ font: 'poppins', line_height: 1.6 });
    expect(typography.body?.size).toBeUndefined(); // Responsive 14/15px comes from each surface.
    expect(typographyFontsHref(next.home?.typography)).toBe('/assets/poppins-test.css');
    const checkout = resolveNewCheckout(newCheckoutSchema.parse(next.home?.new_checkout));
    expect(checkout.style.button_bg).toBe(WINE_PALETTE.primary);
    expect(checkout.style.shared?.typography?.field_input?.size).toBe(16);
  });

  it('maintains readable text contrast for wine actions and pale gold icons', () => {
    const luminance = (hex: string) => {
      const channels = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
      return channels[0]! * 0.2126 + channels[1]! * 0.7152 + channels[2]! * 0.0722;
    };
    for (const [foreground, background] of [[WINE_PALETTE.white, WINE_PALETTE.primary], [WINE_PALETTE.cream, WINE_PALETTE.header], [WINE_PALETTE.hover, WINE_PALETTE.gold], [WINE_PALETTE.text, WINE_PALETTE.page], [WINE_PALETTE.gold, WINE_PALETTE.header]]) {
      const values = [luminance(foreground!), luminance(background!)].sort((a, b) => b - a);
      expect((values[0]! + 0.05) / (values[1]! + 0.05)).toBeGreaterThanOrEqual(4.5);
    }
  });
});
