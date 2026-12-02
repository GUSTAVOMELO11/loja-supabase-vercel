/** One fixed reference layout; the editor changes only its colours. Review data stays in the product. */
import { z } from 'zod';
import type { Product, Review } from './product-types';
import { sortReviewsPinnedFirst } from './product-types';

const hex = z.string().regex(/^#[0-9a-f]{6}$/i);
const int = (min: number, max: number) => z.number().int().min(min).max(max);
export const REVIEWS_BATCH_MAX = 20;
export const REVIEWS_PAGE_SIZE = 8;
export const REVIEW_FILTERS = ['all', 'media', '5', '4', '3', '2', '1'] as const;
export type ReviewFilter = (typeof REVIEW_FILTERS)[number];
export const REVIEW_SORTS = ['default', 'rating', 'media'] as const;
export type ReviewSort = (typeof REVIEW_SORTS)[number];

export const REVIEW_COLOR_DEFAULTS = {
  background: '#ffffff', card: '#ffffff', border: '#eeeeee', heading: '#374151',
  text: '#818896', stars: '#ff7d0c', bar_fill: '#ff7d0c', bar_track: '#ebebed',
  verified: '#374151', button: '#374151', button_text: '#ffffff',
  filter: '#ededee', filter_text: '#374151', viewer: '#000000',
} as const;
export const reviewColorsSchema = z.object({
  background: hex, card: hex, border: hex, heading: hex, text: hex,
  stars: hex, bar_fill: hex, bar_track: hex, verified: hex,
  button: hex, button_text: hex, filter: hex, filter_text: hex, viewer: hex,
}).partial();
export type ReviewColors = { -readonly [K in keyof typeof REVIEW_COLOR_DEFAULTS]: string };

/** Apenas os números do resumo; nunca limita nem altera os comentários cadastrados. */
export const reviewSummarySchema = z.object({
  source: z.enum(['auto', 'manual']),
  rating: z.number().min(0).max(5),
  count: int(0, 10_000_000),
});
export type ProductReviewSummary = z.infer<typeof reviewSummarySchema>;


/** Nota agregada real de outra plataforma, por produto, sempre com a fonte identificada. */
export const externalRatingSchema = z.object({ rating: z.number().min(1).max(5), count: int(1, 10_000_000).optional(), source: z.string().trim().min(2, 'Informe a fonte.').max(40) });
export type ExternalRating = z.infer<typeof externalRatingSchema>;

const nearTitleLook = z.object({
  enabled: z.boolean().optional(), position: z.enum(['above', 'below']).optional(),
  star_color: hex.optional(), star_size: int(10, 28).optional(), rating_color: hex.optional(), text_size: int(11, 20).optional(), count_color: hex.optional(),
  show_count: z.boolean().optional(), spacing: int(0, 32).optional(),
});
export const productReviewsSchema = z.object({
  colors: reviewColorsSchema.optional(),
  hide_when_custom: z.boolean().optional(), show_highlights: z.boolean().optional(),
  near_title: nearTitleLook.optional(), external_enabled: z.boolean().optional(),
  external: z.record(z.string().uuid(), externalRatingSchema).optional(),
});
export type ProductReviewsConfig = z.infer<typeof productReviewsSchema>;
export function resolveReviewColors(cfg?: ProductReviewsConfig): ReviewColors {
  const colors: ReviewColors = { ...REVIEW_COLOR_DEFAULTS };
  const saved = reviewColorsSchema.parse(cfg?.colors ?? {});
  for (const key of Object.keys(colors) as (keyof ReviewColors)[]) if (saved[key] !== undefined) colors[key] = saved[key];
  return colors;
}
export function resolveNearTitleReviewLook(cfg?: ProductReviewsConfig) {
  const look = { position: 'below' as 'above' | 'below', star_color: '#f5a623', star_size: 16, rating_color: '#440125', text_size: 14, count_color: '#6d6473', show_count: true, spacing: 10 };
  for (const [key, value] of Object.entries(cfg?.near_title ?? {})) if (value !== undefined && key in look) (look as Record<string, unknown>)[key] = value;
  return look;
}

/** Avaliações visíveis do próprio produto (ocultas fora; fixadas primeiro). Nunca altera o texto salvo. */
export function visibleReviews(product: Pick<Product, 'reviews'>): Review[] {
  return sortReviewsPinnedFirst((product.reviews ?? []).filter((r) => r && !r.hidden));
}

/**
 * Resumo real do produto: nota média e total vêm somente das avaliações cadastradas nele
 * (resumo do servidor quando a página recebeu só a 1ª leva). Valores manuais do cadastro não entram.
 */
export function realReviewSummary(product: Pick<Product, 'reviews' | 'reviews_meta'>): { rating: number; count: number } {
  const meta = product.reviews_meta;
  if (meta) return { rating: meta.rated ? round1(meta.avg) : 0, count: Math.max(0, meta.total) };
  const list = visibleReviews(product);
  const rated = list.filter((r) => Number.isFinite(Number(r.rating)) && Number(r.rating) > 0);
  const avg = rated.length ? rated.reduce((a, r) => a + Number(r.rating), 0) / rated.length : 0;
  return { rating: round1(Math.min(5, avg)), count: list.length };
}
const round1 = (n: number) => Math.round(n * 10) / 10;

/** Um único resumo compartilhado pelo título e pela seção de avaliações. Legados continuam automáticos. */
export function shownReviewSummary(product: Pick<Product, 'reviews' | 'reviews_meta' | 'display'>): { rating: number; count: number; manual: boolean } {
  const setting = reviewSummarySchema.safeParse(product.display?.review_summary);
  if (setting.success && setting.data.source === 'manual') {
    return { rating: round1(setting.data.rating), count: setting.data.count, manual: true };
  }
  return { ...realReviewSummary(product), manual: false };
}

/** Nota no formato brasileiro (4,8) ou com ponto (4.8), sempre com uma casa decimal. */
export function formatRating(n: number, decimal: 'comma' | 'dot' = 'comma'): string {
  const s = (Math.round(Math.min(5, Math.max(0, n)) * 10) / 10).toFixed(1);
  return decimal === 'comma' ? s.replace('.', ',') : s;
}
/** 1.250 · 128 · 10 */
export function formatCount(n: number): string {
  return Math.max(0, Math.round(n)).toLocaleString('pt-BR');
}
export function countLabel(n: number): string {
  return n === 1 ? 'avaliação' : 'avaliações';
}

/** Nota externa do produto — só quando ativada e com fonte informada; nunca se mistura à nota da loja. */
export function externalRatingFor(cfg: ProductReviewsConfig | undefined, productId: string): ExternalRating | null {
  if (!cfg?.external_enabled) return null;
  const e = cfg.external?.[productId];
  const ok = e ? externalRatingSchema.safeParse(e) : null;
  return ok?.success ? ok.data : null;
}


/** Localização real da avaliação (ou do pedido), quando existe. */
export function reviewLocation(r: Review): string {
  const city = (r.city || r.order_city || '').trim();
  const state = (r.state || r.order_state || '').trim();
  return [city, state].filter(Boolean).join(', ');
}

/** Compra confirmada: usa só a marcação já existente no cadastro da avaliação. */
export function reviewConfirmed(r: Review): boolean {
  return r.confirmed === true;
}

/** Evita duas seções de avaliações: opção de esconder quando a página personalizada já tem as suas. */
export function hideForCustomReviews(cfg: ProductReviewsConfig | undefined, customHasReviews: boolean): boolean {
  return cfg?.hide_when_custom === true && customHasReviews;
}

/** Resumo próximo ao nome: com Tema Vision usa o mesmo interruptor da Compra e pagamento. */
export function nearTitleVisible(cfg: ProductReviewsConfig | undefined, vision: { rating_show: boolean } | null): boolean {
  return vision ? vision.rating_show : cfg?.near_title?.enabled ?? true;
}


/** Mantém só notas externas de produtos desta loja (publicação). */
export function keepStoreExternal(cfg: ProductReviewsConfig, owned: string[]): ProductReviewsConfig {
  if (!cfg.external) return cfg;
  const set = new Set(owned);
  return { ...cfg, external: Object.fromEntries(Object.entries(cfg.external).filter(([id]) => set.has(id))) };
}

export type ReviewMediaItem = { type: 'image' | 'video'; url: string };
export function reviewMediaItems(r: Review): ReviewMediaItem[] {
  return [...(r.photos ?? []).filter(Boolean).map(url => ({ type: 'image' as const, url })), ...(r.videos ?? []).filter(Boolean).map(url => ({ type: 'video' as const, url }))];
}
export function filterReviews(reviews: Review[], filter: ReviewFilter): Review[] {
  if (filter === 'all') return reviews;
  if (filter === 'media') return reviews.filter(r => reviewMediaItems(r).length > 0);
  return reviews.filter(r => Math.round(Number(r.rating)) === Number(filter));
}
export function distributionOf(list: Review[]): [number, number, number, number, number] {
  const d: [number, number, number, number, number] = [0, 0, 0, 0, 0];
  for (const r of list) { const n = Math.round(Number(r.rating)); if (n >= 1 && n <= 5) d[n - 1] = (d[n - 1] ?? 0) + 1; }
  return d;
}
export function ratingDistribution(product: Pick<Product, 'reviews' | 'reviews_meta'>): number[] {
  return product.reviews_meta?.dist?.length === 5 ? product.reviews_meta.dist : distributionOf(visibleReviews(product));
}
export function sortReviews(list: Review[], sort: ReviewSort): Review[] {
  const base = sortReviewsPinnedFirst(list);
  if (sort === 'default') return base;
  const key = (r: Review) => sort === 'rating' ? Number(r.rating) || 0 : reviewMediaItems(r).length > 0 ? 1 : 0;
  return base.map((r, i) => ({ r, i })).sort((a, b) => Number(!!b.r.pinned) - Number(!!a.r.pinned) || key(b.r) - key(a.r) || a.i - b.i).map(x => x.r);
}
/** Stable masonry lanes; expanding a card or loading an image never reorders its neighbours. */
export function reviewColumns(list: Review[], count: number): Review[][] {
  const columns: Review[][] = Array.from({ length: count }, () => []);
  const heights = columns.map(() => 0);
  for (const review of list) {
    const lane = heights.indexOf(Math.min(...heights));
    columns[lane]!.push(review);
    heights[lane]! += (reviewMediaItems(review).length ? 14 : 0) + 4 + Math.min(4, Math.max(1, Math.ceil(review.text.length / 24)));
  }
  return columns;
}
