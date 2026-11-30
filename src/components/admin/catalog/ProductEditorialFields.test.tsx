import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { ProductSectionFields } from './ProductCustomPagePanel';
import { ProductCustomSections } from '@/components/sn/ProductCustomSections';
import { createPenteadeiraPage, PENTEADEIRA_TARGET } from '@/lib/penteadeira-product-page';
import { productCustomPageSchema, type CustomSection } from '@/lib/product-custom-page';

vi.mock('@tanstack/react-start', () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock('@/lib/review-purchase.functions', () => ({ verifyReviewPurchase: vi.fn() }));

function Harness({ block }: { block: string }) {
  const [section, setSection] = useState(createPenteadeiraPage().sections.find(s => s.id === `penteadeira-${block}`)!);
  const patch = (change: Partial<CustomSection>) => setSection(current => ({ ...current, ...change }));
  return <>
    <ProductSectionFields section={section} storeId={PENTEADEIRA_TARGET.storeId} productId={PENTEADEIRA_TARGET.productId} patch={patch} upload={vi.fn()} onBack={vi.fn()} />
    <div data-testid="customer"><ProductCustomSections sections={[productCustomPageSchema.parse({ mode: 'custom', sections: [section] }).sections[0]!]} /></div>
  </>;
}

describe('campos editoriais editáveis no rascunho', () => {
  it('updates the customer text and preserves the note and media while switching the presentation off and on', () => {
    render(<Harness block="duas-formas-de-usar" />);
    const customer = screen.getByTestId('customer');
    fireEvent.change(screen.getByLabelText('Frase de destaque'), { target: { value: 'Destaque revisado no painel' } });
    expect(within(customer).getByText('Destaque revisado no painel')).toBeInTheDocument();
    expect(customer.querySelectorAll('img')).toHaveLength(2);
    fireEvent.click(screen.getByRole('switch', { name: 'Usar composição editorial' }));
    expect(within(customer).queryByText('Destaque revisado no painel')).toBeNull();
    fireEvent.click(screen.getByRole('switch', { name: 'Usar composição editorial' }));
    expect(within(customer).getByText('Destaque revisado no painel')).toBeInTheDocument();
    expect(customer.querySelectorAll('img')).toHaveLength(2);
  });

  it('edits captions and photo visibility through the same customer renderer', () => {
    render(<Harness block="duas-formas-de-usar" />);
    const customer = screen.getByTestId('customer');
    fireEvent.change(screen.getByLabelText('Legenda da foto 1'), { target: { value: 'Legenda revisada' } });
    expect(within(customer).getByText('Legenda revisada')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('switch', { name: 'Mostrar foto 1' }));
    expect(customer.querySelectorAll('img')).toHaveLength(1);
    expect(within(customer).queryByText('Legenda revisada')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Excluir foto 2' }));
    expect(customer.querySelectorAll('img')).toHaveLength(0);
  });

  it('edits, hides and reorders individual measurements without losing their groups', () => {
    render(<Harness block="medidas" />);
    const customer = screen.getByTestId('customer');
    fireEvent.change(screen.getByLabelText('Valor da informação 1'), { target: { value: '79 cm' } });
    expect(within(customer).getByText('79 cm')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Descer informação 1' }));
    const first = customer.querySelector('[data-editorial-facts="groups"] dl dd');
    expect(first).toHaveTextContent('40 cm');
    fireEvent.click(screen.getByRole('switch', { name: 'Mostrar informação 2' }));
    expect(within(customer).queryByText('79 cm')).toBeNull();
    expect(within(customer).getByText('Mesa (tampo fechado)')).toBeInTheDocument();
    expect(within(customer).getByText('Banqueta')).toBeInTheDocument();
  });
});
