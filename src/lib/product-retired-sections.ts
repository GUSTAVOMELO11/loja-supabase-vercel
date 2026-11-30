import type { ProductCustomPage, ProductPages } from './product-custom-page';

/** Remoções expressas do lojista: rascunhos antigos não podem restaurar esses blocos. */
const RETIRED = [
  { storeId: 'eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8', productId: 'da81a655-c3f6-4270-a52a-5ea8c1bfc41a', sectionId: '4ad4115a-4f45-4b65-9c51-5dcc26827594' },
  { storeId: 'eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8', productId: 'ed92e59e-5e48-439f-b366-3a580cab81d1', sectionId: '4ca547a0-6e1a-4af8-8102-57ff3e27d611' },
] as const;

export function removeRetiredProductPage(page: ProductCustomPage, storeId: string, productId: string): ProductCustomPage {
  const retired = RETIRED.filter(item => item.storeId === storeId && item.productId === productId);
  if (!retired.length) return page;
  const sections = page.sections.filter(section => !retired.some(item => item.sectionId === section.id));
  return sections.length === page.sections.length ? page : { ...page, sections };
}

/** Preserva a ordem, a visibilidade e todos os demais dados do rascunho. */
export function removeRetiredProductSections(pages: ProductPages | undefined, storeId: string): ProductPages | undefined {
  if (!pages) return pages;
  let result = pages;
  for (const item of RETIRED) {
    const page = result[item.productId];
    if (storeId !== item.storeId || !page) continue;
    const cleaned = removeRetiredProductPage(page, storeId, item.productId);
    if (cleaned !== page) result = { ...result, [item.productId]: cleaned };
  }
  return result;
}
