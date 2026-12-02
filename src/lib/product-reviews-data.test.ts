import { describe, expect, it } from 'vitest';
import { distributionOf, ratingDistribution, sortReviews, filterReviews, reviewColumns } from './product-reviews';
import { productReviewsSchema, realReviewSummary } from './product-reviews';
import type { Review } from './product-types';

const r = (rating: number, extra: Partial<Review> = {}): Review => ({ name: 'Ana Souza', rating, date: '', text: 'ok', ...extra });

describe('Dados das avaliações — independentes do layout', () => {
  it('distribuição de 5 a 1 estrela vem só das avaliações reais visíveis', () => {
    const reviews = [r(5), r(5), r(4), r(3), r(1), r(2, { hidden: true })];
    expect(ratingDistribution({ reviews })).toEqual([1, 0, 1, 1, 2]);
    expect(realReviewSummary({ reviews })).toEqual({ rating: 3.6, count: 5 });
  });
  it('usa a distribuição do servidor quando a página recebeu só a 1ª leva', () => {
    expect(ratingDistribution({ reviews: [r(5)], reviews_meta: { total: 407, avg: 4.8, rated: 407, dist: [3, 5, 13, 44, 342] } })).toEqual([3, 5, 13, 44, 342]);
  });
  it('ignora notas fora de 1..5', () => { expect(distributionOf([r(0), r(7), r(4.6)])).toEqual([0, 0, 0, 0, 1]); });
  it('ordenação mantém fixadas primeiro', () => {
    const list = sortReviews([r(3, { name: 'a' }), r(5, { name: 'b' }), r(1, { name: 'c', pinned: true })], 'rating');
    expect(list.map(x => x.name)).toEqual(['c', 'b', 'a']);
  });
  it('filtra todas as avaliações por nota ou mídia antes da paginação', () => {
    const list = Array.from({ length: 27 }, (_, i) => r(i === 25 ? 1 : 5, { name: String(i), photos: i === 24 ? ['photo.webp'] : [] }));
    expect(filterReviews(list, '1').map(x => x.name)).toEqual(['25']);
    expect(filterReviews(list, 'media').map(x => x.name)).toEqual(['24']);
    expect(filterReviews(list, 'all')).toBe(list);
  });
  it('mantém a posição dos cards existentes quando chegam mais avaliações', () => {
    const list = Array.from({ length: 16 }, (_, i) => r(5, { name: String(i), photos: ['photo.webp'] }));
    const initial = reviewColumns(list.slice(0, 8), 2), next = reviewColumns(list, 2);
    for (let lane = 0; lane < 2; lane++) expect(next[lane]!.slice(0, initial[lane]!.length)).toEqual(initial[lane]);
    expect(next.flat()).toHaveLength(16);
  });
});
