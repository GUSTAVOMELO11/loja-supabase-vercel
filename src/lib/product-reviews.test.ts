import { describe, expect, it } from 'vitest';
import {
  externalRatingFor, formatCount, formatRating, hideForCustomReviews, initialShown, keepStoreExternal, nearTitleVisible, nextShown,
  productReviewsSchema, realReviewSummary, reviewSummarySchema, shownReviewSummary, resolveReviewsLook, reviewConfirmed, reviewsModelOn, showMoreButton,
} from './product-reviews';

const PID = '11111111-1111-4111-8111-111111111111';
const OTHER = '22222222-2222-4222-8222-222222222222';
const look = (initial: number, step: number, enabled = true) => resolveReviewsLook({ display: { initial, step }, more: { enabled } });

describe('Resumo editável por produto', () => {
  const product = { reviews: [], display: {}, reviews_meta: { total: 148, avg: 4.86, rated: 148 } };
  it('preserva o cálculo atual quando não há opção nova, mesmo com campos legados', () => {
    expect(shownReviewSummary({ ...product, display: { rating_source: 'manual', rating: 5, reviews_source: 'manual', reviews_count: 0, rs_source: 'manual', rs_count: 500 } })).toEqual({ rating: 4.9, count: 148, manual: false });
  });
  it.each([[4.8, 95], [4.9, 107], [5, 1000], [0, 0]])('aplica %s e %s só ao resumo; não muda dados nem total da paginação', (rating, count) => {
    const p = { ...product, display: { review_summary: { source: 'manual' as const, rating, count } } };
    const before = JSON.stringify(p);
    expect(shownReviewSummary(p)).toEqual({ rating, count, manual: true });
    expect(realReviewSummary(p)).toEqual({ rating: 4.9, count: 148 });
    expect(JSON.stringify(p)).toBe(before);
    expect(shownReviewSummary(product).count).toBe(148);
  });
  it('volta ao automático sem apagar os últimos valores manuais', () => {
    expect(shownReviewSummary({ ...product, display: { review_summary: { source: 'auto', rating: 4.8, count: 95 } } })).toEqual({ rating: 4.9, count: 148, manual: false });
  });
  it.each([{ rating: 5.1, count: 95 }, { rating: -1, count: 95 }, { rating: 4.8, count: -1 }, { rating: 4.8, count: 1.5 }, { rating: 4.8, count: 10_000_001 }])('rejeita limites inválidos e protege publicações corrompidas: %j', values => {
    const setting = { source: 'manual' as const, ...values };
    expect(reviewSummarySchema.safeParse(setting).success).toBe(false);
    expect(shownReviewSummary({ ...product, display: { review_summary: setting } })).toEqual({ rating: 4.9, count: 148, manual: false });
  });
});

describe('Avaliações — quantidade inicial e "Ver mais"', () => {
  it('10 iniciais e +10 por clique', () => {
    const l = look(10, 10);
    let n = initialShown(l, 35);
    expect(n).toBe(10);
    n = nextShown(n, l, 35); expect(n).toBe(20);
    n = nextShown(n, l, 35); expect(n).toBe(30);
    n = nextShown(n, l, 35); expect(n).toBe(35);
    expect(showMoreButton(l, n, 35)).toBe(false);
  });
  it('2 iniciais e +2 por clique', () => {
    const l = look(2, 2);
    expect(nextShown(initialShown(l, 148), l, 148)).toBe(4);
  });
  it('4 iniciais e +6 por clique', () => {
    const l = look(4, 6);
    const n = initialShown(l, 148);
    expect(n).toBe(4);
    expect(nextShown(n, l, 148)).toBe(10);
  });
  it('botão desligado mostra só a quantidade inicial', () => {
    expect(showMoreButton(look(4, 4, false), 4, 148)).toBe(false);
  });
  it('nunca passa do total de avaliações do produto', () => {
    expect(initialShown(look(10, 10), 3)).toBe(3);
  });
  it('limite de 20 por leva', () => {
    expect(productReviewsSchema.safeParse({ display: { initial: 21 } }).success).toBe(false);
  });
});

describe('Avaliações — nota e quantidade reais', () => {
  it('usa o resumo do servidor (todas as avaliações do produto)', () => {
    expect(realReviewSummary({ reviews: [], reviews_meta: { total: 148, avg: 4.86, rated: 148 } })).toEqual({ rating: 4.9, count: 148 });
  });
  it('sem resumo do servidor, calcula só com as avaliações visíveis', () => {
    const reviews = [{ name: 'A', rating: 5, date: '', text: 'x' }, { name: 'B', rating: 4, date: '', text: 'y' }, { name: 'C', rating: 1, date: '', text: 'z', hidden: true }];
    expect(realReviewSummary({ reviews })).toEqual({ rating: 4.5, count: 2 });
  });
  it('formato brasileiro com vírgula e uma casa', () => {
    expect(formatRating(4.8)).toBe('4,8');
    expect(formatRating(5)).toBe('5,0');
    expect(formatRating(4.86)).toBe('4,9');
    expect(formatRating(4.8, 'dot')).toBe('4.8');
  });
  it('quantidade com separador de milhar', () => {
    expect(formatCount(1250)).toBe('1.250');
    expect(formatCount(128)).toBe('128');
  });
});

describe('Avaliações — nota externa exige fonte e fica no produto certo', () => {
  it('sem fonte é rejeitada', () => {
    expect(productReviewsSchema.safeParse({ external: { [PID]: { rating: 4.8, source: '' } } }).success).toBe(false);
  });
  it('só aparece no próprio produto e quando ativada', () => {
    const cfg = { external_enabled: true, external: { [PID]: { rating: 4.8, count: 1250, source: 'Mercado Livre' } } };
    expect(externalRatingFor(cfg, PID)?.source).toBe('Mercado Livre');
    expect(externalRatingFor(cfg, OTHER)).toBeNull();
    expect(externalRatingFor({ ...cfg, external_enabled: false }, PID)).toBeNull();
  });
  it('publicação mantém só produtos da loja', () => {
    const cfg = { external: { [PID]: { rating: 4.8, source: 'Shopee' }, [OTHER]: { rating: 5, source: 'Shopee' } } };
    expect(Object.keys(keepStoreExternal(cfg, [PID]).external ?? {})).toEqual([PID]);
  });
});

describe('Avaliações — selo, modelo e duplicação', () => {
  it('selo só para avaliação marcada como compra confirmada', () => {
    expect(reviewConfirmed({ name: 'A', rating: 5, date: '', text: 'x', confirmed: true })).toBe(true);
    expect(reviewConfirmed({ name: 'A', rating: 5, date: '', text: 'x' })).toBe(false);
  });
  it('sem configuração mantém a seção antiga', () => {
    expect(reviewsModelOn(undefined)).toBe(true);
    expect(reviewsModelOn({ enabled: false })).toBe(true);
    expect(reviewsModelOn({ enabled: true })).toBe(true);
  });
  it('esconde só quando pedido e a página personalizada tem avaliações', () => {
    expect(hideForCustomReviews({ enabled: true, hide_when_custom: true }, true)).toBe(true);
    expect(hideForCustomReviews({ enabled: true }, true)).toBe(false);
    expect(hideForCustomReviews({ enabled: true, hide_when_custom: true }, false)).toBe(false);
  });
  it('resumo perto do nome segue o interruptor do Tema Vision', () => {
    expect(nearTitleVisible({ near_title: { enabled: true } }, { rating_show: false })).toBe(false);
    expect(nearTitleVisible(undefined, null)).toBe(true);
    expect(nearTitleVisible({ near_title: { enabled: false } }, null)).toBe(false);
  });
});
