import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { ProductDisplay, Review } from '@/lib/product-types';
import { ProductReviewSummaryFields } from './ProductReviewSummaryFields';

const reviews: Review[] = [{ name: 'Ana', rating: 5, text: 'Bom', date: '' }, { name: 'Bia', rating: 4, text: 'Gostei', date: '' }];
function Host() {
  const [display, setDisplay] = useState<ProductDisplay>({ badge1_text: 'Preservado' });
  return <form><ProductReviewSummaryFields product={{ reviews, display }} onChange={review_summary => setDisplay(current => ({ ...current, review_summary }))} /><output data-testid="draft">{JSON.stringify(display)}</output><button type="submit">Salvar</button></form>;
}
const mode = () => screen.getByRole('checkbox', { name: 'Definir nota e quantidade manualmente' });
const rating = () => screen.getByLabelText('Nota média exibida');
const count = () => screen.getByLabelText('Quantidade de avaliações exibida');
const enter = (input: HTMLElement, value: string) => { fireEvent.change(input, { target: { value } }); fireEvent.blur(input); };

describe('campos do resumo de avaliações', () => {
  it('abre com os números reais, sem escrever nem ativar um modo manual', () => {
    const change = vi.fn();
    render(<ProductReviewSummaryFields product={{ reviews, display: {} }} onChange={change} />);
    expect(rating()).toHaveValue('4.5'); expect(count()).toHaveValue('2'); expect(rating()).toBeDisabled(); expect(mode()).not.toBeChecked(); expect(change).not.toHaveBeenCalled();
  });
  it('aceita ponto, vírgula e 5.0 sem interromper a digitação; volta ao automático e restaura o último manual', () => {
    render(<Host />); fireEvent.click(mode());
    fireEvent.change(rating(), { target: { value: '4.' } }); expect(rating()).toHaveValue('4.');
    enter(rating(), '4.8'); enter(count(), '95'); expect(screen.getByText('4,8 · 95 avaliações')).toBeInTheDocument();
    enter(rating(), '4,9'); enter(count(), '107'); expect(screen.getByText('4,9 · 107 avaliações')).toBeInTheDocument();
    enter(rating(), '5.0'); expect(rating()).toHaveValue('5.0');
    fireEvent.click(mode()); expect(rating()).toHaveValue('4.5'); expect(count()).toHaveValue('2');
    fireEvent.click(mode()); expect(rating()).toHaveValue('5.0'); expect(count()).toHaveValue('107');
    expect(JSON.parse(screen.getByTestId('draft').textContent!)).toEqual({ badge1_text: 'Preservado', review_summary: { source: 'manual', rating: 5, count: 107 } });
  });
  it('bloqueia quantidades fracionárias e notas fora de 0–5 sem substituir o último valor válido', () => {
    render(<Host />); fireEvent.click(mode()); enter(rating(), '5.1'); expect(rating()).toBeInvalid(); expect(screen.getByRole('alert')).toHaveTextContent('entre 0 e 5');
    enter(rating(), '4.9'); expect(rating()).toBeValid(); enter(count(), '2.5'); expect(count()).toBeInvalid();
    expect(JSON.parse(screen.getByTestId('draft').textContent!).review_summary.count).toBe(2);
    enter(count(), '0'); expect(count()).toBeValid(); expect(screen.getByText('4,9 · 0 avaliações')).toBeInTheDocument();
  });
  it('remonta limpo ao trocar de produto, descartando texto incompleto do anterior', () => {
    const view = render(<ProductReviewSummaryFields key="produto-a" product={{ reviews, display: { review_summary: { source: 'manual', rating: 4.8, count: 95 } } }} onChange={vi.fn()} />);
    fireEvent.change(rating(), { target: { value: '4.' } });
    view.rerender(<ProductReviewSummaryFields key="produto-b" product={{ reviews: [], display: {} }} onChange={vi.fn()} />);
    expect(mode()).not.toBeChecked(); expect(rating()).toHaveValue('0.0'); expect(count()).toHaveValue('0');
  });
});
