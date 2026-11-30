import type { HomeSection } from './home-sections';
import type { StoreSettings } from './product-types';

type BadgeModel = NonNullable<HomeSection['badge_model']>;
type BadgeStore = Pick<StoreSettings, 'id' | 'home' | 'header' | 'checkout'>;
const PRAXIS_STORE_ID = 'eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8';

/** Presentation preset only: retain the merchant's icons, copy, ids and order. */
export function applyInfoBadgesModel(section: HomeSection, model: BadgeModel, accent = '#e32636'): HomeSection {
  if (model === 'cards') return {
    ...section, badge_model: model, radius: 12, border_width: 1, padding: 14,
    mobile: { ...section.mobile, mode: 'carousel', columns: 1, dots: true, arrows: false },
  };
  return {
    ...section, badge_model: model, badge_size: 100, radius: 0, border_width: 0, padding: 0,
    icon_size: 28, icon_color: accent, title_color: accent, subtitle_color: '#62626b',
    background: '#ffffff', section_bg: '#ffffff', border_color: '#e5e7eb',
    badges: section.badges?.map(badge => ({
      ...badge, icon_color: undefined, title_color: undefined, subtitle_color: undefined,
      background: undefined, border_color: undefined,
    })),
    mobile: { ...section.mobile, mode: 'grid', columns: 2, gap: 24, autoplay: false, dots: false, arrows: false },
    desktop: { ...section.desktop, mode: 'grid', columns: 4, gap: 32, autoplay: false, dots: false, arrows: false },
  };
}

/** Prepare existing Praxis seals once, including restored browser drafts. An
 * explicit model protects later edits; never create a missing/deleted section. */
export function prepareStoreInfoBadges<T extends BadgeStore>(store: T): T {
  if (store.id !== PRAXIS_STORE_ID || !store.home?.sections?.some(s => s.type === 'info-badges' && !s.badge_model)) return store;
  const accent = store.header?.premium?.search_button_bg || store.checkout?.primary_color || '#e32636';
  return { ...store, home: { ...store.home, sections: store.home.sections.map(section =>
    section.type === 'info-badges' && !section.badge_model ? applyInfoBadgesModel(section, 'grid', accent) : section,
  ) } };
}
