/**
 * Selo Promocional da Galeria (Página de produto > Galeria de imagens e vídeos).
 * Opcional em `home.product_gallery.badge` (todos os produtos) e
 * `home.product_gallery.product_badges[productId]` (selo próprio de um produto).
 * Ausente/desligado = galeria exatamente como hoje. Texto sempre digitado pelo lojista.
 */
import { z } from 'zod';
import { TICKER_ICONS, type TickerIcon } from './announcement-ticker';
import { FONT_OPTIONS } from './store-fonts';

const hex = z.string().regex(/^#[0-9a-f]{6}$/i);
const int = (min: number, max: number) => z.number().int().min(min).max(max);
const iconIds = TICKER_ICONS.map(i => i[0]) as [TickerIcon, ...TickerIcon[]];
const font = z.string().refine(v => v === 'inherit' || FONT_OPTIONS.some(o => o.id === v));

const deviceSchema = z.object({
  show: z.boolean().optional(),
  text_size: int(8, 24).optional(),
  icon_size: int(8, 32).optional(),
  height: int(0, 64).optional(),
  width: int(0, 320).optional(),
  left: int(0, 60).optional(),
  bottom: int(0, 60).optional(),
});

export const galleryBadgeSchema = z.object({
  enabled: z.boolean().optional(),
  text: z.string().max(40).optional(),
  icon: z.enum(iconIds).nullable().optional(),
  icon_color: hex.optional(),
  icon_bg: hex.nullable().optional(),
  icon_stroke: z.number().min(1).max(3).optional(),
  bg: hex.optional(),
  bg_opacity: int(0, 100).optional(),
  text_color: hex.optional(),
  font: font.optional(),
  weight: int(400, 900).optional(),
  gap: int(0, 20).optional(),
  pad_x: int(0, 24).optional(),
  pad_y: int(0, 16).optional(),
  border_color: hex.optional(),
  border_width: int(0, 4).optional(),
  radius: int(0, 40).optional(),
  shadow: z.boolean().optional(),
  shadow_intensity: int(0, 100).optional(),
  // Brilho, sombra e pulsação do ícone (desligados por padrão).
  icon_glow: z.boolean().optional(),
  icon_glow_color: hex.optional(),
  icon_glow_intensity: int(0, 24).optional(),
  icon_glow_opacity: int(0, 100).optional(),
  icon_shadow: z.boolean().optional(),
  icon_shadow_intensity: int(0, 100).optional(),
  icon_pulse: z.boolean().optional(),
  pulse_speed: z.number().min(0.6).max(4).optional(),
  pulse_scale: int(100, 130).optional(),
  pulse_opacity: int(40, 100).optional(),
  pulse_glow: z.boolean().optional(),
  // Texto refinado.
  letter_spacing: z.number().min(-1).max(4).optional(),
  line_height: z.number().min(0.8).max(2).optional(),
  text_glow: z.boolean().optional(),
  text_glow_color: hex.optional(),
  text_glow_intensity: int(0, 24).optional(),
  text_shadow: z.boolean().optional(),
  text_shadow_intensity: int(0, 100).optional(),
  mobile: deviceSchema.optional(),
  desktop: deviceSchema.optional(),
});
export type GalleryBadgeConfig = z.infer<typeof galleryBadgeSchema>;
export const productBadgesSchema = z.record(z.string().uuid(), galleryBadgeSchema).refine(r => Object.keys(r).length <= 500);

export type BadgeDevice = { show: boolean; text_size: number; icon_size: number; height: number; width: number; left: number; bottom: number };
export type GalleryBadge = { [K in keyof Omit<GalleryBadgeConfig, 'mobile' | 'desktop' | 'icon' | 'icon_bg'>]-?: NonNullable<GalleryBadgeConfig[K]> } & { icon: TickerIcon | null; icon_bg: string | null; mobile: BadgeDevice; desktop: BadgeDevice };

export const GALLERY_BADGE_DEFAULTS: GalleryBadge = {
  enabled: false, text: '', icon: 'flame', icon_color: '#ff6a00', icon_bg: null, icon_stroke: 2,
  bg: '#ffffff', bg_opacity: 100, text_color: '#e11d48', font: 'inherit', weight: 700, gap: 5,
  pad_x: 8, pad_y: 4, border_color: '#f1d4dc', border_width: 1, radius: 8, shadow: true, shadow_intensity: 40,
  icon_glow: false, icon_glow_color: '#ff8a00', icon_glow_intensity: 8, icon_glow_opacity: 80,
  icon_shadow: false, icon_shadow_intensity: 40,
  icon_pulse: false, pulse_speed: 1.8, pulse_scale: 112, pulse_opacity: 85, pulse_glow: true,
  letter_spacing: 0.2, line_height: 1,
  text_glow: false, text_glow_color: '#ff4d7a', text_glow_intensity: 6, text_shadow: false, text_shadow_intensity: 40,
  mobile: { show: true, text_size: 11, icon_size: 13, height: 0, width: 0, left: 12, bottom: 12 },
  desktop: { show: true, text_size: 13, icon_size: 15, height: 0, width: 0, left: 18, bottom: 18 },
};

/** Configuração efetiva: o selo próprio do produto substitui o geral por completo. */
export function pickGalleryBadge(global: GalleryBadgeConfig | undefined, perProduct: Record<string, GalleryBadgeConfig> | undefined, productId: string | undefined, own?: GalleryBadgeConfig | null): GalleryBadgeConfig | undefined {
  // Selo salvo na edição do próprio produto tem prioridade (mesmo desligado = sem selo neste produto).
  if (own) return own;
  return (productId && perProduct?.[productId]) || global;
}

export function resolveGalleryBadge(raw: GalleryBadgeConfig | undefined): GalleryBadge | null {
  if (!raw?.enabled || !raw.text?.trim()) return null;
  const D = GALLERY_BADGE_DEFAULTS;
  const clean = Object.fromEntries(Object.entries(raw).filter(([, v]) => v !== undefined));
  return { ...D, ...clean, icon: raw.icon === undefined ? D.icon : raw.icon, icon_bg: raw.icon_bg ?? null,
    mobile: { ...D.mobile, ...strip(raw.mobile) }, desktop: { ...D.desktop, ...strip(raw.desktop) } } as GalleryBadge;
}
function strip<T extends object>(o: T | undefined): Partial<T> { return Object.fromEntries(Object.entries(o ?? {}).filter(([, v]) => v !== undefined)) as Partial<T>; }

/** Fundo com transparência (#rrggbb + opacidade 0-100). */
export function badgeBackground(hexColor: string, opacity: number): string {
  const n = parseInt(hexColor.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${Math.max(0, Math.min(100, opacity)) / 100})`;
}

/** Remove selos de produtos que não pertencem à loja. */
export function keepStoreProductBadges(r: Record<string, GalleryBadgeConfig>, owned: string[]): Record<string, GalleryBadgeConfig> {
  const ok = new Set(owned);
  return Object.fromEntries(Object.entries(r).filter(([id]) => ok.has(id)));
}

/** Filtros/sombras do ícone e do texto a partir da configuração (vazio = visual atual). */
export function badgeEffects(b: GalleryBadge): { iconFilter: string | undefined; textShadow: string | undefined; boxShadow: string } {
  const f: string[] = [];
  if (b.icon_glow && b.icon_glow_intensity) f.push(`drop-shadow(0 0 ${b.icon_glow_intensity}px ${badgeBackground(b.icon_glow_color, b.icon_glow_opacity)})`);
  if (b.icon_shadow && b.icon_shadow_intensity) f.push(`drop-shadow(0 1px 2px rgba(0,0,0,${b.icon_shadow_intensity / 100}))`);
  const t: string[] = [];
  if (b.text_glow && b.text_glow_intensity) t.push(`0 0 ${b.text_glow_intensity}px ${b.text_glow_color}`);
  if (b.text_shadow && b.text_shadow_intensity) t.push(`0 1px 2px rgba(0,0,0,${b.text_shadow_intensity / 100})`);
  return { iconFilter: f.join(' ') || undefined, textShadow: t.join(', ') || undefined,
    boxShadow: b.shadow ? `0 4px 14px rgba(0,0,0,${(0.35 * b.shadow_intensity / 100).toFixed(3)})` : 'none' };
}
