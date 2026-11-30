import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ProductDetails } from '@/components/sn/ProductDetails';
import { PETIT_STARTER_ID, PETIT_TARGET } from './petit-product-page';
import { prepareProductDetailsStarter, resolveProductDetailsStarter } from './product-details-starters';
import { createCustomSection, moveProductSection, normalizeProductDetailsPage, productCustomPageSchema, sectionsAt, type ProductCustomPage } from './product-custom-page';
import { removeRetiredProductSections } from './product-retired-sections';

const removedId = '4ca547a0-6e1a-4af8-8102-57ff3e27d611';
const product = { id: PETIT_TARGET.productId, slug: PETIT_TARGET.slug, media: [] };
const first = { ...createCustomSection('highlight'), id: 'first', title: 'Primeira apresentação' };
const second = { ...createCustomSection('highlight'), id: 'second', title: 'Segunda apresentação' };
const removed = { ...createCustomSection('reviews'), id: removedId, title: 'AVALIAÇÕES DE CLIENTES', items: [{ id: 'old-review', name: 'Cliente', text: 'Depoimento removido', rating: 5 }] };
const original: ProductCustomPage = { mode: 'custom', starter_id: PETIT_STARTER_ID, sections: [first, removed, second] };
const render = (page: ProductCustomPage) => renderToStaticMarkup(<ProductDetails product={{ catalog: { description_html: '<p>Texto original</p>' }, description: [] } as never} sections={sectionsAt(page, 'description_start')} area={page} />);

describe('ordem e remoção das seções da Petit', () => {
  it('cleans the removed review from old editor drafts and storefront resolution without recreating content', () => {
    const pages = { [product.id]: original };
    const editor = prepareProductDetailsStarter(pages, PETIT_TARGET.storeId, product)!;
    const storefront = resolveProductDetailsStarter(pages, PETIT_TARGET.storeId, product)!;
    expect(editor).toEqual(storefront);
    expect(editor.sections.map(s => s.id)).toEqual(['first', 'second']);
    expect(editor.starter_id).toBe(PETIT_STARTER_ID);
    expect(render(editor)).not.toContain('Depoimento removido');
    expect(prepareProductDetailsStarter({ [product.id]: editor }, PETIT_TARGET.storeId, product)).toBeNull();
    expect(original.sections).toHaveLength(3);
  });

  it('renders the same edited list after reordering, hiding, deleting and validating a publication', () => {
    let page = normalizeProductDetailsPage(resolveProductDetailsStarter({ [product.id]: original }, PETIT_TARGET.storeId, product))!;
    page = { ...page, sections: moveProductSection(page.sections, 'second', -1) };
    page.sections[0] = { ...page.sections[0]!, title: 'Título editado pelo lojista' };
    const saved = productCustomPageSchema.parse(page);
    const html = render(saved);
    expect(html.indexOf('Título editado pelo lojista')).toBeLessThan(html.indexOf('Primeira apresentação'));
    expect(html.indexOf('Primeira apresentação')).toBeLessThan(html.indexOf('Texto original'));
    const hidden = productCustomPageSchema.parse({ ...saved, sections: saved.sections.map(s => s.id === 'first' ? { ...s, hidden: true } : s) });
    expect(render(hidden)).not.toContain('Primeira apresentação');
    const empty = productCustomPageSchema.parse({ ...hidden, sections: [] });
    expect(resolveProductDetailsStarter({ [product.id]: empty }, PETIT_TARGET.storeId, product)).toBe(empty);
    expect(render(empty)).not.toContain('Título editado pelo lojista');
    expect(render(empty)).toContain('Texto original');
  });

  it('keeps other products, stores and newly added review sections editable', () => {
    const newReview = { ...removed, id: 'nova-secao-de-avaliacoes' };
    const page = { ...original, sections: [second, newReview, removed, first] };
    const pages = { [product.id]: page, 'another-product': original };
    const cleaned = removeRetiredProductSections(pages, PETIT_TARGET.storeId)!;
    expect(cleaned[product.id]!.sections.map(s => s.id)).toEqual(['second', 'nova-secao-de-avaliacoes', 'first']);
    expect(cleaned['another-product']).toBe(original);
    expect(removeRetiredProductSections(pages, 'another-store')).toBe(pages);
    expect(removeRetiredProductSections(cleaned, PETIT_TARGET.storeId)).toBe(cleaned);
  });
});
