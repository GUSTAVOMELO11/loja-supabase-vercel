import type { StoreSettings } from './product-types';
import type { TypographyRoleSettings } from './store-fonts';
import { FLORITA_STORE_ID } from './store-wine-palette';

/** Keep the selected family/weight; sizes belong to each surface, not every price or paragraph at once. */
function localSize(role: TypographyRoleSettings): TypographyRoleSettings {
  const { size: _size, ...rest } = role;
  return rest;
}

/** One visual upgrade, also used for restored editor drafts. Later merchant edits remain authoritative. */
export function prepareStoreTypeScale<T extends Pick<StoreSettings, 'id' | 'home'>>(store: T): T {
  if (store.id !== FLORITA_STORE_ID || !store.home || store.home.typography?.scale_version === 1) return store;
  const home = { ...store.home };
  const t = home.typography;
  home.typography = {
    ...t, scale_version: 1,
    ...(t?.heading ? { heading: { ...localSize(t.heading), line_height: 1.35 } } : {}),
    ...(t?.body ? { body: { ...localSize(t.body), line_height: 1.6 } } : {}),
    ...(t?.price ? { price: localSize(t.price) } : {}),
    ...(t?.button ? { button: { ...t.button, size: 14, line_height: 1.4 } } : {}),
    ...(t?.subheading ? { subheading: { ...t.subheading, size: 16, line_height: 1.4 } } : {}),
  };
  if (home.collection_list) home.collection_list = { ...home.collection_list, title_size: 20 };
  if (home.sections) home.sections = home.sections.map(section => ({
    ...section, title_size: 20, subtitle_size: 14,
    ...(section.type === 'featured-collection' ? { card_style: {
      ...section.card_style, title_size_mobile: 14, title_size_desktop: 15,
      price_size_mobile: 18, price_size_desktop: 20, button_font_size: 14,
    } } : {}),
  }));
  const purchase = home.product_purchase;
  if (purchase) {
    const sizes = { title_size: 20, price_size: 24, compare_size: 14, pix_title_size: 14,
      pix_secondary_size: 13, cart_font_size: 14, buy_font_size: 14 };
    home.product_purchase = {
      ...purchase, ...sizes,
      ...(purchase.vision || purchase.model === 'vision' ? { vision: { ...purchase.vision, ...sizes, installments_size: 14,
        variant_label_size: 13, variant_font_size: 14 } } : {}),
      ...(purchase.sticky_bar ? { sticky_bar: { ...purchase.sticky_bar,
        price_size: 20, compare_size: 12, button_size: 14 } } : {}),
    };
  }
  return { ...store, home };
}
