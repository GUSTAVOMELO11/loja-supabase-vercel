/**
 * Modelo "Avaliações Galeria Premium" da seção Avaliações (home.product_reviews.gallery).
 * Só apresentação: os dados são sempre as avaliações reais de cada produto. Seguro para navegador e servidor.
 */
import { z } from 'zod';
import type { Product, Review } from './product-types';
import { sortReviewsPinnedFirst } from './product-types';
import { FONT_OPTIONS, findFontFamily, findFontOption } from './store-fonts';

const hex = z.string().regex(/^#[0-9a-f]{6}$/i);
const int = (min: number, max: number) => z.number().int().min(min).max(max);
const font = z.string().refine((v) => v === 'inherit' || FONT_OPTIONS.some((o) => o.id === v));
const weight = z.union([z.literal(400), z.literal(500), z.literal(600), z.literal(700), z.literal(800)]);
const align = z.enum(['left', 'center', 'right']);

export const REVIEW_MODELS = ['classic', 'gallery'] as const;
export type ReviewModel = (typeof REVIEW_MODELS)[number];
export const GALLERY_LAYOUTS = ['mosaic', 'row', 'grid'] as const;
export const GALLERY_RATIOS = ['square', 'landscape', 'portrait'] as const;
export const VERIFIED_STYLES = ['text', 'pill', 'outline', 'filled'] as const;
export const VERIFIED_POSITIONS = ['below_name', 'beside_name', 'below_text'] as const;
export const REVIEW_SORTS = ['default', 'rating', 'media'] as const;
export type ReviewSort = (typeof REVIEW_SORTS)[number];

export const galleryLookSchema = z.object({
  // Título
  title_show: z.boolean(), title_text: z.string().max(60), title_font: font, title_size: int(14, 40), title_weight: weight, title_color: hex, title_align: align, title_margin_bottom: int(0, 60),
  // Card de resumo
  sum_show: z.boolean(), sum_bg: hex, sum_border_color: hex, sum_border_width: int(0, 6), sum_radius: int(0, 40), sum_shadow: int(0, 3), sum_width: int(60, 100), sum_padding: int(8, 48), sum_margin_bottom: int(0, 60), sum_align: align,
  avg_size: int(28, 96), avg_color: hex, sum_star_size: int(12, 40), sum_star_color: hex, count_size: int(10, 24), count_color: hex,
  // Barras
  bars_show: z.boolean(), bar_fill: hex, bar_track: hex, bar_height: int(4, 20), bar_radius: int(0, 20), bar_gap: int(2, 24), bar_num_size: int(10, 22), bar_num_color: hex, bar_star_color: hex, bar_star_size: int(10, 28),
  // Cards
  card_bg: hex, card_border_color: hex, card_border_width: int(0, 6), card_radius: int(0, 40), card_shadow: int(0, 3), card_width: int(60, 100), card_gap: int(4, 48), card_padding: int(8, 40),
  // Cliente
  avatar_show: z.boolean(), avatar_size: int(28, 80), avatar_bg: hex, avatar_color: hex, name_size: int(11, 24), name_weight: weight, name_color: hex,
  show_location: z.boolean(), location_color: hex, location_size: int(10, 20), show_variant: z.boolean(), variant_color: hex, variant_size: int(10, 20), info_gap: int(0, 24), show_date: z.boolean(),
  // Compra verificada
  verified_show: z.boolean(), verified_text: z.string().max(40), verified_icon_color: hex, verified_text_color: hex, verified_bg: hex, verified_font: font, verified_size: int(9, 20),
  verified_position: z.enum(VERIFIED_POSITIONS), verified_style: z.enum(VERIFIED_STYLES),
  // Texto
  text_font: font, text_size: int(11, 22), text_weight: weight, text_color: hex, text_line_height: int(12, 22), text_align: align, paragraph_gap: int(0, 24), text_lines: int(0, 12),
  // Estrelas
  stars_show: z.boolean(), star_color: hex, star_size: int(10, 32), star_gap: int(0, 10), star_align: z.enum(['right', 'below_name']),
  // Fotos e vídeos
  media_show: z.boolean(), media_layout: z.enum(GALLERY_LAYOUTS), media_size: int(80, 360), media_ratio: z.enum(GALLERY_RATIOS), media_radius: int(0, 32), media_gap: int(0, 20), media_max: int(1, 6), media_width: int(50, 100),
  more_bg: hex, more_color: hex, more_opacity: int(0, 100), viewer_bg: hex, viewer_opacity: int(50, 100),
  // Exibição
  initial: int(1, 20), step: int(1, 20), sort: z.enum(REVIEW_SORTS), section_align: align, padding_top: int(0, 120), padding_bottom: int(0, 120), padding_x: int(0, 40), bg: hex, more_text: z.string().max(40),
}).partial();
export type GalleryLookInput = z.infer<typeof galleryLookSchema>;

export const GALLERY_DEFAULTS = {
  title_show: true, title_text: 'Avaliações de clientes', title_font: 'inherit', title_size: 26, title_weight: 700 as 400 | 500 | 600 | 700 | 800, title_color: '#111827', title_align: 'left' as 'left' | 'center' | 'right', title_margin_bottom: 16,
  sum_show: true, sum_bg: '#ffffff', sum_border_color: '#e5e7eb', sum_border_width: 1, sum_radius: 16, sum_shadow: 1, sum_width: 100, sum_padding: 20, sum_margin_bottom: 18, sum_align: 'center' as 'left' | 'center' | 'right',
  avg_size: 56, avg_color: '#111827', sum_star_size: 22, sum_star_color: '#f5b301', count_size: 15, count_color: '#4b5563',
  bars_show: true, bar_fill: '#e8b100', bar_track: '#eef0f3', bar_height: 9, bar_radius: 20, bar_gap: 12, bar_num_size: 14, bar_num_color: '#374151', bar_star_color: '#f5b301', bar_star_size: 15,
  card_bg: '#ffffff', card_border_color: '#e5e7eb', card_border_width: 1, card_radius: 16, card_shadow: 0, card_width: 100, card_gap: 14, card_padding: 16,
  avatar_show: true, avatar_size: 44, avatar_bg: '#eef0f4', avatar_color: '#1e4f8f', name_size: 15, name_weight: 700 as 400 | 500 | 600 | 700 | 800, name_color: '#111827',
  show_location: true, location_color: '#6b7280', location_size: 13, show_variant: true, variant_color: '#6b7280', variant_size: 12, info_gap: 2, show_date: false,
  verified_show: true, verified_text: 'Compra verificada', verified_icon_color: '#1d5fb0', verified_text_color: '#1d5fb0', verified_bg: '#e8f0fb', verified_font: 'inherit', verified_size: 13,
  verified_position: 'below_name' as (typeof VERIFIED_POSITIONS)[number], verified_style: 'text' as (typeof VERIFIED_STYLES)[number],
  text_font: 'inherit', text_size: 15, text_weight: 400 as 400 | 500 | 600 | 700 | 800, text_color: '#374151', text_line_height: 15, text_align: 'left' as 'left' | 'center' | 'right', paragraph_gap: 8, text_lines: 0,
  stars_show: true, star_color: '#f5b301', star_size: 18, star_gap: 2, star_align: 'right' as 'right' | 'below_name',
  media_show: true, media_layout: 'mosaic' as (typeof GALLERY_LAYOUTS)[number], media_size: 150, media_ratio: 'landscape' as (typeof GALLERY_RATIOS)[number], media_radius: 12, media_gap: 6, media_max: 4, media_width: 80,
  more_bg: '#111827', more_color: '#ffffff', more_opacity: 55, viewer_bg: '#000000', viewer_opacity: 92,
  initial: 4, step: 4, sort: 'default' as ReviewSort, section_align: 'center' as 'left' | 'center' | 'right', padding_top: 24, padding_bottom: 32, padding_x: 12, bg: '#ffffff', more_text: 'Ver mais avaliações',
};
export type GalleryLook = typeof GALLERY_DEFAULTS;

export function resolveGalleryLook(input: GalleryLookInput | undefined): GalleryLook {
  const out = { ...GALLERY_DEFAULTS } as Record<string, unknown>;
  for (const [k, v] of Object.entries(input ?? {})) if (v !== undefined && k in GALLERY_DEFAULTS) out[k] = v;
  return out as GalleryLook;
}

/** Fonte escolhida ou a da loja (herdar). */
export function galleryFont(id: string, heading = false): string {
  return findFontFamily(findFontOption(id === 'inherit' ? undefined : id).family)?.stack
    ?? (heading ? 'var(--store-font-heading, var(--font-sn-display))' : 'var(--store-font-body, var(--font-sn-body))');
}

/** Contagem de notas 1..5 (índice 0 = 1 estrela), só das avaliações reais visíveis. */
export function ratingDistribution(product: Pick<Product, 'reviews' | 'reviews_meta'>): [number, number, number, number, number] {
  const meta = product.reviews_meta?.dist;
  if (meta && meta.length === 5) return [meta[0] ?? 0, meta[1] ?? 0, meta[2] ?? 0, meta[3] ?? 0, meta[4] ?? 0];
  return distributionOf((product.reviews ?? []).filter((r) => r && !r.hidden));
}
export function distributionOf(list: Review[]): [number, number, number, number, number] {
  const d: [number, number, number, number, number] = [0, 0, 0, 0, 0];
  for (const r of list) {
    const n = Math.round(Number(r.rating));
    if (n >= 1 && n <= 5) d[n - 1] = (d[n - 1] ?? 0) + 1;
  }
  return d;
}

/** Iniciais para o avatar ("Patrícia Fontes" → "PF"). */
export function initials(name: string): string {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  const first = parts[0]!.charAt(0), last = parts.length > 1 ? parts[parts.length - 1]!.charAt(0) : '';
  return (first + last).toUpperCase();
}

export type MediaItem = { type: 'image' | 'video'; url: string };
export function reviewMediaItems(r: Review): MediaItem[] {
  return [...(r.photos ?? []).filter(Boolean).map((url) => ({ type: 'image' as const, url })), ...(r.videos ?? []).filter(Boolean).map((url) => ({ type: 'video' as const, url }))];
}

/** Quantas miniaturas aparecem e quantas ficam no "+X". O mosaico mostra no máximo 5. */
export function visibleMedia(total: number, layout: GalleryLook['media_layout'], max: number): { shown: number; extra: number } {
  const cap = Math.max(1, Math.min(layout === 'mosaic' ? 5 : 6, Math.round(max)));
  const shown = Math.min(total, cap);
  return { shown, extra: Math.max(0, total - shown) };
}

/** Ordenação das avaliações (fixadas sempre primeiro). */
export function sortReviews(list: Review[], sort: ReviewSort): Review[] {
  const base = sortReviewsPinnedFirst(list);
  if (sort === 'default') return base;
  const key = (r: Review) => (sort === 'rating' ? Number(r.rating) || 0 : reviewMediaItems(r).length > 0 ? 1 : 0);
  return base.map((r, i) => ({ r, i })).sort((a, b) => Number(!!b.r.pinned) - Number(!!a.r.pinned) || key(b.r) - key(a.r) || a.i - b.i).map((x) => x.r);
}

export function galleryFontIds(l: GalleryLook): string[] {
  return [l.title_font, l.text_font, l.verified_font].map((id) => findFontOption(id === 'inherit' ? undefined : id).family).filter((f): f is string => !!f);
}
