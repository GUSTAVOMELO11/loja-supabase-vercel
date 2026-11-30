import { LLP20_STARTER_ID, LLP20_TARGET } from '@/lib/llp20-product-page';
import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { ProductCustomPagePanel, type CustomPageBridge } from './ProductCustomPagePanel';
import { createCustomSection, CUSTOM_TYPES, TYPE_INFO, type ProductPages } from '@/lib/product-custom-page';

vi.mock('@tanstack/react-start', () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock('@/lib/review-purchase.functions', () => ({ verifyReviewPurchase: vi.fn() }));
const saved = vi.fn();
const publish = vi.fn();
const editDescription = vi.fn();

function Harness({ initial = {}, target = false }: { initial?: ProductPages; target?: boolean }) {
  const [pages, setPages] = useState(initial);
  const [id, setId] = useState<string>(target ? LLP20_TARGET.productId : 'product-1');
  const bridge: CustomPageBridge = {
    pages, setPages: next => { saved(next); setPages(next); }, draftStore: { id: target ? LLP20_TARGET.storeId : 'store-1' } as never,
    dirty: true, savedAt: null, publishing: false, onPublish: publish, onPreviewInEditor: vi.fn(),
  };
  return <><aside id="catalog-product-sections-slot" /><button onClick={() => setId(id === 'product-2' ? (target ? LLP20_TARGET.productId : 'product-1') : 'product-2')}>Trocar produto</button>
    <main id="cpe-additional-sections"><ProductCustomPagePanel key={id} embedded bridge={bridge} productId={id} productSlug={target && id === LLP20_TARGET.productId ? LLP20_TARGET.slug : id} productName={id} upload={vi.fn()} onEditDescription={editDescription} /></main>
  </>;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  Object.defineProperty(Element.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() });
});

describe('sections inside product information', () => {
  it('opens the sidebar picker with all existing types and adds only to the current product', () => {
    render(<Harness />);
    const sidebar = document.getElementById('catalog-product-sections-slot')!;
    fireEvent.click(within(sidebar).getByRole('button', { name: 'Adicionar seção' }));
    const dialog = screen.getByRole('dialog');
    for (const type of CUSTOM_TYPES) expect(within(dialog).getByText(TYPE_INFO[type].label)).toBeInTheDocument();
    fireEvent.change(within(dialog).getByRole('textbox', { name: 'Buscar seção' }), { target: { value: 'Imagem com texto' } });
    expect(within(dialog).queryByText(TYPE_INFO.faq.label)).toBeNull();
    fireEvent.click(within(dialog).getByText(TYPE_INFO.image_text.label));
    expect(saved.mock.lastCall?.[0]['product-1'].mode).toBe('custom');
    expect(saved.mock.lastCall?.[0]['product-1'].sections[0].type).toBe('image_text');
    expect(saved.mock.lastCall?.[0]['product-2']).toBeUndefined();
    expect(publish).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Trocar produto' }));
    expect(within(sidebar).queryByRole('button', { name: `Editar ${TYPE_INFO.image_text.label}` })).toBeNull();
    expect(within(sidebar).getByText('product-2')).toBeInTheDocument();
  });

  it('preserves inactive saved sections, and supports visibility and ordering from the sidebar', () => {
    const a = { ...createCustomSection('image_text'), id: 'a', title: 'Primeira' };
    const b = { ...createCustomSection('faq'), id: 'b', title: 'Segunda' };
    const { unmount } = render(<Harness initial={{ 'product-1': { mode: 'default', sections: [a, b] } }} />);
    const sidebar = document.getElementById('catalog-product-sections-slot')!;
    expect(screen.getByRole('switch', { name: 'Ativar seções adicionais' })).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(within(sidebar).getAllByRole('button', { name: 'Ocultar seção' })[0]!);
    expect(saved.mock.lastCall?.[0]['product-1'].sections[0].hidden).toBe(true);
    expect(saved.mock.lastCall?.[0]['product-1'].mode).toBe('default');
    fireEvent.click(within(sidebar).getAllByRole('button', { name: 'Descer seção' })[0]!);
    expect(saved.mock.lastCall?.[0]['product-1'].sections.map((s: { id: string }) => s.id)).toEqual(['b', 'a']);
    unmount();
    expect(document.querySelector('[title="product-1"]')).toBeNull();
  });
});


describe('optional per-product decorative finish', () => {
  it('keeps the luminous finish in just this product draft without altering its content or publishing', () => {
    const section = { ...createCustomSection('image_text'), id: 'photo', anchor: 'description_start' as const, title: 'Título preservado', image: '/original.webp' };
    render(<Harness initial={{ 'product-1': { mode: 'custom', sections: [section] }, 'product-2': { mode: 'custom', sections: [] } }} />);
    fireEvent.click(screen.getByRole('switch', { name: 'Acabamento luminoso' }));
    const pages = saved.mock.lastCall?.[0];
    expect(pages['product-1'].finish).toBe('luminous');
    expect(pages['product-1'].sections).toEqual([section]);
    expect(pages['product-2']).toEqual({ mode: 'custom', sections: [] });
    expect(publish).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('switch', { name: 'Acabamento luminoso' }));
    expect(saved.mock.lastCall?.[0]['product-1'].finish).toBe('standard');
  });
});

describe('approved LLP 2.0 content in the existing product editor', () => {
  it('incorporates the delivered sections into the real draft once, without publishing', () => {
    render(<Harness target />);
    const sidebar = document.getElementById('catalog-product-sections-slot')!;
    expect(screen.getByRole('switch', { name: 'Ativar seções adicionais' })).toHaveAttribute('aria-checked', 'true');
    expect(within(sidebar).getByText('Menos louça na pia. Mais tempo para você.')).toBeInTheDocument();
    expect(within(sidebar).getByRole('button', { name: 'Editar Perguntas frequentes (FAQ)' })).toBeInTheDocument();
    expect(saved).toHaveBeenCalledTimes(1);
    expect(saved.mock.lastCall?.[0][LLP20_TARGET.productId].starter_id).toBe(LLP20_STARTER_ID);
    fireEvent.click(within(sidebar).getAllByRole('button', { name: 'Ocultar seção' })[0]!);
    const page = saved.mock.lastCall?.[0][LLP20_TARGET.productId];
    expect(page.sections).toHaveLength(7);
    expect(page.sections[0].hidden).toBe(true);
    expect(page.sections.find((s: { type: string }) => s.type === 'faq').items).toEqual([]);
    expect(publish).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Trocar produto' }));
    expect(within(sidebar).queryByText('Menos louça na pia. Mais tempo para você.')).toBeNull();
  });
});


describe('regressão do rascunho com apenas Benefícios', () => {
  it('shows the approved sequence beside the existing saved benefits and retains it after remount', () => {
    const legacy = { ...createCustomSection('benefits'), id: 'beneficios-anteriores', title: 'Benefícios anteriores' };
    const { unmount } = render(<Harness target initial={{ [LLP20_TARGET.productId]: { mode: 'custom', sections: [legacy] } }} />);
    const sidebar = document.getElementById('catalog-product-sections-slot')!;
    expect(within(sidebar).getByText('Menos louça na pia. Mais tempo para você.')).toBeInTheDocument();
    expect(within(sidebar).getByText('Benefícios anteriores')).toBeInTheDocument();
    expect(within(sidebar).getByRole('button', { name: 'Editar Perguntas frequentes (FAQ)' })).toBeInTheDocument();
    expect(saved).toHaveBeenCalledTimes(1);
    expect(saved.mock.lastCall?.[0][LLP20_TARGET.productId].sections).toHaveLength(8);
    expect(publish).not.toHaveBeenCalled();
    const persisted = saved.mock.lastCall?.[0];
    unmount();
    saved.mockClear();
    render(<Harness target initial={persisted} />);
    expect(saved).not.toHaveBeenCalled();
    expect(within(document.getElementById('catalog-product-sections-slot')!).getByText('Benefícios anteriores')).toBeInTheDocument();
  });
});


describe('continuação da descrição com novas seções', () => {
  it('adds the next section inside Details when the product already uses that content area', () => {
    render(<Harness target />);
    const sidebar = document.getElementById('catalog-product-sections-slot')!;
    fireEvent.click(within(sidebar).getByRole('button', { name: 'Adicionar seção' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByText(TYPE_INFO.image_text.label));
    const page = saved.mock.lastCall?.[0][LLP20_TARGET.productId];
    expect(page.sections.at(-1).type).toBe('image_text');
    expect(page.sections.at(-1).anchor).toBe('description_start');
    expect(publish).not.toHaveBeenCalled();
  });
});


describe('árvore de detalhes para todos os produtos', () => {
  it('shows Details, the original description and Add section even for a product without custom content', () => {
    render(<Harness />);
    const sidebar = document.getElementById('catalog-product-sections-slot')!;
    expect(within(sidebar).getByRole('button', { name: 'Detalhes do produto' })).toHaveAttribute('aria-expanded', 'true');
    expect(within(sidebar).getByRole('button', { name: 'Editar texto existente de Detalhes do produto' })).toBeInTheDocument();
    expect(within(sidebar).getByRole('button', { name: 'Adicionar seção' })).toBeInTheDocument();
    expect(saved).not.toHaveBeenCalled();
    fireEvent.click(within(sidebar).getByRole('button', { name: 'Editar texto existente de Detalhes do produto' }));
    expect(editDescription).toHaveBeenCalledTimes(1);
    fireEvent.click(within(sidebar).getByRole('button', { name: 'Detalhes do produto' }));
    expect(within(sidebar).queryByRole('button', { name: 'Adicionar seção' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Trocar produto' }));
    expect(within(sidebar).getByRole('button', { name: 'Detalhes do produto' })).toHaveAttribute('aria-expanded', 'true');
    expect(within(sidebar).getByRole('button', { name: 'Adicionar seção' })).toBeInTheDocument();
    expect(saved).not.toHaveBeenCalled();
  });

  it('shows each newly added section immediately and reflects its edited title in the Details tree', () => {
    render(<Harness />);
    const sidebar = document.getElementById('catalog-product-sections-slot')!;
    fireEvent.click(within(sidebar).getByRole('button', { name: 'Adicionar seção' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByText(TYPE_INFO.image_text.label));
    fireEvent.change(screen.getByLabelText('Título'), { target: { value: 'Minha seção de apresentação' } });
    const details = within(sidebar).getByRole('region', { name: 'Seções de Detalhes do produto' });
    expect(within(details).getByRole('button', { name: 'Minha seção de apresentação' })).toBeInTheDocument();
    expect(saved.mock.lastCall?.[0]['product-1'].sections[0].anchor).toBe('description_start');
    expect(saved.mock.lastCall?.[0]['product-2']).toBeUndefined();
    expect(publish).not.toHaveBeenCalled();
  });

  it('lists all added blocks in Details in order, while keeping each product independent', () => {
    const first = { ...createCustomSection('image_text'), id: 'first', title: 'Primeira seção', anchor: 'description_start' as const };
    const otherArea = { ...createCustomSection('benefits'), id: 'outside', title: 'Bloco em outra posição', anchor: 'after_info' as const };
    const second = { ...createCustomSection('highlight'), id: 'second', title: 'Segunda seção', anchor: 'description_start' as const };
    const otherProduct = { ...createCustomSection('faq'), id: 'product2-faq', title: 'FAQ do segundo produto', anchor: 'description_start' as const };
    render(<Harness initial={{ 'product-1': { mode: 'custom', sections: [first, otherArea, second] }, 'product-2': { mode: 'custom', sections: [otherProduct] } }} />);
    const sidebar = document.getElementById('catalog-product-sections-slot')!;
    fireEvent.click(within(sidebar.querySelector('[data-product-section="first"]') as HTMLElement).getByRole('button', { name: 'Descer seção' }));
    expect(saved.mock.lastCall?.[0]['product-1'].sections.map((s: { id: string }) => s.id)).toEqual(['outside', 'first', 'second']);
    expect(saved.mock.lastCall?.[0]['product-1'].sections[0]).toEqual({ ...otherArea, anchor: 'description_start' });
    fireEvent.click(within(sidebar.querySelector('[data-product-section="second"]') as HTMLElement).getByRole('button', { name: 'Ocultar seção' }));
    expect(saved.mock.lastCall?.[0]['product-1'].sections.find((s: { id: string }) => s.id === 'second').hidden).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Trocar produto' }));
    expect(within(sidebar).queryByText('Primeira seção')).toBeNull();
    expect(within(sidebar).getByText('FAQ do segundo produto')).toBeInTheDocument();
    fireEvent.click(within(sidebar).getByRole('button', { name: 'Adicionar seção' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByText(TYPE_INFO.image_text.label));
    expect(saved.mock.lastCall?.[0]['product-2'].sections).toHaveLength(2);
    expect(saved.mock.lastCall?.[0]['product-1'].sections).toHaveLength(3);
    fireEvent.click(screen.getByRole('button', { name: 'Trocar produto' }));
    expect(within(sidebar).getByText('Primeira seção')).toBeInTheDocument();
    expect(within(sidebar.querySelector('[data-product-section="second"]') as HTMLElement).getByRole('button', { name: 'Mostrar seção' })).toBeInTheDocument();
    expect(within(sidebar).queryByText('FAQ do segundo produto')).toBeNull();
    expect(publish).not.toHaveBeenCalled();
  });
});
