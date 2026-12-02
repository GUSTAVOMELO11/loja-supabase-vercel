/**
 * Página de produto > Galeria de imagens: card visual opcional em `home.product_gallery`.
 * A galeria com miniaturas é o único modelo. Arquivo seguro para navegador e servidor.
 */
import { z } from 'zod';
import { galleryBadgeSchema, productBadgesSchema } from './gallery-badge';

const hex = z.string().regex(/^#[0-9a-f]{6}$/i);
const int = (min: number, max: number) => z.number().int().min(min).max(max);

export const galleryCardSchema = z.object({
  bg: hex.optional(),
  border_color: hex.optional(),
  border_width: int(0, 6).optional(),
  radius: int(0, 40).optional(),
});

export const productGallerySchema = z.object({
  card: galleryCardSchema.optional(),
  /** Saved retired model values normalize to the sole supported presentation. */
  layout: z.literal('thumbs').catch('thumbs').optional(),
  thumb_accent: hex.optional(),
  /** Selo Promocional (todos os produtos) e selos próprios por produto. */
  badge: galleryBadgeSchema.optional(),
  product_badges: productBadgesSchema.optional(),
});

export type ProductGalleryConfig = z.infer<typeof productGallerySchema>;
export type GalleryCard = { bg: string; border_color: string; border_width: number; radius: number };

export const GALLERY_CARD_DEFAULTS: GalleryCard = { bg: '#ffffff', border_color: '#e5e5e5', border_width: 1, radius: 16 };

export function resolveGalleryCard(cfg: ProductGalleryConfig | undefined): GalleryCard {
  const c = cfg?.card ?? {}, D = GALLERY_CARD_DEFAULTS;
  return {
    bg: c.bg ?? D.bg, border_color: c.border_color ?? D.border_color,
    border_width: c.border_width ?? D.border_width, radius: c.radius ?? D.radius,
  };
}

export const GALLERY_THUMB_ACCENT = '#440125';

/** Estilo inline do card da galeria com miniaturas. */
export function galleryCardStyle(card: GalleryCard): { background: string; border: string; borderRadius: number } {
  return {
    background: card.bg,
    border: card.border_width > 0 ? `${card.border_width}px solid ${card.border_color}` : 'none',
    borderRadius: card.radius,
  };
}
