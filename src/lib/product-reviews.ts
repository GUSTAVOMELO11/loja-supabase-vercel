/**
 * Página de produto › "Avaliações" (antiga "Avaliações e destaques"): aparência global opcional em
 * `home.product_reviews`. Os dados continuam sendo as avaliações cadastradas em cada produto — este
 * arquivo só decide a apresentação. Ausente = modelo Clássico; `enabled` é legado e ignorado.
 * Seguro para navegador e servidor.
 */
import { z } from 'zod';
import type { Product, Review } from './product-types';
import { sortReviewsPinnedFirst } from './product-types';
import { REVIEW_MODELS, galleryLookSchema } from './product-reviews-gallery';

const hex = z.string().regex(/^#[0-9a-f]{6}$/i);
const int = (min: number, max: number) => z.number().int().min(min).max(max);

export const REVIEW_FORMATS = ['list', 'carousel', 'grid'] as const;
export type ReviewFormat = (typeof REVIEW_FORMATS)[number];
export const MEDIA_POSITIONS = ['left', 'top', 'bottom'] as const;
export type MediaPosition = (typeof MEDIA_POSITIONS)[number];
/** Limites de desempenho: o servidor entrega no máximo 20 avaliações por leva. */
export const REVIEWS_BATCH_MAX = 20;

/** Apenas os números do resumo; nunca limita nem altera os comentários cadastrados. */
export const reviewSummarySchema = z.object({
  source: z.enum(['auto', 'manual']),
  rating: z.number().min(0).max(5),
  count: int(0, 10_000_000),
});
export type ProductReviewSummary = z.infer<typeof reviewSummarySchema>;

const sectionLook = z.object({ bg: hex.optional(), full_bleed: z.boolean().optional(), padding_top: int(0, 120).optional(), padding_bottom: int(0, 120).optional(), padding_x: int(0, 40).optional(), margin_top: int(0, 120).optional() });
const summaryLook = z.object({
  show: z.boolean().optional(), show_rating: z.boolean().optional(), show_stars: z.boolean().optional(), show_count: z.boolean().optional(), show_icon: z.boolean().optional(),
  title: z.string().max(60).optional(), count_prefix: z.string().max(30).optional(), decimal: z.enum(['comma', 'dot']).optional(),
  rating_color: hex.optional(), rating_size: int(24, 80).optional(), star_color: hex.optional(), star_size: int(10, 32).optional(),
  title_color: hex.optional(), title_size: int(12, 32).optional(), subtitle_color: hex.optional(), count_color: hex.optional(), count_size: int(10, 22).optional(),
  icon_color: hex.optional(), bg: hex.optional(), border_color: hex.optional(), border_width: int(0, 6).optional(), radius: int(0, 40).optional(), padding: int(8, 40).optional(),
});
const cardsLook = z.object({
  bg: hex.optional(), border_color: hex.optional(), border_width: int(0, 6).optional(), radius: int(0, 40).optional(), shadow: int(0, 3).optional(),
  gap: int(4, 40).optional(), padding: int(8, 36).optional(), width: int(60, 100).optional(), grid_columns: int(2, 4).optional(),
  text_color: hex.optional(), text_size: int(11, 20).optional(), text_weight: z.union([z.literal(400), z.literal(500), z.literal(600)]).optional(),
  name_color: hex.optional(), name_size: int(11, 20).optional(), date_color: hex.optional(), location_color: hex.optional(),
  divider_color: hex.optional(), icon_color: hex.optional(), star_color: hex.optional(), star_size: int(10, 28).optional(),
  show_stars: z.boolean().optional(), show_quote: z.boolean().optional(), show_divider: z.boolean().optional(), show_avatar: z.boolean().optional(),
  show_date: z.boolean().optional(), show_location: z.boolean().optional(), lines: int(0, 10).optional(),
});
const mediaLook = z.object({ show: z.boolean().optional(), position: z.enum(MEDIA_POSITIONS).optional(), width: int(28, 50).optional(), radius: int(0, 32).optional() });
const verifiedLook = z.object({
  show: z.boolean().optional(), bg: hex.optional(), text_color: hex.optional(), icon_color: hex.optional(), text_size: int(9, 16).optional(), icon_size: int(10, 20).optional(),
  border_color: hex.optional(), border_width: int(0, 3).optional(), radius: int(0, 999).optional(), padding_x: int(4, 20).optional(), padding_y: int(2, 10).optional(),
});
const displayLook = z.object({ format: z.enum(REVIEW_FORMATS).optional(), initial: int(1, REVIEWS_BATCH_MAX).optional(), step: int(1, REVIEWS_BATCH_MAX).optional(), arrows: z.boolean().optional(), dots: z.boolean().optional() });
const moreLook = z.object({
  enabled: z.boolean().optional(), text: z.string().max(40).optional(), bg: hex.optional(), text_color: hex.optional(), border_color: hex.optional(), border_width: int(0, 4).optional(),
  radius: int(0, 999).optional(), size: int(11, 20).optional(), align: z.enum(['left', 'center', 'right', 'full']).optional(), spacing_top: int(0, 60).optional(), spacing_bottom: int(0, 60).optional(),
});
/** Nota agregada real de outra plataforma, por produto, sempre com a fonte identificada. */
export const externalRatingSchema = z.object({ rating: z.number().min(1).max(5), count: int(1, 10_000_000).optional(), source: z.string().trim().min(2, 'Informe a fonte.').max(40) });
export type ExternalRating = z.infer<typeof externalRatingSchema>;
const nearTitleLook = z.object({
  /** Legado: ignorado — o resumo tem um único modelo com cinco estrelas. */
  model: z.enum(['classic', 'compact']).optional(), enabled: z.boolean().optional(), position: z.enum(['above', 'below']).optional(),
  star_color: hex.optional(), star_size: int(10, 28).optional(), rating_color: hex.optional(), text_size: int(11, 20).optional(), count_color: hex.optional(),
  show_count: z.boolean().optional(), spacing: int(0, 32).optional(),
});

export const productReviewsSchema = z.object({
  /** Legado: aceito por compatibilidade, ignorado. */
  enabled: z.boolean().optional(),
  /** Modelo visual: ausente = clássico (o de hoje). */
  model: z.enum(REVIEW_MODELS).optional(),
  gallery: galleryLookSchema.optional(),
  hide_when_custom: z.boolean().optional(),
  show_highlights: z.boolean().optional(),
  section: sectionLook.optional(), summary: summaryLook.optional(), cards: cardsLook.optional(), media: mediaLook.optional(),
  verified: verifiedLook.optional(), display: displayLook.optional(), more: moreLook.optional(), near_title: nearTitleLook.optional(),
  external_enabled: z.boolean().optional(),
  external: z.record(z.string().uuid(), externalRatingSchema).optional(),
});
export type ProductReviewsConfig = z.infer<typeof productReviewsSchema>;

export const REVIEWS_DEFAULTS = {
  section: { bg: '#f7f0fb', full_bleed: true, padding_top: 28, padding_bottom: 32, padding_x: 12, margin_top: 40 },
  summary: { show: true, show_rating: true, show_stars: true, show_count: true, show_icon: true, title: 'Avaliações de clientes', count_prefix: 'Baseado em', decimal: 'comma' as 'comma' | 'dot',
    rating_color: '#440125', rating_size: 48, star_color: '#f5a623', star_size: 20, title_color: '#440125', title_size: 17, subtitle_color: '#5f5566', count_color: '#5f5566', count_size: 14,
    icon_color: '#8815b2', bg: '#efe2f7', border_color: '#e4d2f0', border_width: 1, radius: 22, padding: 16 },
  cards: { bg: '#ffffff', border_color: '#efe6f4', border_width: 1, radius: 20, shadow: 1, gap: 14, padding: 14, width: 100, grid_columns: 3,
    text_color: '#2b2230', text_size: 14, text_weight: 400 as 400 | 500 | 600, name_color: '#440125', name_size: 14, date_color: '#8a8190', location_color: '#6d6473',
    divider_color: '#ece4f1', icon_color: '#b48ad0', star_color: '#f5a623', star_size: 15,
    show_stars: true, show_quote: true, show_divider: true, show_avatar: true, show_date: false, show_location: true, lines: 6 },
  media: { show: true, position: 'left' as MediaPosition, width: 38, radius: 14 },
  verified: { show: true, bg: '#e8f7ec', text_color: '#2e7d32', icon_color: '#2e7d32', text_size: 11, icon_size: 13, border_color: '#c9ebd2', border_width: 0, radius: 999, padding_x: 9, padding_y: 4 },
  display: { format: 'list' as ReviewFormat, initial: 4, step: 4, arrows: true, dots: true },
  more: { enabled: true, text: 'Ver mais avaliações', bg: '#ffffff', text_color: '#440125', border_color: '#440125', border_width: 1, radius: 999, size: 14, align: 'center' as 'left' | 'center' | 'right' | 'full', spacing_top: 18, spacing_bottom: 0 },
  near_title: { position: 'below' as 'above' | 'below', star_color: '#f5a623', star_size: 16, rating_color: '#440125', text_size: 14, count_color: '#6d6473', show_count: true, spacing: 10 },
};
type D = typeof REVIEWS_DEFAULTS;
export type ReviewsLook = { [K in keyof D]: D[K] };

/** Modelos ativos: só Clássico e Galeria Premium. O antigo seletor com abas foi removido;
 * `enabled` salvo em rascunhos/publicações antigas é aceito e ignorado (sem apagar dados). */
export function reviewsModelOn(_cfg?: ProductReviewsConfig | undefined): boolean {
  return true;
}

export function resolveReviewsLook(cfg: ProductReviewsConfig | undefined): ReviewsLook {
  const D = REVIEWS_DEFAULTS, c = cfg ?? {};
  return {
    section: merge(D.section, c.section), summary: merge(D.summary, c.summary), cards: merge(D.cards, c.cards),
    media: merge(D.media, c.media), verified: merge(D.verified, c.verified), display: merge(D.display, c.display),
    more: merge(D.more, c.more), near_title: merge(D.near_title, c.near_title),
  };
}
/** Valores ausentes ficam com o padrão; só chaves conhecidas do padrão entram. */
function merge<T extends object>(defaults: T, o: object | undefined): T {
  const out = { ...defaults } as Record<string, unknown>;
  for (const [k, v] of Object.entries(o ?? {})) if (v !== undefined && k in defaults) out[k] = v;
  return out as T;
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

/** Um único resumo para o título e os dois modelos da seção. Legados continuam automáticos. */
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

/** Quantas avaliações mostrar: inicial, e quanto somar a cada "Ver mais", sem passar do total. */
export function initialShown(look: ReviewsLook, total: number): number {
  return Math.min(total, clampBatch(look.display.initial));
}
export function nextShown(current: number, look: ReviewsLook, total: number): number {
  return Math.min(total, current + clampBatch(look.display.step));
}
export function showMoreButton(look: ReviewsLook, shown: number, total: number): boolean {
  return look.more.enabled && shown < total;
}
function clampBatch(n: number): number {
  return Math.max(1, Math.min(REVIEWS_BATCH_MAX, Math.round(Number(n) || 1)));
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
  return reviewsModelOn(cfg) && cfg?.hide_when_custom === true && customHasReviews;
}

/** Resumo próximo ao nome: com Tema Vision usa o mesmo interruptor da Compra e pagamento. */
export function nearTitleVisible(cfg: ProductReviewsConfig | undefined, vision: { rating_show: boolean } | null): boolean {
  return vision ? vision.rating_show : cfg?.near_title?.enabled ?? true;
}

const SHADOWS = ['none', '0 1px 3px rgba(40,10,50,0.06)', '0 6px 18px -8px rgba(40,10,50,0.18)', '0 14px 34px -12px rgba(40,10,50,0.28)'];
export function cardShadow(level: number): string {
  return SHADOWS[Math.max(0, Math.min(3, Math.round(level)))] ?? 'none';
}

/** Mantém só notas externas de produtos desta loja (publicação). */
export function keepStoreExternal(cfg: ProductReviewsConfig, owned: string[]): ProductReviewsConfig {
  if (!cfg.external) return cfg;
  const set = new Set(owned);
  return { ...cfg, external: Object.fromEntries(Object.entries(cfg.external).filter(([id]) => set.has(id))) };
}
