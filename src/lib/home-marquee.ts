import { z } from 'zod';
import type { HomeSettings } from '@/lib/product-types';
import { TICKER_ICONS, type TickerIcon } from '@/lib/announcement-ticker';

/**
 * Aparência avançada da seção "Texto rolante" da Página Inicial (home.marquee_look).
 * Totalmente opcional: ausente, a faixa renderiza exatamente como antes a partir de
 * marquee_enabled / marquee_items / marquee_bg / marquee_text. Nada é migrado ou apagado.
 */
const hex = z.string().regex(/^#[0-9a-f]{6}$/i);
const int = (min: number, max: number) => z.number().int().min(min).max(max);
export const marqueeSpacingSchema = z.object({ mobile: int(0, 40).optional(), desktop: int(0, 40).optional() });
export function resolveMarqueeSpacing(home: Pick<HomeSettings, 'marquee_spacing'>) {
  return { mobile: home.marquee_spacing?.mobile ?? 20, desktop: home.marquee_spacing?.desktop ?? 20 };
}
const iconIds = TICKER_ICONS.map(i => i[0]) as [TickerIcon, ...TickerIcon[]];
const safeLink = z.string().max(1000).refine(v => !v || /^\/(?!\/)/.test(v) || /^https:\/\//i.test(v), 'Use /pagina ou https://');

export const marqueeItemSchema = z.object({
  id: z.string().min(1).max(80), text: z.string().max(120), icon: z.enum(iconIds).nullable(), enabled: z.boolean(),
  link: safeLink.optional(),
  /** Cor de destaque individual da mensagem (vence a cor do texto). */
  highlight: hex.optional(),
});
const deviceSchema = z.object({ enabled: z.boolean(), height: int(24, 80), font_size: int(10, 24), icon_size: int(10, 28), speed: int(10, 200), padding_x: int(0, 40) });
export const marqueeLookSchema = z.object({
  animate: z.boolean(), paused: z.boolean(), direction: z.enum(['rtl', 'ltr']),
  icon_color: hex, separator_color: hex, border_top_color: hex, border_bottom_color: hex, border_top_width: int(0, 4), border_bottom_width: int(0, 4),
  font: z.string().max(40), font_weight: int(400, 900), letter_spacing: int(0, 6), uppercase: z.boolean(), line_height: int(10, 20),
  gap: int(8, 120), padding_y: int(0, 24), align: z.enum(['top', 'center', 'bottom']),
  icons_visible: z.boolean(), icon_stroke: int(14, 30), icon_gap: int(2, 20), icon_position: z.enum(['before', 'after']),
  separator: z.enum(['none', 'dot', 'bar', 'star', 'diamond', 'glow', 'line', 'circle']),
  separator_size: int(6, 28), separator_gap: int(0, 40),
  fx_icon_glow: z.boolean(), fx_sep_glow: z.boolean(), fx_text_shadow: z.boolean(),
  mobile: deviceSchema, desktop: deviceSchema,
  items: z.array(marqueeItemSchema).max(12),
});
export type MarqueeLook = z.infer<typeof marqueeLookSchema>;
export type MarqueeItem = z.infer<typeof marqueeItemSchema>;

/** Padrão discreto alinhado à identidade da Praxis (vinho, branco, rosa vibrante). */
export const MARQUEE_LOOK_DEFAULTS: Omit<MarqueeLook, 'items'> = {
  animate: true, paused: false, direction: 'rtl',
  icon_color: '#ff4fa3', separator_color: '#ff4fa3', border_top_color: '#000000', border_bottom_color: '#000000', border_top_width: 0, border_bottom_width: 0,
  font: 'current', font_weight: 700, letter_spacing: 1, uppercase: true, line_height: 12,
  gap: 40, padding_y: 12, align: 'center',
  icons_visible: true, icon_stroke: 20, icon_gap: 8, icon_position: 'before',
  separator: 'star', separator_size: 12, separator_gap: 0,
  fx_icon_glow: false, fx_sep_glow: false, fx_text_shadow: false,
  mobile: { enabled: true, height: 40, font_size: 12, icon_size: 14, speed: 45, padding_x: 0 },
  desktop: { enabled: true, height: 44, font_size: 13, icon_size: 15, speed: 60, padding_x: 0 },
};

export function createMarqueeItem(text = ''): MarqueeItem { return { id: crypto.randomUUID(), text, icon: null, enabled: true }; }

/**
 * Resolve a configuração final da faixa. Sem marquee_look salvo, devolve null
 * (a página usa a renderização clássica). Com marquee_look, os textos antigos
 * (marquee_items) são preservados como mensagens quando a lista nova está vazia.
 */
export function resolveMarqueeLook(home: Pick<HomeSettings, 'marquee_look' | 'marquee_items'>): MarqueeLook | null {
  const raw = home.marquee_look;
  if (!raw || typeof raw !== 'object') return null;
  const items = raw.items?.length ? raw.items : (home.marquee_items ?? []).filter(t => t.trim()).map(t => ({ ...createMarqueeItem(t), id: `legacy-${t.slice(0, 20)}` }));
  return { ...MARQUEE_LOOK_DEFAULTS, ...raw, items, mobile: { ...MARQUEE_LOOK_DEFAULTS.mobile, ...raw.mobile }, desktop: { ...MARQUEE_LOOK_DEFAULTS.desktop, ...raw.desktop } };
}
export function visibleMarqueeItems(look: MarqueeLook): MarqueeItem[] { return look.items.filter(m => m.enabled && m.text.trim()); }
