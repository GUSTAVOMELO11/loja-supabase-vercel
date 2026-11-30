/**
 * Página de produto > Galeria de imagens: card visual opcional em `home.product_gallery`.
 * Ausente ou desligado = galeria exatamente como hoje. Arquivo seguro para navegador e servidor.
 */
import { z } from 'zod';
import { galleryBadgeSchema, productBadgesSchema } from './gallery-badge';

const hex = z.string().regex(/^#[0-9a-f]{6}$/i);
const int = (min: number, max: number) => z.number().int().min(min).max(max);

export const galleryCardSchema = z.object({
  enabled: z.boolean().optional(),
  bg: hex.optional(),
  border_color: hex.optional(),
  border_width: int(0, 6).optional(),
  radius: int(0, 40).optional(),
});

export const GALLERY_LAYOUTS = ['classic', 'thumbs'] as const;
export type GalleryLayout = (typeof GALLERY_LAYOUTS)[number];

export const productGallerySchema = z.object({
  card: galleryCardSchema.optional(),
  /** classic = carrossel com bolinhas (atual); thumbs = imagem grande + setas, contador e miniaturas. */
  layout: z.enum(GALLERY_LAYOUTS).optional(),
  thumb_accent: hex.optional(),
  /** Selo Promocional (todos os produtos) e selos próprios por produto. */
  badge: galleryBadgeSchema.optional(),
  product_badges: productBadgesSchema.optional(),
});

export type ProductGalleryConfig = z.infer<typeof productGallerySchema>;
export type GalleryCard = { enabled: boolean; bg: string; border_color: string; border_width: number; radius: number };

export const GALLERY_CARD_DEFAULTS: GalleryCard = { enabled: false, bg: '#ffffff', border_color: '#e5e5e5', border_width: 1, radius: 16 };

export function resolveGalleryCard(cfg: ProductGalleryConfig | undefined): GalleryCard {
  const c = cfg?.card ?? {}, D = GALLERY_CARD_DEFAULTS;
  return {
    enabled: c.enabled ?? D.enabled, bg: c.bg ?? D.bg, border_color: c.border_color ?? D.border_color,
    border_width: c.border_width ?? D.border_width, radius: c.radius ?? D.radius,
  };
}

export const GALLERY_THUMB_ACCENT = '#440125';

/** Modelo da galeria; ausente = clássico (como hoje). */
export function galleryLayout(cfg: ProductGalleryConfig | undefined): GalleryLayout {
  return cfg?.layout === 'thumbs' ? 'thumbs' : 'classic';
}

/** Card efetivo: o modelo com miniaturas sempre usa o card (mesmos controles de cor, borda e cantos). */
export function effectiveGalleryCard(cfg: ProductGalleryConfig | undefined): GalleryCard {
  const card = resolveGalleryCard(cfg);
  return galleryLayout(cfg) === 'thumbs' ? { ...card, enabled: true } : card;
}

/** Estilo inline do card; `null` quando desligado (galeria sem card, como hoje). */
export function galleryCardStyle(card: GalleryCard): { background: string; border: string; borderRadius: number } | null {
  if (!card.enabled) return null;
  return {
    background: card.bg,
    border: card.border_width > 0 ? `${card.border_width}px solid ${card.border_color}` : 'none',
    borderRadius: card.radius,
  };
}
