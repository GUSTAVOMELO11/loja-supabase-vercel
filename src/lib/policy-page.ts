import { z } from 'zod';

/**
 * Modelo visual das páginas de políticas (card branco sobre fundo claro + rodapé da loja).
 * Opcional em `home.policy_page`: sem configuração ativa, as políticas mantêm o visual anterior.
 */
const hex = z.string().regex(/^#[0-9a-f]{6}$/i);
const int = (min: number, max: number) => z.number().int().min(min).max(max);
export const policyPageSchema = z.object({
  enabled: z.boolean(),
  open_in_popup: z.boolean().optional(),
  page_bg: hex, card_bg: hex, card_width: int(480, 1100), border_color: hex, border_width: int(0, 4), radius: int(0, 32),
  shadow: z.enum(['none', 'soft', 'medium']), padding_mobile: int(12, 64), padding_desktop: int(16, 80), margin_top: int(0, 120),
  footer_gap: int(0, 200), title_font: z.string().max(40), title_size_mobile: int(18, 48), title_size_desktop: int(20, 60),
  body_font: z.string().max(40), body_size: int(12, 22), title_color: hex, text_color: hex, back_color: hex, store_color: hex,
  show_store_name: z.boolean(), back_label: z.string().max(60),
});
export type PolicyPageConfig = z.infer<typeof policyPageSchema>;

export const POLICY_PAGE_DEFAULTS: PolicyPageConfig = {
  enabled: true, page_bg: '#f8fafc', card_bg: '#ffffff', card_width: 768, border_color: '#e5e7eb', border_width: 1, radius: 12,
  shadow: 'soft', padding_mobile: 24, padding_desktop: 32, margin_top: 40, footer_gap: 88, title_font: 'current',
  title_size_mobile: 30, title_size_desktop: 36, body_font: 'current', body_size: 15, title_color: '#111827', text_color: '#374151',
  back_color: '#3b82f6', store_color: '#6b7280', show_store_name: true, back_label: 'Voltar para a loja',
};

/** Configuração ativa (completa com padrões) ou null quando o modelo não está ligado. */
export function resolvePolicyPage(raw: Partial<PolicyPageConfig> | undefined | null): PolicyPageConfig | null {
  if (!raw || typeof raw !== 'object' || raw.enabled !== true) return null;
  return { ...POLICY_PAGE_DEFAULTS, ...raw };
}
export const POLICY_SHADOWS: Record<PolicyPageConfig['shadow'], string> = {
  none: 'none', soft: '0 1px 3px rgb(15 23 42 / 0.08), 0 1px 2px rgb(15 23 42 / 0.04)', medium: '0 10px 30px -12px rgb(15 23 42 / 0.25)',
};
