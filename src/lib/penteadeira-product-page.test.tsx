import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { ProductDetails } from '@/components/sn/ProductDetails';
import { ProductCustomSections } from '@/components/sn/ProductCustomSections';
import { createPenteadeiraPage, PENTEADEIRA_TARGET, preparePenteadeiraEditorPage } from './penteadeira-product-page';
import { productCustomPageSchema, type ProductPages } from './product-custom-page';
import { prepareProductDetailsStarter, resolveProductDetailsStarter } from './product-details-starters';

const product = { id: PENTEADEIRA_TARGET.productId, slug: PENTEADEIRA_TARGET.slug, media: [] };

describe('penteadeira aprovada dentro dos detalhes', () => {
  it('preserves every editable field through publication validation and only uses site media paths', () => {
    const page = createPenteadeiraPage();
    expect(productCustomPageSchema.parse(page)).toEqual(page);
    expect(page.sections).toHaveLength(9);
    expect(page.sections.every(s => s.anchor === 'description_start')).toBe(true);
    expect(page.sections.find(s => s.id === 'penteadeira-duas-formas-de-usar')?.editorial?.media?.[0]?.title).toBe('Tampo fechado\npara usar como mesa');
    expect(page.sections.flatMap(s => s.editorial?.facts ?? []).map(f => f.text)).toContain('44,5 cm');
    const unsafe = createPenteadeiraPage();
    unsafe.sections.find(s => s.editorial?.media)?.editorial!.media!.push({ id: 'unsafe', url: 'javascript:alert(1)' });
    expect(productCustomPageSchema.safeParse(unsafe).success).toBe(false);
  });

  it('places the eight photos and expanded answers below the existing details heading without extra buttons or links', () => {
    const page = createPenteadeiraPage();
    const { container } = render(<ProductDetails product={{ catalog: { description_html: '<p>Texto antigo preservado</p>' }, description: [] }} sections={page.sections} area={page} />);
    const details = container.querySelector('[data-product-details]')!;
    const heading = within(details as HTMLElement).getByRole('button', { name: 'Detalhes do produto' });
    const area = details.querySelector('[data-custom-area]')!;
    expect(heading).toHaveAttribute('aria-expanded', 'true');
    expect(heading.compareDocumentPosition(area) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(area.querySelectorAll('[data-custom-section]')).toHaveLength(9);
    expect(area.querySelectorAll('img')).toHaveLength(8);
    expect(area.querySelectorAll('button,a,form,[role="button"]')).toHaveLength(0);
    expect(area.querySelectorAll('[data-benefit-card]')).toHaveLength(4);
    expect(area.querySelectorAll('svg')).toHaveLength(6);
    expect(screen.getByText('Não. O produto é enviado desmontado, em um volume. A montagem é feita com minifix e parafusos.')).toBeVisible();
    expect(area.compareDocumentPosition(screen.getByText('Texto antigo preservado')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(area.textContent).not.toMatch(/frete grátis|iluminação|comprar agora/i);
  });

  it('keeps edited and deleted sections, disabled pages and other store products unchanged', () => {
    const page = createPenteadeiraPage();
    page.sections.shift();
    page.sections[0]!.title = 'Título alterado pelo lojista';
    page.sections[0]!.hidden = true;
    const pages: ProductPages = { [product.id]: page };
    expect(prepareProductDetailsStarter(pages, PENTEADEIRA_TARGET.storeId, product)).toBeNull();
    expect(resolveProductDetailsStarter(pages, PENTEADEIRA_TARGET.storeId, product)).toBe(page);
    page.sections = [];
    expect(preparePenteadeiraEditorPage(pages, PENTEADEIRA_TARGET.storeId, product)).toBeNull();
    page.mode = 'default';
    expect(preparePenteadeiraEditorPage(pages, PENTEADEIRA_TARGET.storeId, product)).toBeNull();
    expect(preparePenteadeiraEditorPage({}, 'outra-loja', product)).toBeNull();
    expect(preparePenteadeiraEditorPage({}, PENTEADEIRA_TARGET.storeId, { ...product, id: 'outro-produto' })).toBeNull();
    expect(preparePenteadeiraEditorPage({}, PENTEADEIRA_TARGET.storeId, { ...product, slug: 'outro-produto' })).toBeNull();
    expect(resolveProductDetailsStarter({}, PENTEADEIRA_TARGET.storeId, product)).toBeNull();
    const imported = prepareProductDetailsStarter({}, PENTEADEIRA_TARGET.storeId, product)!;
    expect(imported.sections).toHaveLength(9);
    imported.sections.pop();
    expect(createPenteadeiraPage().sections).toHaveLength(9);
  });

  it('does not resurrect the main photo after the merchant hides a photo composition', () => {
    const section = createPenteadeiraPage().sections.find(s => s.editorial?.media)!;
    section.image = '/old-main.webp';
    section.editorial!.media!.forEach(item => item.hidden = true);
    const { container } = render(<ProductCustomSections sections={[section]} />);
    expect(container.querySelectorAll('img')).toHaveLength(0);
    expect(screen.getByRole('heading', { name: /também pode ser sua mesa/ })).toBeInTheDocument();
  });

  it('escapes merchant text and captions instead of interpreting HTML', () => {
    const section = createPenteadeiraPage().sections.find(s => s.editorial?.media)!;
    section.title = '<script>window.test = true</script>';
    section.editorial!.media![0]!.title = '<img src=x onerror=alert(1)>';
    const { container } = render(<ProductCustomSections sections={[section]} />);
    expect(container.querySelectorAll('script')).toHaveLength(0);
    expect(container.querySelectorAll('img')).toHaveLength(2);
    expect(screen.getByText('<img src=x onerror=alert(1)>')).toBeInTheDocument();
  });
});
