import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { resolvePaymentMethods } from '@/lib/payment-methods';
import { ProductPaymentBrands } from './ProductPaymentBrands';

describe('Product payment brand strip', () => {
  it('puts Pix first and displays all six vector card logos', () => {
    render(<ProductPaymentBrands pay={resolvePaymentMethods(undefined)} />);
    const strip = screen.getByRole('region', { name: 'Formas de pagamento' });
    expect(within(strip).getAllByRole('img').map(image => image.getAttribute('aria-label'))).toEqual(['Pix', 'Visa', 'Mastercard', 'Hipercard', 'Elo', 'American Express', 'Diners Club']);
    const references = [...strip.querySelectorAll('use')].map(use => use.getAttribute('href')!.split('#')[0]);
    expect(new Set(references).size).toBe(1);
  });

  it('does not advertise disabled methods or hidden card brands', () => {
    const { rerender } = render(<ProductPaymentBrands pay={resolvePaymentMethods({ card: { enabled: false } })} />);
    expect(screen.getAllByRole('img')).toHaveLength(1);
    expect(screen.getByRole('img', { name: 'Pix' })).toBeInTheDocument();
    rerender(<ProductPaymentBrands pay={resolvePaymentMethods({ pix: { enabled: false }, card: { enabled: false } })} />);
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
    rerender(<ProductPaymentBrands pay={resolvePaymentMethods({ card: { show_brands: false } })} />);
    expect(screen.getAllByRole('img')).toHaveLength(1);
    rerender(<ProductPaymentBrands pay={resolvePaymentMethods(undefined)} visible={false} />);
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
  });

  it('keeps enabled merchant artwork and order without restoring disabled custom brands', () => {
    const pay = resolvePaymentMethods({ card: { brands: [
      { id: 'custom-elo', name: 'Elo', url: '/api/public/media/1234.webp', enabled: true },
      { id: 'hidden', name: 'Visa', url: '/api/public/media/4567.webp', enabled: false },
    ] } });
    render(<ProductPaymentBrands pay={pay} />);
    expect(screen.getAllByRole('img').map(image => image.getAttribute('aria-label') || image.getAttribute('alt'))).toEqual(['Pix', 'Elo']);
    expect(screen.getByRole('img', { name: 'Elo' })).toHaveAttribute('loading', 'lazy');
  });
});

it('keeps only the payment heading and the existing seven brands', () => {
  const { container } = render(<ProductPaymentBrands pay={resolvePaymentMethods(undefined)} />);
  expect(container.querySelector('.product-payment-brands-heading')).toHaveTextContent('Formas de pagamento');
  expect(container.querySelector('.product-payment-brands-heading svg')).toBeNull();
  expect(screen.getAllByRole('img').map(item => item.getAttribute('aria-label'))).toEqual(['Pix', 'Visa', 'Mastercard', 'Hipercard', 'Elo', 'American Express', 'Diners Club']);
  expect(container.querySelectorAll('use')).toHaveLength(6);
  expect(screen.queryByText(/boleto/i)).not.toBeInTheDocument();
});
