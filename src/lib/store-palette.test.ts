import { describe, expect, it } from 'vitest';
import { applyStorePalette, STORE_PALETTE_VERSION } from './store-palette';
import { productPurchaseSchema, purchaseModelActive } from './product-purchase';
import { newCheckoutSchema, resolveNewCheckout } from './new-checkout';
import { prepareReferenceCheckout } from './checkout-reference';
import type { StoreSettings } from './product-types';

const id = 'eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8';
const source = {
  id, logo_url: 'https://example.com/logo.png', banner_url: 'https://example.com/banner.png',
  header: { model: 'premium', premium: { background: '#652541' }, ticker: { enabled: true } },
  checkout: { primary_color: '#440125', payment_methods: { pix: { enabled: true, discount_value: 8 }, card: { enabled: false, provider: 'wappi' } } },
  home: { banners: [{ image: 'https://example.com/banner2.png' }], product_purchase: { model: 'vision', enabled: true, vision: { buy_bg: '#440125', buy_text: 'Comprar', rating_show: true } }, product_pages: { p: { mode: 'custom', sections: [{ id: 'text', type: 'text', title: 'Descrição original', style: { title_color: '#440125' } }] } }, new_checkout: { reference_version: 1, payment: { order: 'pix_first', initial_method: 'none' }, footer: { policies: [{ id: 'privacy', name: 'Privacidade', text: 'Texto próprio', visible: true }] } } },
} as unknown as StoreSettings;
describe('storewide approved palette', () => {
  it('updates presentation without changing media, products, discounts or payment activation', () => {
    const before = structuredClone(source), next = applyStorePalette(source);
    expect(source).toEqual(before);
    expect(next.header?.premium).toMatchObject({ background: '#642900', surface: 'glass', search_button_bg: '#b35309' });
    expect(next.checkout?.payment_methods).toEqual(before.checkout?.payment_methods);
    expect(next.logo_url).toBe(before.logo_url);
    expect(next.banner_url).toBe(before.banner_url);
    expect(next.home?.banners).toEqual(before.home?.banners);
    expect(next.home?.product_pages?.['p']?.sections[0]?.title).toBe('Descrição original');
    expect(next.home?.new_checkout?.payment).toMatchObject(before.home!.new_checkout!.payment!);
    expect(next.home?.new_checkout?.footer?.policies).toEqual(before.home?.new_checkout?.footer?.policies);
    expect(productPurchaseSchema.parse(next.home?.product_purchase).vision?.buy_bg).toBe('#b35309');
    expect(resolveNewCheckout(newCheckoutSchema.parse(prepareReferenceCheckout(next.home?.new_checkout, id))).style.button_bg).toBe('#b35309');
  });
  it('retains later manual edits in versioned snapshots and ignores other stores', () => {
    const next = applyStorePalette(source);
    next.header!.premium!.background = '#123456';
    next.header!.premium!.surface = 'classic';
    next.home!.new_checkout!.style!.shared!.button_bg = '#123456';
    expect(next.home?.palette_version).toBe(STORE_PALETTE_VERSION);
    expect(applyStorePalette(next)).toBe(next);
    const other = { ...source, id: 'another-store' };
    expect(applyStorePalette(other)).toBe(other);
  });
  it('does not activate absent or disabled purchase sections', () => {
    const empty: StoreSettings = { ...source, home: {} };
    expect(purchaseModelActive(applyStorePalette(empty).home?.product_purchase)).toBe(false);
    expect(purchaseModelActive(applyStorePalette({ ...source, home: { product_purchase: { enabled: false } } }).home?.product_purchase)).toBe(false);
  });
  it('upgrades old snapshots while preserving the edited header, cart and financial rules', () => {
    const before = {
      ...source,
      header: { ...source.header, premium: { background: '#b35309', row_height: 56, logo_position: 'center' }, logo_width_mobile: 149 },
      home: { ...source.home, palette_version: 'black-red-v1',
        shipping: { options: [{ id: 'gratis', name: 'Entrega', price_cents: 0, min_days: 6, max_days: 9 }], default_id: null },
        discounts: { pix_global: { enabled: true, percent: 5 }, card_installments: { enabled: true, free: 0, max: 2, rates: [6, 7.7] } },
        cart_drawer: { clean_version: 1, notice_enabled: false, notice_text: 'Aviso próprio', show_pix_offer: false, card_radius: 14, button_bg: '#e32636' },
        new_checkout: { ...source.home?.new_checkout, notice: { timer_enabled: false, timer_minutes: 19, text: 'Aviso original' }, pix: { show_pending: false, pending_text: 'Aguardando pagamento...', pending_spinner_color: '#ff365e' } },
      },
    } as unknown as StoreSettings;
    const next = applyStorePalette(before);
    expect(next.header).toEqual({ ...before.header, premium: { ...before.header?.premium,
      bronze_version: 'vivellar-header-bronze-v1', surface: 'glass', background: '#642900', icon_color: '#ffffff', cart_color: '#ffffff',
    } });
    expect(next.home?.shipping).toEqual(before.home?.shipping);
    expect(next.home?.discounts).toEqual(before.home?.discounts);
    expect(next.checkout.payment_methods).toEqual(before.checkout.payment_methods);
    expect(next.home?.cart_drawer).toMatchObject({ notice_enabled: false, notice_text: 'Aviso próprio', show_pix_offer: false, card_radius: 14, button_bg: '#b35309' });
    expect(next.home?.new_checkout?.notice).toEqual(before.home?.new_checkout?.notice);
    expect(next.home?.new_checkout?.pix).toMatchObject({ show_pending: false, pending_text: 'Aguardando pagamento...', pending_spinner_color: '#b35309' });
    expect(applyStorePalette(next)).toBe(next);
  });
  it('keeps merchant HTML, media, ordering and semantic colors in landing pages', () => {
    const html = '<p style="color:#e32636">Texto original</p>';
    const before = { ...source, home: { ...source.home, palette_version: 'black-red-v1', product_pages: {
      p: { mode: 'custom', finish: 'luminous', bg: '#fff3f6', sections: [
        { id: 'video', type: 'videos', hidden: true, title: 'Vídeo original', text: html, style: { accent_color: '#e91c36', text_color: '#5d5661', border_color: '#f1dce3' }, items: [{ id: 'a', media: 'https://example.com/red-#e32636.webp', video_playback: { muted: true, start: 10, end: 30, rate: 2 } }] },
        { id: 'ratings', type: 'reviews', reviews_look: { star_color: '#e32636' } },
      ] },
    } } } as unknown as StoreSettings;
    const page = applyStorePalette(before).home!.product_pages!['p']!;
    expect(page.bg).toBe('#f3e9da');
    expect(page.sections.map(s => s.id)).toEqual(['video', 'ratings']);
    expect(page.sections[0]).toMatchObject({ hidden: true, title: 'Vídeo original', text: html, style: { accent_color: '#b35309', text_color: '#57534e', border_color: '#e4d9bc' } });
    expect(page.sections[0]!.items).toEqual(before.home!.product_pages!['p']!.sections[0]!.items);
    expect(page.sections[1]!.reviews_look?.star_color).toBe('#e32636');
  });
});
