import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { ProductReviewsProperties } from './ProductReviewsProperties';

it('exposes only colour editing and strips the retired appearance fields on save', () => {
  const setHome = vi.fn();
  render(<ProductReviewsProperties home={{ product_reviews: { model: 'gallery', gallery: { initial: 20 }, hide_when_custom: true, colors: { stars: '#112233' } } } as never} setHome={setHome} />);
  expect(screen.queryByText('Modelo de avaliações')).not.toBeInTheDocument();
  expect(screen.queryByRole('slider')).not.toBeInTheDocument();
  expect(screen.queryByRole('radio')).not.toBeInTheDocument();
  expect(screen.queryByRole('switch')).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Estrelas', { selector: 'input[type="color"]' }), { target: { value: '#abcdef' } });
  expect(setHome).toHaveBeenLastCalledWith({ product_reviews: { hide_when_custom: true, colors: { stars: '#abcdef' } } });
  fireEvent.click(screen.getByRole('button', { name: 'Restaurar cores' }));
  expect(setHome).toHaveBeenLastCalledWith({ product_reviews: { hide_when_custom: true, colors: undefined } });
});
