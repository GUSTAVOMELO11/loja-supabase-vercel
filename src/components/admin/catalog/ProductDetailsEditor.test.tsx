import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { ProductDetailsEditor } from './ProductDetailsEditor';
import { ProductCustomPagePanel, type CustomPageBridge } from './ProductCustomPagePanel';
import { LLP20_TARGET } from '@/lib/llp20-product-page';
import { PETIT_TARGET } from '@/lib/petit-product-page';
import { PENTEADEIRA_TARGET } from '@/lib/penteadeira-product-page';
import { resolveProductDetailsStarter } from '@/lib/product-details-starters';
import { normalizeProductDetailsPage, setProductPage, type ProductPages } from '@/lib/product-custom-page';

vi.mock('@tanstack/react-start', () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock('@/lib/review-purchase.functions', () => ({ verifyReviewPurchase: vi.fn() }));

const textChanged = vi.fn();
const published = vi.fn();
function Harness({ petit = false, penteadeira = false }: { petit?: boolean; penteadeira?: boolean }) {
  const [pages, setPages] = useState<ProductPages>(petit ? { [PETIT_TARGET.productId]: { mode: 'custom', sections: [{ id: 'beneficio-cadastrado', type: 'benefits', anchor: 'description_start', items: [{ id: 'beneficio', title: 'Meu benefício cadastrado' }] }] } } : {});
  const [selected, select] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [productId, setProductId] = useState<string>(penteadeira ? PENTEADEIRA_TARGET.productId : petit ? PETIT_TARGET.productId : LLP20_TARGET.productId);
  const [revision, reopen] = useState(0);
  const [value, setValue] = useState('<h3>Texto original cadastrado</h3><p>Especificações originais.</p>');
  const slug = productId === PENTEADEIRA_TARGET.productId ? PENTEADEIRA_TARGET.slug : productId === PETIT_TARGET.productId ? PETIT_TARGET.slug : productId === LLP20_TARGET.productId ? LLP20_TARGET.slug : 'outro-produto';
  const product = { id: productId, slug, media: [{ type: 'image' as const, url: '/foto-do-produto.webp' }] };
  const page = normalizeProductDetailsPage(resolveProductDetailsStarter(pages, LLP20_TARGET.storeId, product));
  const bridge: CustomPageBridge = { pages, setPages, draftStore: { id: LLP20_TARGET.storeId } as never, dirty: true, savedAt: null, publishing: false, onPublish: published, onPreviewInEditor: vi.fn() };
  return <>
    <aside id="catalog-product-sections-slot" />
    <button onClick={() => { setProductId('outro-produto'); select(null); setValue('<p>Texto do outro produto</p>'); }}>Trocar produto</button>
    <button onClick={() => reopen(revision + 1)}>Reabrir detalhes</button>
    <ProductDetailsEditor page={page} value={value} onChange={html => { textChanged(html); setValue(html); }} onPageChange={next => setPages(setProductPage(pages, productId, next))} selectedId={selected} onSelect={select} onAdd={() => setPickerOpen(true)} storeId={LLP20_TARGET.storeId} productId={productId} upload={vi.fn()} bridge={bridge} />
    <ProductCustomPagePanel key={`${productId}:${revision}`} bridge={bridge} productId={productId} productSlug={slug} productName={slug} productMedia={product.media} upload={vi.fn()} embedded inlineEditor={{ selectedId: selected, select, pickerOpen, setPickerOpen }} />
  </>;
}

describe('campo central Detalhes do produto', () => {
  it('imports the approved Penteadeira into the central field and retains its ordered edits without publishing', () => {
    published.mockClear();
    render(<Harness penteadeira />);
    const editor = screen.getByRole('group', { name: 'Editor de Detalhes do produto' });
    expect(editor.querySelectorAll('[data-details-editor-section]')).toHaveLength(9);
    expect(within(editor).getByRole('heading', { name: 'Seu cantinho de beleza, com tudo no lugar.' })).toBeInTheDocument();
    const block = editor.querySelector('[data-details-editor-section="penteadeira-encerramento"]') as HTMLElement;
    fireEvent.click(within(block).getByRole('button', { name: 'Subir seção' }));
    expect(editor.querySelectorAll('[data-details-editor-section]')[7]).toBe(block);
    fireEvent.click(within(block).getByRole('button', { name: 'Ocultar seção' }));
    fireEvent.click(screen.getByRole('button', { name: 'Reabrir detalhes' }));
    expect(editor.querySelectorAll('[data-details-editor-section]')).toHaveLength(9);
    expect(within(block).getByText('Oculta na loja')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Texto existente de Detalhes do produto' }).innerHTML).not.toContain('Seu cantinho');
    expect(published).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Trocar produto' }));
    expect(editor.querySelectorAll('[data-details-editor-section]')).toHaveLength(0);
  }, 15000);
  it('imports the Petit landing once into the central field without mixing HTML, publishing or changing the next product', () => {
    render(<Harness petit />);
    const editor = screen.getByRole('group', { name: 'Editor de Detalhes do produto' });
    const blocks = () => editor.querySelectorAll('[data-details-editor-section]');
    expect(blocks()).toHaveLength(7);
    expect(within(editor).getByRole('heading', { name: 'Pequenas lavagens. Mais praticidade.' })).toBeInTheDocument();
    expect(within(editor).getByText('Meu benefício cadastrado')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Reabrir detalhes' }));
    expect(blocks()).toHaveLength(7);
    const text = screen.getByRole('textbox', { name: 'Texto existente de Detalhes do produto' });
    expect(text.innerHTML).toContain('Texto original cadastrado');
    expect(text.innerHTML).not.toContain('Pequenas lavagens.');
    expect(published).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Trocar produto' }));
    expect(blocks()).toHaveLength(0);
    expect(editor.textContent).not.toContain('Pequenas lavagens.');
  });

  it('displays the actual approved sections in the rich text field above the original text, without copying them into HTML', () => {
    render(<Harness />);
    const editor = screen.getByRole('group', { name: 'Editor de Detalhes do produto' });
    const frame = editor.querySelector('[data-rich-text-editor]')!;
    expect(within(frame as HTMLElement).getByRole('heading', { name: 'Menos louça na pia. Mais tempo para você.' })).toBeInTheDocument();
    expect(frame.querySelectorAll('[data-details-editor-section]')).toHaveLength(7);
    expect(frame.querySelector('img')).toHaveAttribute('src', '/foto-do-produto.webp');
    const text = screen.getByRole('textbox', { name: 'Texto existente de Detalhes do produto' });
    expect(text.innerHTML).toContain('Texto original cadastrado');
    expect(text.innerHTML).not.toContain('Menos louça');
    expect(frame.querySelector('[data-details-editor-sections]')!.compareDocumentPosition(text) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    text.innerHTML = '<p>Minha alteração no texto antigo</p>';
    fireEvent.input(text);
    expect(textChanged).toHaveBeenLastCalledWith('<p>Minha alteração no texto antigo</p>');
    expect(frame.querySelectorAll('[data-details-editor-section]')).toHaveLength(7);
    fireEvent.click(screen.getByRole('button', { name: 'Ver ou editar HTML' }));
    const html = screen.getByRole('textbox', { name: 'HTML do texto existente de Detalhes do produto' });
    expect(html).toHaveValue('<p>Minha alteração no texto antigo</p>');
    expect(frame.querySelectorAll('[data-details-editor-section]')).toHaveLength(7);
    fireEvent.change(html, { target: { value: '<p>Texto antigo editado em HTML</p>' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ver ou editar HTML' }));
    expect(screen.getByRole('textbox', { name: 'Texto existente de Detalhes do produto' }).innerHTML).toBe('<p>Texto antigo editado em HTML</p>');
    expect(frame.querySelectorAll('[data-details-editor-section]')).toHaveLength(7);
    expect(published).not.toHaveBeenCalled();
  });

  it('edits a section from the sidebar inside the central field, keeps hidden sections editable and updates their preview', () => {
    render(<Harness />);
    const sidebar = document.getElementById('catalog-product-sections-slot')!;
    fireEvent.click(within(sidebar.querySelector('[data-product-section="llp20-praticidade"]') as HTMLElement).getByRole('button', { name: 'Editar Imagem com texto' }));
    const block = document.querySelector('[data-details-editor-section="llp20-praticidade"]') as HTMLElement;
    expect(block).toContainElement(screen.getByLabelText('Título'));
    fireEvent.change(within(block).getByLabelText('Título'), { target: { value: 'Título editado no campo central' } });
    expect(within(block).getByRole('heading', { name: 'Título editado no campo central' })).toBeInTheDocument();
    expect(within(sidebar).getByText('Título editado no campo central')).toBeInTheDocument();
    fireEvent.click(within(block).getByRole('button', { name: 'Ocultar seção' }));
    expect(within(block).getByText('Oculta na loja')).toBeInTheDocument();
    expect(within(block).getByRole('heading', { name: 'Título editado no campo central' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Texto existente de Detalhes do produto' }).textContent).toContain('Texto original cadastrado');
    expect(published).not.toHaveBeenCalled();
  });

  it('removes a section from the draft and both editors without publishing other pending changes', () => {
    const confirmation = vi.spyOn(window, 'confirm').mockReturnValue(true);
    render(<Harness />);
    const editor = screen.getByRole('group', { name: 'Editor de Detalhes do produto' });
    const block = editor.querySelector('[data-details-editor-section="llp20-praticidade"]') as HTMLElement;
    fireEvent.click(within(block).getByRole('button', { name: 'Excluir seção' }));
    expect(editor.querySelectorAll('[data-details-editor-section]')).toHaveLength(6);
    expect(document.querySelector('[data-product-section="llp20-praticidade"]')).toBeNull();
    expect(editor.querySelector('[data-details-editor-section="llp20-praticidade"]')).toBeNull();
    expect(screen.getByRole('textbox', { name: 'Texto existente de Detalhes do produto' })).toHaveTextContent('Texto original cadastrado');
    expect(published).not.toHaveBeenCalled();
    confirmation.mockRestore();
  });

  it('adds to the field in list order, lets the merchant reorder there, and isolates the next product', () => {
    render(<Harness />);
    const editor = screen.getByRole('group', { name: 'Editor de Detalhes do produto' });
    fireEvent.click(within(editor).getByRole('button', { name: 'Adicionar seção em Detalhes do produto' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByText('Imagem com texto', { exact: true }));
    expect(editor.querySelectorAll('[data-details-editor-section]')).toHaveLength(8);
    const block = editor.querySelectorAll('[data-details-editor-section]')[7] as HTMLElement;
    fireEvent.change(within(block).getByLabelText('Título'), { target: { value: 'Nova seção no campo' } });
    expect(within(block).getByRole('heading', { name: 'Nova seção no campo' })).toBeInTheDocument();
    fireEvent.click(within(block).getByRole('button', { name: 'Subir seção' }));
    expect(editor.querySelectorAll('[data-details-editor-section]')[6]).toBe(block);
    fireEvent.click(screen.getByRole('button', { name: 'Trocar produto' }));
    expect(editor.querySelectorAll('[data-details-editor-section]')).toHaveLength(0);
    expect(editor.textContent).not.toContain('Menos louça na pia');
    expect(screen.getByRole('textbox', { name: 'Texto existente de Detalhes do produto' })).toHaveTextContent('Texto do outro produto');
  });
});
