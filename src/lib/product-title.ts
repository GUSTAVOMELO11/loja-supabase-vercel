/**
 * Página de produto > Nome do produto: opções visuais opcionais em `home.product_title`.
 * Ausente = página como está hoje. Arquivo seguro para navegador e servidor.
 */
import { z } from 'zod';

const hex = z.string().regex(/^#[0-9a-f]{6}$/i);
const int = (min: number, max: number) => z.number().int().min(min).max(max);

export const titleDividerSchema = z.object({
  enabled: z.boolean().optional(),
  color: hex.optional(),
  opacity: int(5, 100).optional(),
  thickness: int(1, 6).optional(),
  width: int(10, 100).optional(),
  spacing_top: int(0, 48).optional(),
  spacing_bottom: int(0, 48).optional(),
});

export const titleOffsetSchema = z.object({ mobile: int(0, 40).optional(), desktop: int(0, 72).optional() });
export const productTitleSchema = z.object({ divider: titleDividerSchema.optional(), offset: titleOffsetSchema.optional() });

/** Distância total galeria → nome (o bloco de compra inteiro sobe junto). Padrão = layout atual (40/72). */
export const TITLE_OFFSET_DEFAULTS = { mobile: 40, desktop: 72 };
export function resolveTitleOffset(cfg: ProductTitleConfig | undefined) {
  const o = cfg?.offset;
  return { custom: o?.mobile != null || o?.desktop != null, mobile: o?.mobile ?? TITLE_OFFSET_DEFAULTS.mobile, desktop: o?.desktop ?? TITLE_OFFSET_DEFAULTS.desktop };
}
/** Divide a distância entre o recuo da seção e a margem do nome (nome usa até 16px). */
export function splitTitleOffset(total: number) { const mt = Math.min(16, total); return { pt: total - mt, mt }; }

export type ProductTitleConfig = z.infer<typeof productTitleSchema>;
export type TitleDivider = { enabled: boolean; color: string; opacity: number; thickness: number; width: number; spacing_top: number; spacing_bottom: number };

export const TITLE_DIVIDER_DEFAULTS: TitleDivider = {
  enabled: false, color: '#e5e5e5', opacity: 100, thickness: 1, width: 100, spacing_top: 16, spacing_bottom: 8,
};

export function resolveTitleDivider(cfg: ProductTitleConfig | undefined): TitleDivider {
  const d = cfg?.divider ?? {}, D = TITLE_DIVIDER_DEFAULTS;
  return {
    enabled: d.enabled ?? D.enabled, color: d.color ?? D.color, opacity: d.opacity ?? D.opacity, thickness: d.thickness ?? D.thickness,
    width: d.width ?? D.width, spacing_top: d.spacing_top ?? D.spacing_top, spacing_bottom: d.spacing_bottom ?? D.spacing_bottom,
  };
}
