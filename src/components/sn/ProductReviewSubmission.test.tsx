import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { resolveReviewColors } from '@/lib/product-reviews';
import ProductReviewSubmission from './ProductReviewSubmission';
const product = { name: 'Produto QA', title: 'Produto QA' } as never;
const store = { whatsapp: '5511999999999' } as never;
afterEach(() => vi.restoreAllMocks());
it('requires a real note and review before opening the customer-selected contact; never publishes automatically', () => {
  const open = vi.spyOn(window, 'open').mockReturnValue(null);
  render(<ProductReviewSubmission product={product} store={store} preview={false} colors={resolveReviewColors()} onClose={vi.fn()} />);
  expect(screen.getByRole('combobox', { name: 'Sua nota' })).toHaveValue('');
  fireEvent.click(screen.getByRole('button', { name: 'Enviar pelo WhatsApp' }));
  expect(open).not.toHaveBeenCalled();
  fireEvent.change(screen.getByRole('textbox', { name: 'Seu nome' }), { target: { value: 'Pessoa QA' } });
  fireEvent.change(screen.getByRole('combobox', { name: 'Sua nota' }), { target: { value: '4' } });
  fireEvent.change(screen.getByRole('textbox', { name: 'Sua avaliação' }), { target: { value: 'Minha experiência com o produto.' } });
  fireEvent.click(screen.getByRole('button', { name: 'Enviar pelo WhatsApp' }));
  expect(open).toHaveBeenCalledOnce();
  const href = String(open.mock.calls[0]?.[0]);expect(href).toMatch(/^https:\/\/wa\.me\/5511999999999\?text=/);
  expect(decodeURIComponent(href)).toContain('Nota: 4 de 5');
});
it('keeps preview inert and respects hidden merchant contact fields', () => {
  const { rerender } = render(<ProductReviewSubmission product={product} store={store} preview colors={resolveReviewColors()} onClose={vi.fn()} />);
  expect(screen.getByRole('button', { name: 'Enviar pelo WhatsApp' })).toBeDisabled();
  rerender(<ProductReviewSubmission product={product} store={{ whatsapp: '5511999999999', home: { footer: { contact: { enabled: false } } } } as never} preview={false} colors={resolveReviewColors()} onClose={vi.fn()} />);
  expect(screen.queryByRole('button', { name: 'Enviar pelo WhatsApp' })).not.toBeInTheDocument();
});
