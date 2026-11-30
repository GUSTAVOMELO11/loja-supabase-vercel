import { describe, expect, it } from 'vitest';
import { distributionOf, initials, ratingDistribution, resolveGalleryLook, sortReviews, visibleMedia, galleryLookSchema } from './product-reviews-gallery';
import { productReviewsSchema, realReviewSummary } from './product-reviews';
import type { Review } from './product-types';

const r = (rating: number, extra: Partial<Review> = {}): Review => ({ name: 'Ana Souza', rating, date: '', text: 'ok', ...extra });

describe('Avaliações Galeria Premium', () => {
  it('distribuição de 5 a 1 estrela vem só das avaliações reais visíveis', () => {
    const reviews = [r(5), r(5), r(4), r(3), r(1), r(2, { hidden: true })];
    expect(ratingDistribution({ reviews })).toEqual([1, 0, 1, 1, 2]);
    expect(realReviewSummary({ reviews })).toEqual({ rating: 3.6, count: 5 });
  });
  it('usa a distribuição do servidor quando a página recebeu só a 1ª leva', () => {
    expect(ratingDistribution({ reviews: [r(5)], reviews_meta: { total: 407, avg: 4.8, rated: 407, dist: [3, 5, 13, 44, 342] } })).toEqual([3, 5, 13, 44, 342]);
  });
  it('ignora notas fora de 1..5', () => { expect(distributionOf([r(0), r(7), r(4.6)])).toEqual([0, 0, 0, 0, 1]); });
  it('galeria: 1, 2, 4 mostram tudo; mais que o limite vira +X', () => {
    expect(visibleMedia(1, 'mosaic', 4)).toEqual({ shown: 1, extra: 0 });
    expect(visibleMedia(2, 'mosaic', 4)).toEqual({ shown: 2, extra: 0 });
    expect(visibleMedia(4, 'mosaic', 4)).toEqual({ shown: 4, extra: 0 });
    expect(visibleMedia(9, 'mosaic', 4)).toEqual({ shown: 4, extra: 5 });
    expect(visibleMedia(9, 'mosaic', 6)).toEqual({ shown: 5, extra: 4 });
  });
  it('iniciais do avatar', () => { expect(initials('Patrícia Fontes')).toBe('PF'); expect(initials('rogério')).toBe('R'); });
  it('ordenação mantém fixadas primeiro', () => {
    const list = sortReviews([r(3, { name: 'a' }), r(5, { name: 'b' }), r(1, { name: 'c', pinned: true })], 'rating');
    expect(list.map(x => x.name)).toEqual(['c', 'b', 'a']);
  });
  it('modelo salvo é aceito e ausente mantém o clássico', () => {
    expect(productReviewsSchema.parse({ enabled: true, model: 'gallery', gallery: { title_font: 'inter', verified_text: 'Compra verificada' } }).model).toBe('gallery');
    expect(productReviewsSchema.parse({ enabled: true }).model).toBeUndefined();
    expect(galleryLookSchema.safeParse({ title_font: 'fonte-inexistente' }).success).toBe(false);
    expect(resolveGalleryLook(undefined).title_font).toBe('inherit');
  });
});
