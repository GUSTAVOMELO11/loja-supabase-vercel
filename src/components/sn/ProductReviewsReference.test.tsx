import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import type { Product, Review } from '@/lib/product-types';
import { filterReviews } from '@/lib/product-reviews';
const mocks = vi.hoisted(() => ({ more: vi.fn() }));
vi.mock('@/lib/store.functions', () => ({ getMoreReviews: mocks.more }));
vi.mock('@/components/product/CreatorVideos', () => ({ CreatorVideos: () => null }));
import { ProductReviewsShowcase } from './ProductReviewsShowcase';
const reviews: Review[] = Array.from({ length: 27 }, (_, i) => ({ name: `Pessoa ${i}`, rating: i === 25 ? 1 : 5, text: `Depoimento ${i}`, date: '', photos: [`https://example.test/${i}.webp`], confirmed: i === 0 }));
const product = { id: 'p', slug: 'produto', reviews: reviews.slice(0, 20), reviews_meta: { total: 27, avg: 4.9, rated: 27, dist: [1, 0, 0, 0, 26] }, creator_videos: [] } as unknown as Product;
beforeEach(() => { mocks.more.mockReset(); mocks.more.mockImplementation(async ({ data }) => { const filtered = filterReviews(reviews, data.filter ?? 'all'); return { reviews: filtered.slice(data.offset, data.offset + data.limit), total: filtered.length }; }); });
it('uses the reference layout for absent or retired model settings without an initial request', () => {
  const { container, rerender } = render(<ProductReviewsShowcase product={product} config={undefined} />);
  expect(container.querySelectorAll('[data-reviews-model="reference"]')).toHaveLength(1);
  expect(container.querySelectorAll('[data-review-card]')).toHaveLength(8);
  expect(container.querySelector('[data-review-card]')!.firstElementChild).toHaveClass('reference-review-media');
  expect(container.querySelectorAll('[aria-label="Compra confirmada"]')).toHaveLength(1);
  expect(mocks.more).not.toHaveBeenCalled();
  rerender(<ProductReviewsShowcase product={product} config={{ model: 'classic', display: { format: 'carousel' } } as never} />);
  expect(container.querySelectorAll('[data-reviews-model="reference"]')).toHaveLength(1);
  expect(container.querySelector('[data-reviews-model="classic"]')).toBeNull();
});
it('filters against the full product and loads additional reviews without using the displayed count', async () => {
  render(<ProductReviewsShowcase product={product} config={undefined} />);
  fireEvent.change(screen.getByRole('combobox', { name: 'Filtrar avaliações' }), { target: { value: '1' } });
  await waitFor(() => expect(screen.getByText('Depoimento 25')).toBeInTheDocument());
  expect(mocks.more).toHaveBeenLastCalledWith({ data: { slug: 'produto', filter: '1', offset: 0, limit: 8 } });
  expect(screen.queryByText('Depoimento 0')).not.toBeInTheDocument();
  fireEvent.change(screen.getByRole('combobox'), { target: { value: 'all' } });
  await waitFor(() => expect(screen.getByText('Depoimento 0')).toBeInTheDocument());
  fireEvent.click(screen.getByRole('button', { name: 'Ver mais avaliações' }));
  expect(screen.getByText('Depoimento 15')).toBeInTheDocument();
  expect(mocks.more).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole('button', { name: 'Ver mais avaliações' }));
  await waitFor(() => expect(screen.getByText('Depoimento 23')).toBeInTheDocument());
  expect(mocks.more).toHaveBeenLastCalledWith({ data: { slug: 'produto', filter: 'all', offset: 20, limit: 4 } });
});
it('opens full media only after clicking and supports close, arrows and focus return', () => {
  const p = { ...product, reviews: [{ ...reviews[0]!, photos: ['https://example.test/a.webp', 'https://example.test/b.webp'], videos: ['https://example.test/c.mp4'] }] };
  const { container } = render(<ProductReviewsShowcase product={p} config={undefined} />);
  expect(container.querySelector('video')).toBeNull();
  const opener = screen.getByRole('button', { name: 'Ampliar foto de Pessoa 0' });opener.focus();fireEvent.click(opener);
  expect(screen.getByRole('dialog', { name: 'Fotos e vídeos da avaliação' })).toBeVisible();
  expect(screen.getByText('1/3')).toBeInTheDocument();
  fireEvent.keyDown(window, { key: 'ArrowRight' });expect(screen.getByText('2/3')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Próxima' }));expect(screen.getByText('3/3')).toBeInTheDocument();
  expect(screen.getByRole('dialog').querySelector('video')).toHaveAttribute('preload', 'none');
  fireEvent.keyDown(window, { key: 'Escape' });expect(screen.queryByRole('dialog')).not.toBeInTheDocument();expect(opener).toHaveFocus();
});

it('allows read-only media inspection in preview without requesting public review pages', () => {
  render(<ProductReviewsShowcase product={product} config={undefined} preview />);
  fireEvent.change(screen.getByRole('combobox', { name: 'Filtrar avaliações' }), { target: { value: 'media' } });
  fireEvent.click(screen.getByRole('button', { name: 'Ampliar foto de Pessoa 0' }));
  expect(screen.getByRole('dialog', { name: 'Fotos e vídeos da avaliação' })).toBeVisible();
  fireEvent.keyDown(window, { key: 'Escape' });
  expect(mocks.more).not.toHaveBeenCalled();
});
