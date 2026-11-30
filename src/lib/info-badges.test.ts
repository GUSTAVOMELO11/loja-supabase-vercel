import { describe, expect, it } from 'vitest';
import { createHomeSection, homeSectionSchema } from './home-sections';
import { applyInfoBadgesModel, prepareStoreInfoBadges } from './info-badges';
import type { StoreSettings } from './product-types';

const id = 'eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8';
function source(): StoreSettings {
  return {
    id, header: { premium: { search_button_bg: '#e32636' } },
    checkout: { payment_methods: { pix: { enabled: true } } },
    home: { sections: [createHomeSection('info-badges', 'seals'), createHomeSection('featured-products', 'products')], section_order: ['products', 'seals'] },
  } as StoreSettings;
}

describe('reference information seals', () => {
  it('prepares the existing Praxis seals without changing content, order, visibility or operational settings', () => {
    const store = source(), original = structuredClone(store);
    store.home!.sections![0]!.enabled = false;
    original.home!.sections![0]!.enabled = false;
    const next = prepareStoreInfoBadges(store), section = next.home!.sections![0]!;
    expect(store).toEqual(original);
    expect(section).toMatchObject({ badge_model: 'grid', enabled: false, section_bg: '#ffffff', border_width: 0, icon_color: '#e32636', title_color: '#e32636', subtitle_color: '#62626b' });
    expect(section.mobile).toMatchObject({ mode: 'grid', columns: 2, autoplay: false, dots: false });
    expect(section.desktop).toMatchObject({ mode: 'grid', columns: 4 });
    expect(section.badges).toEqual(original.home!.sections![0]!.badges);
    expect(next.home?.section_order).toEqual(original.home?.section_order);
    expect(next.home!.sections![1]).toBe(store.home!.sections![1]);
    expect(next.checkout).toBe(store.checkout);
    expect(next.header).toBe(store.header);
    expect(homeSectionSchema.parse(section).badge_model).toBe('grid');
  });

  it('keeps manual changes after snapshot restore and never recreates removed seals', () => {
    const store = prepareStoreInfoBadges(source());
    const section = homeSectionSchema.parse(JSON.parse(JSON.stringify(store.home!.sections![0])));
    section.icon_color = '#123456';
    section.badges = [{ ...section.badges![0]!, title: 'Meu texto', icon: 'lock', title_color: '#987654' }];
    section.mobile.columns = 1;
    store.home!.sections = [section];
    expect(prepareStoreInfoBadges(store)).toBe(store);
    section.badges = [];
    expect(prepareStoreInfoBadges(store).home!.sections![0]!.badges).toEqual([]);
    section.badge_model = 'cards';
    expect(prepareStoreInfoBadges(store)).toBe(store);
  });

  it('does not touch another store or insert a missing/deleted section', () => {
    const other = { ...source(), id: 'another-store' };
    expect(prepareStoreInfoBadges(other)).toBe(other);
    const deleted = { ...source(), home: { sections: [], deleted_sections: ['seals'] } };
    expect(prepareStoreInfoBadges(deleted)).toBe(deleted);
  });

  it('uses the configured site accent and keeps all entered items when applying a model', () => {
    const store = source();
    store.header!.premium!.search_button_bg = '#ff1122';
    expect(prepareStoreInfoBadges(store).home!.sections![0]!.icon_color).toBe('#ff1122');
    const section = createHomeSection('info-badges');
    section.badges!.push({ id: 'extra', title: 'Outro selo', subtitle: 'Texto próprio', icon: 'star' });
    const grid = applyInfoBadgesModel(section, 'grid');
    expect(grid.badges).toHaveLength(5);
    expect(applyInfoBadgesModel(grid, 'cards')).toMatchObject({ badge_model: 'cards', mobile: { mode: 'carousel' } });
  });
});
