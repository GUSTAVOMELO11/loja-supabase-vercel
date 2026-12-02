import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ProductDetails } from './ProductDetails';
import { LLP20_TARGET, resolveLlp20ProductPage } from '@/lib/llp20-product-page';
import { sectionsAt } from '@/lib/product-custom-page';

const page = resolveLlp20ProductPage(undefined, LLP20_TARGET.storeId, { id: LLP20_TARGET.productId, slug: LLP20_TARGET.slug, media: [] })!;
const sections = sectionsAt(page, 'description_start');
const oldHtml = '<h3>Descrição que já existia</h3><p>Características originais preservadas.</p>';

describe('conteúdo dentro de Detalhes do produto', () => {
  it('puts the approved content and the previous description in the same collapsible area, in that order', () => {
    const { container } = render(<ProductDetails product={{ catalog: { description_html: oldHtml }, description: [] }} sections={sections} area={page} />);
    const details = container.querySelector('[data-product-details]')!;
    const description = details.querySelector('[data-product-description]')!;
    const intro = screen.getByRole('heading', { name: 'Menos louça na pia. Mais tempo para você.' });
    const closing = screen.getByRole('heading', { name: 'Mais praticidade para sua rotina.' });
    expect(details.contains(intro)).toBe(true);
    expect(closing.compareDocumentPosition(description) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(description.innerHTML).toBe(oldHtml);
    expect(screen.queryByRole('heading', { name: 'Perguntas frequentes' })).toBeNull();
    expect(screen.getAllByRole('button')).toHaveLength(1);
    const toggle = screen.getByRole('button', { name: 'Detalhes do produto' });
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('heading', { name: 'Menos louça na pia. Mais tempo para você.' })).toBeNull();
    expect(screen.queryByText('Características originais preservadas.')).toBeNull();
    fireEvent.click(toggle);
    expect(screen.getByText('Características originais preservadas.')).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { name: 'Menos louça na pia. Mais tempo para você.' })).toHaveLength(1);
  });

  it('keeps normal product descriptions unchanged when no custom sections are present', () => {
    const { container } = render(<ProductDetails product={{ catalog: { description_html: oldHtml }, description: [] }} />);
    expect(container.querySelector('[data-custom-section]')).toBeNull();
    expect(container.querySelector('[data-product-description]')?.innerHTML).toBe(oldHtml);
  });
  it('retains selected heading levels and explicit formatting next to unchanged paragraphs and media', () => {
    const html = '<p>Texto anterior</p><h1 data-rich-heading="true">Título 1</h1><h2 data-rich-heading="true">Título 2</h2><h3 data-rich-heading="true">Título 3</h3><p><img src="/foto.webp"></p><p>Texto posterior</p>';
    const { container } = render(<ProductDetails product={{ catalog: { description_html: html }, description: [] }} />);
    expect(container.querySelector('[data-product-description]')!.innerHTML).toBe(html);
    expect(screen.getByRole('heading', { name: 'Título 1', level: 1 })).toHaveAttribute('data-rich-heading', 'true');
    expect(screen.getByRole('heading', { name: 'Título 2', level: 2 })).toHaveAttribute('data-rich-heading', 'true');
    expect(screen.getByRole('heading', { name: 'Título 3', level: 3 })).toHaveAttribute('data-rich-heading', 'true');
  });

  it('supports the original structured blocks and sanitizes rich HTML as before', () => {
    const { rerender, container } = render(<ProductDetails product={{ description: [{ type: 'paragraph', text: 'Descrição em blocos' }] }} sections={sections} />);
    expect(screen.getByText('Descrição em blocos')).toBeInTheDocument();
    rerender(<ProductDetails product={{ catalog: { description_html: '<p onclick="alert(1)">Descrição segura</p><script>alert(1)</script>' }, description: [] }} sections={sections} />);
    expect(screen.getByText('Descrição segura')).toBeInTheDocument();
    expect(container.querySelector('script, [onclick]')).toBeNull();
  });

  it('keeps the Details accordion available for custom content even if the old description is empty', () => {
    render(<ProductDetails product={{ description: [] }} sections={sections} />);
    expect(screen.getByRole('button', { name: 'Detalhes do produto' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Menos louça na pia. Mais tempo para você.' })).toBeInTheDocument();
  });
});
