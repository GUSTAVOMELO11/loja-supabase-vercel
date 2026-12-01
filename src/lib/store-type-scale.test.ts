import { describe, expect, it } from 'vitest';
import { createHomeSection } from './home-sections';
import { productPurchaseSchema } from './product-purchase';
import { storeTypographySchema, typographyCss, typographyFontsHref } from './store-fonts';
import { prepareStoreTypeScale } from './store-type-scale';
import { FLORITA_STORE_ID } from './store-wine-palette';
import type { StoreSettings } from './product-types';

function fixture(): StoreSettings {
  return {
    id: FLORITA_STORE_ID, name: 'Florena', slug: 'praxy', header: { model: 'premium' },
    checkout: { primary_color: '#9b2c2c', payment_methods: { pix: { enabled: false }, card: { enabled: true } } },
    home: {
      palette_version: 'florita-wine-cream-v1',
      typography: { source: 'custom', heading: { font: 'poppins', size: 32, weight: 600 },
        body: { font: 'poppins', size: 13, weight: 400 }, price: { font: 'poppins', size: 13, weight: 600 },
        product_title: { font: 'poppins', weight: 600 }, button: { font: 'poppins', size: 18 } },
      sections: [{ ...createHomeSection('featured-collection', 'products'), card_model: 'model4', card_style: { price_size_mobile: 30, price_color: '#801897' } }],
      section_order: ['products'], section_visibility: { products: false },
      product_purchase: { enabled: true, model: 'vision', buy_show: false, price_size: 32,
        vision: { cart_text: 'Meu carrinho', price_size: 35 }, sticky_bar: { action: 'buy', price_size: 30 } },
      shipping: { price_cents: 990, min_days: 3, max_days: 8 },
      discounts: { pix_global: { enabled: false, percent: 7 } },
      new_checkout: { payment: { initial_method: 'none', order: 'card_first' } },
    },
  } as unknown as StoreSettings;
}

describe('current store type scale', () => {
  it('keeps font families and uses contextual card/product sizes instead of one tiny global price', () => {
    const before = fixture(), next = prepareStoreTypeScale(before);
    const t = storeTypographySchema.parse(next.home!.typography);
    expect(t.price).toEqual({ font: 'poppins', weight: 600 });
    expect(t.body).toEqual({ font: 'poppins', weight: 400, line_height: 1.6 });
    expect(t.product_title).toEqual(before.home!.typography!.product_title);
    expect(typographyFontsHref(t)).toBe(typographyFontsHref(before.home!.typography));
    expect(typographyCss(t)).not.toContain('font-size:13px');
    expect(next.home!.sections![0]!.card_style).toMatchObject({ title_size_mobile: 14, title_size_desktop: 15, price_size_mobile: 18, price_size_desktop: 20 });
    const purchase = productPurchaseSchema.parse(next.home!.product_purchase);
    expect(purchase).toMatchObject({ title_size: 20, price_size: 24, vision: { title_size: 20, price_size: 24 } });
  });

  it('changes only typography, preserving appearance, copy, catalog and purchase conditions', () => {
    const before = fixture(), copy = structuredClone(before), next = prepareStoreTypeScale(before);
    expect(before).toEqual(copy);
    expect(next.header).toBe(before.header);
    expect(next.checkout).toBe(before.checkout);
    for (const key of ['shipping', 'discounts', 'new_checkout', 'section_order', 'section_visibility'] as const) expect(next.home![key]).toEqual(before.home![key]);
    expect(next.home!.sections![0]!.card_style!.price_color).toBe('#801897');
    expect(next.home!.product_purchase).toMatchObject({ enabled: true, model: 'vision', buy_show: false, vision: { cart_text: 'Meu carrinho' }, sticky_bar: { action: 'buy' } });
  });

  it('does not reset future merchant edits after a JSON round trip', () => {
    const next = JSON.parse(JSON.stringify(prepareStoreTypeScale(fixture()))) as StoreSettings;
    next.home!.typography!.price!.size = 22;
    next.home!.product_purchase!.vision!.price_size = 28;
    next.home!.sections![0]!.card_style!.title_size_mobile = 16;
    expect(prepareStoreTypeScale(next)).toBe(next);
  });

  it('sets the active Vision defaults without enabling a disabled purchase section', () => {
    const store = fixture();
    store.home!.product_purchase = { model: 'vision', enabled: false };
    expect(prepareStoreTypeScale(store).home!.product_purchase).toMatchObject({ enabled: false, vision: { price_size: 24 } });
  });

  it('leaves other stores and absent optional sections untouched', () => {
    const other = { ...fixture(), id: 'other-store' };
    expect(prepareStoreTypeScale(other)).toBe(other);
    const empty = { id: FLORITA_STORE_ID };
    expect(prepareStoreTypeScale(empty)).toBe(empty);
    const minimal = prepareStoreTypeScale({ ...fixture(), home: {} });
    expect(minimal.home).toEqual({ typography: { scale_version: 1 } });
  });
});
