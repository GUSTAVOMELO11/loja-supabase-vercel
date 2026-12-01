import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Product, Review } from '@/lib/product-types';
const mocks = vi.hoisted(() => ({ more: vi.fn() }));
vi.mock('@/lib/store.functions', () => ({ getMoreReviews: mocks.more }));
vi.mock('@/components/product/CreatorVideos', () => ({ CreatorVideos: () => null }));
vi.mock('@/components/product/ReviewMediaViewer', () => ({ MediaViewer: () => null }));
import { NearTitleRating, ProductReviewsShowcase } from './ProductReviewsShowcase';

const reviews: Review[] = Array.from({ length: 6 }, (_, i) => ({ name: `Cliente ${i + 1}`, rating: 5, text: `Comentário ${i + 1}`, date: '', photos: [`https://example.com/${i}.jpg`] }));
const product = (count: number, total = 6): Product => ({ id: 'p1', slug: 'petit', reviews: reviews.slice(0, Math.min(2, total)), reviews_meta: { total, avg: 5, rated: total, dist: [0, 0, 0, 0, total] }, display: { review_summary: { source: 'manual', rating: 4.8, count } } } as Product);
const config = (model: 'classic' | 'gallery') => ({ model, display: { initial: 2, step: 2 }, gallery: { initial: 2, step: 2 } });
beforeEach(() => { mocks.more.mockReset(); mocks.more.mockImplementation(async ({ data }) => ({ reviews: reviews.slice(data.offset, data.offset + data.limit) })); });

describe.each(['classic', 'gallery'] as const)('resumos sincronizados — %s', model => {
  it('usa o mesmo número no título e na seção; um total manual menor não corta os comentários', async () => {
    const { container } = render(<><NearTitleRating product={product(1)} config={config(model)} onOpen={vi.fn()} /><ProductReviewsShowcase product={product(1)} config={config(model)} /></>);
    expect(screen.getByRole('button', { name: 'Nota 4,8 de 5, 1 avaliação. Ver avaliações' })).toBeInTheDocument();
    expect(container.querySelector('#sn-tabs')).toHaveTextContent('1 avaliação');
    expect(container.querySelector('[data-gallery-bar]')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Ver mais avaliações' }));
    await waitFor(() => expect(screen.getByText('Comentário 4')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Ver mais avaliações' }));
    await waitFor(() => expect(screen.getByText('Comentário 6')).toBeInTheDocument());
    expect(screen.queryByRole('button', { name: 'Ver mais avaliações' })).not.toBeInTheDocument();
    expect(mocks.more.mock.calls.map(([arg]) => arg.data.offset)).toEqual([2, 4]);
  });
  it('um total manual maior não cria comentários, fotos ou chamadas extras', () => {
    const { container } = render(<ProductReviewsShowcase product={product(1000, 0)} config={config(model)} />);
    expect(container.querySelector('#sn-tabs')).toHaveTextContent('1.000 avaliações');
    expect(screen.queryByText('Comentário 1')).not.toBeInTheDocument(); expect(screen.queryByRole('button', { name: 'Ver mais avaliações' })).not.toBeInTheDocument(); expect(mocks.more).not.toHaveBeenCalled();
  });
  it('zero oculta os dois resumos, mantendo os comentários e sua paginação', () => {
    const { container } = render(<><NearTitleRating product={product(0)} config={config(model)} onOpen={vi.fn()} /><ProductReviewsShowcase product={product(0)} config={config(model)} /></>);
    expect(screen.queryByRole('button', { name: /Ver avaliações$/ })).not.toBeInTheDocument(); expect(container.querySelector('[data-gallery-summary]')).toBeNull(); expect(screen.getByText('Comentário 1')).toBeInTheDocument(); expect(screen.getByRole('button', { name: 'Ver mais avaliações' })).toBeInTheDocument();
  });
});

it('retorna ao histograma real ao desativar a edição manual', () => {
  const p = product(95); p.display!.review_summary!.source = 'auto';
  const { container } = render(<ProductReviewsShowcase product={p} config={config('gallery')} />);
  expect(container.querySelector('[data-gallery-count]')).toHaveTextContent('6 avaliações'); expect(container.querySelector('[data-gallery-average]')).toHaveTextContent('5.0'); expect(container.querySelectorAll('[data-gallery-bar]')).toHaveLength(5); expect(container.querySelector('[data-gallery-bar="5"]')).toHaveTextContent('6');
});
