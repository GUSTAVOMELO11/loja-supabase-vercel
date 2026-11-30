import { describe, expect, it } from 'vitest';
import { collectionFiltersSchema, collectionPriceCents, filterCollectionProducts, initialCollectionFilters, resolveCollectionFilters } from './collection-filters';

const products = [
  { id: 'a', title: 'Água', price: 146, previous_price: 280, created_at: '2026-01-01' },
  { id: 'b', title: 'Câmera 10', price: 99.9, previous_price: 300, created_at: '2026-03-01' },
  { id: 'c', title: 'Câmera 2', price: 189, previous_price: 429.9, created_at: '2026-02-01' },
  { id: 'd', title: 'Mesa', price: 99.9, previous_price: 200 },
];
describe('collection filtering', () => {
  it('uses inclusive current-price bounds in cents and keeps catalog data untouched', () => {
    const source = structuredClone(products);
    expect(filterCollectionProducts(products, { sort: 'price-desc', min: 9990, max: 14600 }).map(p => p.id)).toEqual(['a', 'b', 'd']);
    expect(products).toEqual(source);
    expect(filterCollectionProducts(products, { sort: 'collection', min: 14601, max: 18899 })).toEqual([]);
    expect(filterCollectionProducts(products, initialCollectionFilters('collection')).map(p => p.id)).toEqual(['a', 'b', 'c', 'd']);
  });
  it('sorts the complete results by numeric price, real date or Portuguese title with stable ties', () => {
    expect(filterCollectionProducts(products, initialCollectionFilters('price-asc')).map(p => p.id)).toEqual(['b', 'd', 'a', 'c']);
    expect(filterCollectionProducts(products, initialCollectionFilters('price-desc')).map(p => p.id)).toEqual(['c', 'a', 'b', 'd']);
    expect(filterCollectionProducts(products, initialCollectionFilters('recent')).map(p => p.id)).toEqual(['b', 'c', 'a', 'd']);
    expect(filterCollectionProducts(products, initialCollectionFilters('name-asc')).map(p => p.id)).toEqual(['a', 'c', 'b', 'd']);
    expect(filterCollectionProducts(products, initialCollectionFilters('name-desc')).map(p => p.id)).toEqual(['d', 'b', 'c', 'a']);
  });
  it('accepts Brazilian amounts, decimal dots and zero, rejecting invalid or unsafe prices', () => {
    for (const [value, cents] of [['', null], ['0', 0], ['R$ 1.234,56', 123456], ['1.234', 123400], ['99,90', 9990], ['99.90', 9990]] as const) expect(collectionPriceCents(value)).toBe(cents);
    for (const value of ['-1', 'abc', '12,345', '1.23,45', 'Infinity', '9007199254740992']) expect(collectionPriceCents(value)).toBeNaN();
  });
  it('activates only the requested store by default and preserves explicit off and zero corners', () => {
    const id = 'eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8';
    expect(resolveCollectionFilters(undefined, id)).toMatchObject({ enabled: true, button_bg: '#b35309', border: '#e4d9bc' });
    expect(resolveCollectionFilters(undefined, 'another').enabled).toBe(false);
    expect(resolveCollectionFilters({ enabled: false, radius: 0, button_radius: 0, title: 'Meu filtro' }, id)).toMatchObject({ enabled: false, radius: 0, button_radius: 0, title: 'Meu filtro' });
    expect(collectionFiltersSchema.safeParse({ enabled: true, show_sort: false, show_price: false }).success).toBe(false);
    expect(collectionFiltersSchema.safeParse({ enabled: false, show_sort: false, show_price: false }).success).toBe(true);
    expect(collectionFiltersSchema.safeParse({ button_bg: 'url(example)' }).success).toBe(false);
  });
});
