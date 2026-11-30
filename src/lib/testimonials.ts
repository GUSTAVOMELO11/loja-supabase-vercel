import { z } from 'zod';

/**
 * Seção "Depoimentos (Avaliações)" da Página inicial.
 * Cada item é um depoimento real digitado pelo administrador ("manual") ou uma referência a uma avaliação
 * já cadastrada em um produto ("review"). Referências nunca copiam nem alteram a avaliação original:
 * guardam só o produto e uma chave da avaliação, resolvida na hora de exibir.
 */
const color = z.string().regex(/^#[0-9a-f]{6}$/i).optional();
const image = z.string().max(1000).refine(v => !v || /^\/(?!\/)/.test(v) || /^https:\/\//i.test(v), 'Use um endereço interno ou HTTPS.');

export const testimonialItemSchema = z.object({
  id: z.string().min(1).max(80), source: z.enum(['manual', 'review']), hidden: z.boolean(),
  name: z.string().max(80).optional(), text: z.string().max(1200).optional(),
  rating: z.number().int().min(1).max(5).optional(), image: image.optional(),
  show_initials: z.boolean(), product_id: z.string().max(80).optional(),
  review_key: z.string().max(40).optional(), use_review_photo: z.boolean().optional(),
});
export type TestimonialItem = z.infer<typeof testimonialItemSchema>;

export const TESTIMONIAL_INTERVALS = [3000, 5000, 8000, 10000] as const;
export const MAX_TESTIMONIALS = 60;

export const testimonialsSchema = z.object({
  items: z.array(testimonialItemSchema).max(MAX_TESTIMONIALS),
  display: z.enum(['carousel', 'list']),
  show_stars: z.boolean(), show_initials: z.boolean(), show_product: z.boolean(), show_icon: z.boolean(),
  highlight_last_word: z.boolean(),
  per_view_mobile: z.number().int().min(1).max(2), per_view_desktop: z.number().int().min(1).max(4),
  dots: z.boolean(), autoplay: z.boolean(), interval: z.number().int().min(3000).max(10000),
  title_font: z.enum(['heading', 'body']), title_weight: z.number().int().min(400).max(900),
  accent: color, card_bg: color, text_color: color, name_color: color, initials_color: color, circle_color: color,
  star_color: color, dot_active: color, dot_inactive: color, border_color: color,
  border_width: z.number().int().min(0).max(4), shadow: z.enum(['none', 'small', 'medium']),
  card_radius: z.number().int().min(0).max(40), text_size: z.number().int().min(12).max(22),
  star_size: z.number().int().min(10).max(32), star_gap: z.number().int().min(0).max(12),
  dot_size: z.number().int().min(6).max(16), dot_gap: z.number().int().min(4).max(20),
  padding_top: z.number().int().min(0).max(120), padding_bottom: z.number().int().min(0).max(120),
  card_gap: z.number().int().min(0).max(48), card_padding: z.number().int().min(8).max(48),
  max_width: z.number().int().min(320).max(1400), card_min_height: z.number().int().min(0).max(480),
});
export type Testimonials = z.infer<typeof testimonialsSchema>;

/** Visual padrão da referência; começa sem nenhum depoimento — nada é inventado. */
export const DEFAULT_TESTIMONIALS: Testimonials = {
  items: [], display: 'carousel',
  show_stars: true, show_initials: true, show_product: true, show_icon: true, highlight_last_word: true,
  per_view_mobile: 1, per_view_desktop: 3, dots: true, autoplay: true, interval: 5000,
  title_font: 'heading', title_weight: 800,
  accent: '#6a2bb8', card_bg: '#ffffff', text_color: '#4a4458', name_color: '#1d1530', initials_color: '#ffffff',
  circle_color: '#7b4bb3', star_color: '#f5b301', dot_active: '#6a2bb8', dot_inactive: '#d9c8f0', border_color: '#efe8f7',
  border_width: 0, shadow: 'small', card_radius: 18, text_size: 15,
  star_size: 18, star_gap: 3, dot_size: 10, dot_gap: 8,
  padding_top: 36, padding_bottom: 36, card_gap: 16, card_padding: 20, max_width: 1120, card_min_height: 0,
};

export type ReviewLike = { name?: string | null; date?: string | null; text?: string | null };
/** Chave estável de uma avaliação de produto (nome, data e texto). Se a avaliação for editada, a referência deixa de aparecer em vez de mostrar texto antigo. */
export function reviewKey(review: ReviewLike): string {
  const source = `${(review.name ?? '').trim()}\u0001${(review.date ?? '').trim()}\u0001${(review.text ?? '').trim()}`;
  let hash = 0x811c9dc5;
  for (let i = 0; i < source.length; i++) { hash ^= source.charCodeAt(i); hash = Math.imul(hash, 0x01000193); }
  return `r${(hash >>> 0).toString(36)}${source.length.toString(36)}`;
}

/** Iniciais no formato da referência: "Mariana Silva" → "M.S". */
export function customerInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '';
  const first = words[0]!.charAt(0), last = words.length > 1 ? words[words.length - 1]!.charAt(0) : '';
  return [first, last].filter(Boolean).join('.').toLocaleUpperCase('pt-BR');
}

export type ReviewSource = { id: string; reviews: { key: string; name: string; rating: number; text: string; avatar?: string | null }[] };
export type ResolvedTestimonial = { id: string; name: string; text: string; rating: number; photo: string | null; initials: string | null; product_id: string | null };

/** Depoimentos visíveis, na ordem do painel. Itens ocultos, incompletos ou cuja avaliação original não existe mais ficam de fora. */
export function resolveTestimonials(config: Pick<Testimonials, 'items' | 'show_initials'>, sources: ReviewSource[]): ResolvedTestimonial[] {
  const byProduct = new Map(sources.map(s => [s.id, s]));
  return config.items.flatMap((item): ResolvedTestimonial[] => {
    if (item.hidden) return [];
    const initials = (name: string) => (config.show_initials && item.show_initials ? customerInitials(name) || null : null);
    if (item.source === 'manual') {
      const name = item.name?.trim() ?? '', text = item.text?.trim() ?? '';
      if (!name || !text || !item.rating) return [];
      return [{ id: item.id, name, text, rating: item.rating, photo: item.image || null, initials: initials(name), product_id: item.product_id || null }];
    }
    const review = item.product_id && item.review_key ? byProduct.get(item.product_id)?.reviews.find(r => r.key === item.review_key) : undefined;
    const rating = Math.round(Number(review?.rating));
    if (!review || !review.name.trim() || !review.text.trim() || !(rating >= 1 && rating <= 5)) return [];
    return [{ id: item.id, name: review.name.trim(), text: review.text.trim(), rating, photo: item.use_review_photo && review.avatar ? review.avatar : null, initials: initials(review.name), product_id: item.product_id ?? null }];
  });
}

/** IDs dos produtos cujas avaliações a seção referencia (para buscar só o necessário). */
export function referencedReviewProducts(config: Pick<Testimonials, 'items'>): string[] {
  return [...new Set(config.items.flatMap(i => (i.source === 'review' && i.product_id ? [i.product_id] : [])))].sort();
}
