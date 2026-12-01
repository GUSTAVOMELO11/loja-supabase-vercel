import { describe, expect, it } from 'vitest';
import { collectionPageSection } from './collection-page';
import { createHomeSection, sectionProducts } from './home-sections';

const first = { id: 'first', title: 'Primeira', enabled: true, product_ids: ['a', 'b', 'c'] };
const second = { id: 'second', title: 'Segunda', enabled: true, product_ids: ['x'] };
describe('collection pages linked to home', () => {
  it('reads the current matching home design and leaves another collection independent', () => {
    const a = { ...createHomeSection('featured-collection', 'a'), collection_id: first.id, card_model: 'model4' as const, card_style: { radius: 3, button_color: '#b35309' }, section_bg: '#fdfbf7' };
    const b = { ...createHomeSection('featured-collection', 'b'), collection_id: second.id, card_model: 'model4' as const };
    const home = { sections: [a, b], section_order: ['b', 'a'] };
    expect(collectionPageSection(home, first)).toMatchObject({ id: 'a', card_model: 'model4', section_bg: '#fdfbf7', card_style: a.card_style });
    const edited = { ...home, sections: [{ ...a, section_bg: '#f3e9da', card_style: { radius: 19, button_color: '#944507' }, mobile: { ...a.mobile, mode: 'carousel' as const, columns: 1 } }, b] };
    expect(collectionPageSection(edited, first)).toMatchObject({ section_bg: '#f3e9da', card_style: { radius: 19, button_color: '#944507' }, mobile: { mode: 'grid', columns: 1 } });
    expect(collectionPageSection(edited, second)?.card_model).toBe('model4');
    expect(a.card_style.radius).toBe(3);
  });
  it('defaults the full page to vertical rows and preserves a per-collection carousel choice without changing home', () => {
    const section = { ...createHomeSection('featured-collection', 'a'), collection_id: first.id, mobile: { ...createHomeSection('featured-collection').mobile, mode: 'carousel' as const, columns: 2 } };
    const home = { sections: [section] };
    expect(collectionPageSection(home, first)?.mobile).toMatchObject({ mode: 'grid', columns: 2 });
    expect(collectionPageSection(home, { ...first, page_layout: 'carousel' })?.desktop.mode).toBe('carousel');
    expect(collectionPageSection(home, { ...first, page_layout: 'grid' })?.mobile.mode).toBe('grid');
    expect(section.mobile.mode).toBe('carousel');
    expect(collectionPageSection({}, { ...first, page_layout: 'carousel' })?.mobile.mode).toBe('carousel');
  });
  it('keeps all products in catalog order on the complete page while preserving the home limit', () => {
    const section = { ...createHomeSection('featured-collection', 'a'), collection_id: first.id, product_limit: 1, mobile: { ...createHomeSection('featured-collection').mobile, columns: 1, rows: 1 } };
    const products = [{ id: 'x' }, { id: 'c' }, { id: 'b' }, { id: 'a' }];
    const linked = collectionPageSection({ sections: [section] }, first)!;
    expect(sectionProducts(linked, [first, second], products, 'mobile', true).map(p => p.id)).toEqual(['a', 'b', 'c']);
    expect(sectionProducts(section, [first, second], products, 'mobile').map(p => p.id)).toEqual(['a']);
    const fallback = collectionPageSection({ sections: [section] }, second)!;
    expect(fallback.collection_id).toBe(second.id);
    expect(fallback.title).toBe(second.title);
    expect(sectionProducts(fallback, [first, second], products, 'mobile', true).map(p => p.id)).toEqual(['x']);
  });
  it('retains the owning style when its home section is hidden and keeps unconfigured stores on their legacy layout', () => {
    const own = { ...createHomeSection('featured-collection', 'own'), collection_id: first.id, enabled: false, card_model: 'model4' as const };
    const other = { ...createHomeSection('featured-collection', 'other'), collection_id: second.id, card_model: 'model4' as const };
    expect(collectionPageSection({ sections: [other, own] }, first)).toMatchObject({ id: 'own', enabled: true, card_model: 'model4' });
    expect(collectionPageSection({ sections: [other, own], deleted_sections: ['own'] }, first)?.id).toBe('other');
    expect(collectionPageSection({}, first)).toBeUndefined();
  });
});
