import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ProductCustomSections } from '@/components/sn/ProductCustomSections';
import { productCustomPageSchema, sectionsAt } from './product-custom-page';
import { LLP20_RETIRED_BENEFITS_ID, LLP20_STARTER_ID, LLP20_TARGET, removeRetiredProductSections, prepareLlp20EditorPage, resolveLlp20ProductPage } from './llp20-product-page';

const product = {
  id: LLP20_TARGET.productId, slug: LLP20_TARGET.slug,
  media: [
    { type: 'image' as const, url: '/foto-real-1.webp' },
    { type: 'video' as const, url: '/nao-e-foto.mp4' },
    { type: 'image' as const, url: '/foto-real-2.webp' },
  ],
};
const resolve = () => resolveLlp20ProductPage(undefined, LLP20_TARGET.storeId, product)!;

describe('página aprovada da LLP 2.0', () => {
  it('applies only to the exact product and owning store, and reads its current photos', () => {
    expect(resolveLlp20ProductPage(undefined, 'outra-loja', product)).toBeNull();
    expect(resolveLlp20ProductPage(undefined, LLP20_TARGET.storeId, { ...product, id: 'outro-produto' })).toBeNull();
    expect(resolveLlp20ProductPage(undefined, LLP20_TARGET.storeId, { ...product, slug: 'outro-slug' })).toBeNull();
    const page = resolve();
    expect(productCustomPageSchema.parse(page)).toEqual(page);
    expect(page.sections.filter(s => s.image).map(s => s.image)).toEqual(['/foto-real-1.webp', '/foto-real-2.webp']);
    expect(resolveLlp20ProductPage(undefined, LLP20_TARGET.storeId, { ...product, media: [] })?.sections.some(s => s.image)).toBe(false);
  });

  it('keeps all approved content inside product details before the existing description, without extra purchase buttons', () => {
    const page = resolve();
    const before = sectionsAt(page, 'description_start');
    expect(before.map(s => s.id)).toEqual(['llp20-apresentacao', 'llp20-praticidade', 'llp20-beneficios', 'llp20-detalhes', 'llp20-caracteristicas', 'llp20-faq', 'llp20-fechamento']);
    expect(sectionsAt(page, 'before_description')).toEqual([]);
    expect(sectionsAt(page, 'after_description')).toEqual([]);
    const html = renderToStaticMarkup(<ProductCustomSections sections={before} area={page} />);
    expect(html).toContain('Menos louça na pia. Mais tempo para você.');
    expect(html).toContain('Formato compacto');
    expect(html).not.toContain('<button');
    expect(html).not.toContain('Adicionar ao carrinho');
    expect(html).not.toContain('Comprar agora');
  });

  it('leaves the FAQ blank and invisible until the merchant adds their own questions', () => {
    const faq = resolve().sections.find(s => s.type === 'faq')!;
    expect(faq.items).toEqual([]);
    expect(renderToStaticMarkup(<ProductCustomSections sections={[faq]} />)).not.toContain('Perguntas frequentes');
    const filled = { ...faq, items: [{ id: 'manual', title: 'Minha pergunta', text: 'Minha resposta' }] };
    const html = renderToStaticMarkup(<ProductCustomSections sections={[filled]} />);
    expect(html).toContain('Minha pergunta');
    expect(html).toContain('Minha resposta');
  });

  it('honors existing merchant edits, disabled pages and deliberate deletion instead of restoring the preset', () => {
    const edited = { mode: 'custom' as const, sections: [{ ...resolve().sections[0]!, title: 'Meu conteúdo' }] };
    const disabled = { mode: 'default' as const, sections: [] };
    const empty = { mode: 'custom' as const, sections: [] };
    for (const saved of [edited, disabled, empty]) {
      const pages = { [product.id]: saved };
      expect(resolveLlp20ProductPage(pages, LLP20_TARGET.storeId, product)).toBe(saved);
    }
    const unrelated = { mode: 'custom' as const, sections: [] };
    expect(resolveLlp20ProductPage({ 'other-product': unrelated }, LLP20_TARGET.storeId, product)?.sections).toHaveLength(7);
    const first = resolve();
    first.sections[0]!.title = 'Edição temporária';
    expect(resolve().sections[0]!.title).toBe('Menos louça na pia. Mais tempo para você.');
  });
});


describe('importação da entrega no rascunho existente', () => {
  const benefits = { id: 'beneficio-anterior', type: 'benefits' as const, anchor: 'after_info' as const, title: 'Benefícios', items: [{ id: 'meu-item', title: 'Texto que eu já tinha', text: 'Minha descrição' }] };

  it('adds the approved sections to a legacy benefits-only draft without deleting its content or changing other products', () => {
    const legacy = { mode: 'custom' as const, bg: '#ffffff', sections: [benefits] };
    const other = { mode: 'custom' as const, sections: [benefits] };
    const pages = { [product.id]: legacy, 'other-product': other };
    const result = prepareLlp20EditorPage(pages, LLP20_TARGET.storeId, product)!;
    expect(result.sections).toHaveLength(8);
    expect(result.sections.find(s => s.id === 'llp20-apresentacao')?.title).toBe('Menos louça na pia. Mais tempo para você.');
    expect(result.sections.at(-1)).toBe(benefits);
    expect(result.bg).toBe('#ffffff');
    expect(pages[product.id]).toBe(legacy);
    expect(legacy.sections).toEqual([benefits]);
    expect(pages['other-product']).toBe(other);
    expect(result.starter_id).toBe(LLP20_STARTER_ID);
    expect(productCustomPageSchema.parse(result)).toEqual(result);
    expect(prepareLlp20EditorPage({ ...pages, [product.id]: result }, LLP20_TARGET.storeId, product)).toBeNull();
  });

  it('does not restore approved content after the merchant removes it, or import into another store/product', () => {
    const saved = { mode: 'custom' as const, starter_id: LLP20_STARTER_ID, sections: [benefits] };
    expect(prepareLlp20EditorPage({ [product.id]: saved }, LLP20_TARGET.storeId, product)).toBeNull();
    expect(prepareLlp20EditorPage(undefined, 'outra-loja', product)).toBeNull();
    expect(prepareLlp20EditorPage(undefined, LLP20_TARGET.storeId, { ...product, id: 'outro-produto' })).toBeNull();
    expect(prepareLlp20EditorPage(undefined, LLP20_TARGET.storeId, { ...product, slug: 'outro-slug' })).toBeNull();
    for (const mode of ['default', 'custom'] as const) {
      expect(prepareLlp20EditorPage({ [product.id]: { mode, sections: [] } }, LLP20_TARGET.storeId, product)).toBeNull();
    }
    expect(prepareLlp20EditorPage({ [product.id]: { mode: 'default', sections: [benefits] } }, LLP20_TARGET.storeId, product)).toBeNull();
    // A edição salva pela versão anterior (sem marcador) também é respeitada.
    expect(prepareLlp20EditorPage({ [product.id]: { mode: 'custom', sections: [resolve().sections[0]!] } }, LLP20_TARGET.storeId, product)).toBeNull();
  });

  it('does not discard legacy content when the merge would exceed the section limit', () => {
    const sections = Array.from({ length: 24 }, (_, i) => ({ ...benefits, id: `anterior-${i}` }));
    expect(prepareLlp20EditorPage({ [product.id]: { mode: 'custom', sections } }, LLP20_TARGET.storeId, product)).toBeNull();
    expect(sections).toHaveLength(24);
  });
});


describe('posição de páginas LLP 2.0 já salvas', () => {
  it('moves old approved sections inside details without resetting edited content, hiding or order', () => {
    const initial = resolve();
    const legacy = { ...initial, sections: initial.sections.map(s => ({ ...s, anchor: (s.type === 'faq' || s.id === 'llp20-fechamento' ? 'after_description' : 'before_description') as 'after_description' | 'before_description' })) };
    legacy.sections[0]!.title = 'Título que eu editei';
    legacy.sections[1]!.hidden = true;
    const resolved = resolveLlp20ProductPage({ [product.id]: legacy }, LLP20_TARGET.storeId, product)!;
    expect(resolved.sections.every(s => s.anchor === 'description_start')).toBe(true);
    expect(resolved.sections.map(s => s.id)).toEqual(legacy.sections.map(s => s.id));
    expect(resolved.sections[0]!.title).toBe('Título que eu editei');
    expect(resolved.sections[1]!.hidden).toBe(true);
    expect(legacy.sections[0]!.anchor).toBe('before_description');
    expect(prepareLlp20EditorPage({ [product.id]: legacy }, LLP20_TARGET.storeId, product)).toEqual(resolved);
    expect(prepareLlp20EditorPage({ [product.id]: resolved }, LLP20_TARGET.storeId, product)).toBeNull();
  });

  it('preserves unrelated sections and deliberate custom placements, and does not apply the migration in another store', () => {
    const original = resolve().sections[0]!;
    const movedByMerchant = { ...original, anchor: 'after_purchase' as const };
    const unrelated = { ...original, id: 'meu-bloco', anchor: 'before_description' as const };
    const saved = { mode: 'custom' as const, sections: [movedByMerchant, unrelated] };
    expect(resolveLlp20ProductPage({ [product.id]: saved }, LLP20_TARGET.storeId, product)).toBe(saved);
    const old = { mode: 'custom' as const, sections: [{ ...original, anchor: 'before_description' as const }] };
    expect(resolveLlp20ProductPage({ [product.id]: old }, 'outra-loja', product)).toBe(old);
  });
});


describe('remoção definitiva do bloco antigo de benefícios de teste', () => {
  const retired = { ...resolve().sections[2]!, id: LLP20_RETIRED_BENEFITS_ID, title: 'Benefícios', items: [{ id: 'test-lock', icon: 'lock', title: 'asASadsad', text: 'sdfcsdfsdf' }, { id: 'test-percent', icon: 'percent', title: 'dfsdFSDF', text: 'SDFSDFSDFSDF' }] };

  it('removes the exact retired section from published content and drafts while retaining the real product benefits', () => {
    const approved = resolve();
    const saved = { ...approved, sections: [...approved.sections, retired] };
    const pages = { [product.id]: saved };
    const live = resolveLlp20ProductPage(pages, LLP20_TARGET.storeId, product)!;
    expect(live.sections).toHaveLength(7);
    expect(live.sections.find(s => s.id === 'llp20-beneficios')).toEqual(approved.sections[2]);
    expect(live.sections.some(s => s.id === LLP20_RETIRED_BENEFITS_ID)).toBe(false);
    const html = renderToStaticMarkup(<ProductCustomSections sections={live.sections} />);
    expect(html).not.toContain('asASadsad');
    expect(html).not.toContain('dfsdFSDF');
    expect(html).toContain('Formato compacto');
    const draft = prepareLlp20EditorPage(pages, LLP20_TARGET.storeId, product)!;
    expect(draft.sections).toEqual(live.sections);
    expect(prepareLlp20EditorPage({ [product.id]: draft }, LLP20_TARGET.storeId, product)).toBeNull();
    expect(saved.sections).toHaveLength(8);
  });

  it('cleans stale publications without deleting the same section identifier from another product or store', () => {
    const page = { mode: 'custom' as const, sections: [retired] };
    const other = '00000000-0000-4000-8000-000000000001';
    const pages = { [product.id]: page, [other]: page };
    const cleaned = removeRetiredProductSections(pages, LLP20_TARGET.storeId)!;
    expect(cleaned[product.id]?.sections).toEqual([]);
    expect(cleaned[other]).toBe(page);
    expect(removeRetiredProductSections(pages, 'outra-loja')).toBe(pages);
    expect(removeRetiredProductSections(cleaned, LLP20_TARGET.storeId)).toBe(cleaned);
    expect(resolveLlp20ProductPage(pages, 'outra-loja', product)).toBe(page);
    expect(resolveLlp20ProductPage(pages, LLP20_TARGET.storeId, { ...product, id: other })).toBe(page);
  });
});
