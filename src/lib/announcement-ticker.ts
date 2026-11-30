import { z } from 'zod';

/**
 * Barra de Avisos Animada (Editor Visual > Cabeçalho). Opcional em `header.ticker`:
 * ausente ou desligada = cabeçalho exatamente como antes. Nenhuma mensagem é criada automaticamente.
 * Campos visuais novos (destaque, efeitos, separadores extras) são opcionais com padrão discreto,
 * então configurações já salvas continuam renderizando como antes.
 */
const hex = z.string().regex(/^#[0-9a-f]{6}$/i);
const int = (min: number, max: number) => z.number().int().min(min).max(max);
export const TICKER_ICONS = [
  ['truck', 'Caminhão'], ['gift', 'Presente'], ['star', 'Estrela'], ['shield', 'Escudo'], ['lock', 'Cadeado'], ['cart', 'Carrinho'],
  ['tag', 'Etiqueta de desconto'], ['zap', 'Raio'], ['flame', 'Fogo'], ['heart', 'Coração'], ['pix', 'Pix'], ['percent', 'Porcentagem'],
  ['credit-card', 'Cartão'], ['package', 'Caixa'], ['clock', 'Relógio'], ['sparkles', 'Brilho'], ['badge-check', 'Selo'], ['headset', 'Atendimento'],
] as const;
export type TickerIcon = typeof TICKER_ICONS[number][0];
const iconIds = TICKER_ICONS.map(i => i[0]) as [TickerIcon, ...TickerIcon[]];
const safeLink = z.string().max(1000).refine(v => !v || /^\/(?!\/)/.test(v) || /^https:\/\//i.test(v), 'Use /pagina ou https://');

export const tickerMessageSchema = z.object({
  id: z.string().min(1).max(80), text: z.string().max(160), icon: z.enum(iconIds).nullable(), enabled: z.boolean(), link: safeLink.optional(),
  /** Mensagem inteira na cor de destaque (ex.: "BLACK FRIDAY"). Padrão: desligado. */
  highlight: z.boolean().optional(),
});
const deviceSchema = z.object({ enabled: z.boolean(), height: int(20, 64), font_size: int(9, 20), speed: int(10, 200) });
export const tickerSchema = z.object({
  enabled: z.boolean(), animate: z.boolean(), paused: z.boolean(), direction: z.enum(['rtl', 'ltr']),
  bg: hex, text_color: hex, icon_color: hex, separator_color: hex, border_color: hex, border_width: int(0, 4),
  /** Cor dos trechos em destaque (mensagens com highlight). */
  highlight_color: hex,
  font: z.string().max(40), font_weight: int(400, 900), letter_spacing: int(0, 6), uppercase: z.boolean(),
  gap: int(8, 120), padding_x: int(0, 40), align: z.enum(['top', 'center', 'bottom']),
  icon_size: int(10, 28), icon_gap: int(2, 20), icon_position: z.enum(['before', 'after']),
  /** Espessura do traço dos ícones ×10 (16 = 1.6). */
  icon_stroke: int(14, 30), icon_fill: z.boolean(),
  separator: z.enum(['none', 'dot', 'bar', 'star', 'diamond', 'glow', 'line']),
  separator_size: int(6, 28), separator_gap: int(0, 40),
  /** Efeitos visuais discretos, todos desligados por padrão. */
  fx_icon_glow: z.boolean(), fx_sep_glow: z.boolean(), fx_text_glow: z.boolean(),
  mobile: deviceSchema, desktop: deviceSchema,
  messages: z.array(tickerMessageSchema).max(20),
});
export type TickerConfig = z.infer<typeof tickerSchema>;
export type TickerMessage = z.infer<typeof tickerMessageSchema>;

/** Estilo inicial da referência: preto, texto branco, destaques vinho da Praxis; sem mensagens. */
export const TICKER_DEFAULTS: TickerConfig = {
  enabled: true, animate: true, paused: false, direction: 'rtl', bg: '#000000', text_color: '#ffffff', icon_color: '#a0216e',
  separator_color: '#a0216e', border_color: '#1f1f1f', border_width: 0, highlight_color: '#ff4fa3',
  font: 'current', font_weight: 800, letter_spacing: 2, uppercase: true,
  gap: 32, padding_x: 0, align: 'center', icon_size: 14, icon_gap: 6, icon_position: 'before',
  icon_stroke: 20, icon_fill: false,
  separator: 'dot', separator_size: 12, separator_gap: 0,
  fx_icon_glow: false, fx_sep_glow: false, fx_text_glow: false,
  mobile: { enabled: true, height: 30, font_size: 11, speed: 45 }, desktop: { enabled: true, height: 32, font_size: 12, speed: 60 },
  messages: [],
};
export function resolveTicker(raw: Partial<TickerConfig> | undefined | null): TickerConfig | null {
  if (!raw || typeof raw !== 'object' || raw.enabled !== true) return null;
  return { ...TICKER_DEFAULTS, ...raw, mobile: { ...TICKER_DEFAULTS.mobile, ...raw.mobile }, desktop: { ...TICKER_DEFAULTS.desktop, ...raw.desktop } };
}
export function visibleTickerMessages(c: TickerConfig): TickerMessage[] { return c.messages.filter(m => m.enabled && m.text.trim()); }
export function createTickerMessage(text = ''): TickerMessage { return { id: crypto.randomUUID(), text, icon: null, enabled: true }; }
/** Repetições de um grupo para preencher a faixa (mínimo 2 para o laço contínuo). */
export function tickerRepeats(messageCount: number): number { return Math.max(2, Math.min(12, Math.ceil(12 / Math.max(1, messageCount)))); }
/** Duração do ciclo: largura aproximada do grupo ÷ velocidade (px/s). */
export function tickerDuration(groupWidth: number, speed: number): number { return Math.max(2, groupWidth / Math.max(1, speed)); }
