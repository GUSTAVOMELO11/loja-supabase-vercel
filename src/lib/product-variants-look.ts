import { z } from 'zod';
import type { VariantGroup, VariantOption } from './product-types';
import { findFontFamily, findFontOption, FONT_OPTIONS } from './store-fonts';

const n = (min: number, max: number) => z.number().int().min(min).max(max);
const color = z.string().regex(/^#[0-9a-f]{6}$/i);
const font = z.string().refine(v => v === 'inherit' || FONT_OPTIONS.some(o => o.id === v));
export const variantIndicatorSchema = z.object({
  enabled: z.boolean().optional(), bg: color.optional(), color: color.optional(),
  size: n(10, 32).optional(), stroke: z.number().min(1).max(4).optional(),
  x: n(-24, 24).optional(), y: n(-24, 24).optional(),
  position: z.enum(['top_right', 'top_left', 'bottom_right', 'bottom_left']).optional(),
});
export const variantDeviceSchema = z.object({
  width: n(0, 600).optional(), height: n(32, 220).optional(), min_width: n(0, 400).optional(), max_width: n(0, 600).optional(),
  gap: n(0, 48).optional(), padding_x: n(0, 48).optional(), padding_y: n(0, 40).optional(), columns: n(0, 8).optional(),
  image_size: n(16, 180).optional(), font_size: n(10, 32).optional(), title_size: n(10, 32).optional(),
  top: n(0, 100).optional(), bottom: n(0, 100).optional(), group_gap: n(0, 80).optional(), area_width: n(20, 100).optional(),
});
export const variantGroupLookSchema = z.object({
  model: z.enum(['image', 'name', 'image_name']).optional(),
  title_show: z.boolean().optional(), value_show: z.boolean().optional(), title_font: font.optional(), title_weight: n(400, 800).optional(), title_color: color.optional(), title_gap: n(0, 40).optional(),
  font: font.optional(), weight: n(400, 800).optional(), text_gap: n(0, 32).optional(), align: z.enum(['left', 'center', 'right']).optional(), vertical_align: z.enum(['start', 'center', 'end']).optional(),
  image_position: z.enum(['left', 'right', 'top', 'bottom']).optional(), image_fit: z.enum(['contain', 'cover']).optional(), image_ratio: z.enum(['square', 'portrait', 'landscape']).optional(), image_radius: n(0, 40).optional(),
  radius: n(0, 48).optional(), border_width: n(0, 8).optional(), selected_border_width: n(0, 8).optional(), unavailable_border_width: n(0, 8).optional(),
  bg: color.optional(), text: color.optional(), border: color.optional(), selected_bg: color.optional(), selected_text: color.optional(), selected_border: color.optional(),
  unavailable_bg: color.optional(), unavailable_text: color.optional(), unavailable_border: color.optional(), unavailable_opacity: n(20, 100).optional(), unavailable_strike: z.boolean().optional(), check: z.boolean().optional(),
  border_style: z.enum(['solid', 'dashed', 'dotted']).optional(), selected_border_style: z.enum(['solid', 'dashed', 'dotted']).optional(), unavailable_border_style: z.enum(['solid', 'dashed', 'dotted']).optional(),
  shadow: z.enum(['none', 'soft', 'raised']).optional(), mobile: variantDeviceSchema.optional(), desktop: variantDeviceSchema.optional(),
  selected_bg_mode: z.enum(['solid', 'transparent', 'custom']).optional(), selected_bg_opacity: n(0, 100).optional(),
  indicator: variantIndicatorSchema.optional(),
});
export const productVariantsLookSchema = z.object({
  show: z.boolean().optional(), bg: color.optional(), border: color.optional(), border_width: n(0, 8).optional(), radius: n(0, 48).optional(), padding: n(0, 48).optional(),
  groups: z.record(z.string().max(100), variantGroupLookSchema).optional(), mobile: variantDeviceSchema.optional(), desktop: variantDeviceSchema.optional(),
  linked_selected_border: z.boolean().optional(),
  linked_indicator_colors: z.boolean().optional(),
  linked_styles: z.boolean().optional(),
});
export type VariantDeviceLook = z.infer<typeof variantDeviceSchema>;
export type VariantGroupLook = z.infer<typeof variantGroupLookSchema>;
export type ProductVariantsLook = z.infer<typeof productVariantsLookSchema>;
/** Shared visual edits never copy option names, values, or presentation models. */
export function withLinkedVariantStyle(config: ProductVariantsLook | undefined, groups: VariantGroup[], source: string, patch: Partial<VariantGroupLook>): ProductVariantsLook {
  const looks = { ...config?.groups };
  const names = config?.linked_styles === false ? [source] : [...new Set([source, ...groups.map(g => g.name), ...Object.keys(looks)])];
  for (const name of names) {
    const before = looks[name] ?? {};
    looks[name] = { ...before, ...patch,
      ...(patch.indicator ? { indicator: { ...before.indicator, ...patch.indicator } } : {}),
      ...(patch.mobile ? { mobile: { ...before.mobile, ...patch.mobile } } : {}),
      ...(patch.desktop ? { desktop: { ...before.desktop, ...patch.desktop } } : {}),
    };
  }
  return { ...config, groups: looks };
}
export function withVariantIndicatorColor(config: ProductVariantsLook | undefined, groups: VariantGroup[], groupName: string, key: 'bg' | 'color', value: string): ProductVariantsLook {
  const looks = { ...config?.groups };
  for (const name of new Set([groupName, ...groups.map(g => g.name)])) {
    const look = looks[name] ?? {};
    const enabled = look.indicator?.enabled ?? look.check ?? false;
    if (name !== groupName && (config?.linked_indicator_colors === false || !enabled)) continue;
    looks[name] = { ...look, indicator: { ...look.indicator, [key]: value } };
  }
  return { ...config, groups: looks };
}
export function selectedVariantBackground(look: VariantGroupLook, fallback: string): string {
  if (look.selected_bg_mode === 'transparent') return 'transparent';
  const bg = look.selected_bg ?? fallback;
  return look.selected_bg_mode === 'custom' ? `color-mix(in srgb, ${bg} ${look.selected_bg_opacity ?? 100}%, transparent)` : bg;
}
export function variantIndicator(look: VariantGroupLook, radius: number) {
  const i = look.indicator;
  const position = i?.position ?? 'top_right';
  // Intersection with the rounded border at 45°, not the bounding-box vertex.
  const inset = Math.max(0, radius) * (1 - Math.SQRT1_2);
  return { enabled: i?.enabled ?? look.check ?? false, size: i?.size ?? 16, stroke: i?.stroke ?? 2,
    bg: i?.bg ?? look.selected_border ?? 'var(--color-primary)', color: i?.color ?? 'var(--color-primary-foreground)',
    left: position.endsWith('left'), bottom: position.startsWith('bottom'), inset, x: i?.x ?? 0, y: i?.y ?? 0 };
}
export function withSelectedVariantBorderWidth(config: ProductVariantsLook | undefined, groups: VariantGroup[], width: number): ProductVariantsLook {
  const looks = { ...config?.groups };
  for (const group of groups) {
    looks[group.name] = { ...looks[group.name], selected_border_width: width };
  }
  return { ...config, groups: looks };
}
export function variantModel(group: VariantGroup, look?: VariantGroupLook) { return look?.model ?? (group.use_image ? 'image_name' : 'name'); }
export function optionPresentation(group: VariantGroup, option: VariantOption, look?: VariantGroupLook, failed = false) {
  const model = variantModel(group, look);
  const image = model !== 'name' && !failed && !!option.image;
  return { image, text: model !== 'image' || !image };
}
export function variantFont(id: string | undefined, title = false) {
  return findFontFamily(findFontOption(id).family)?.stack ?? (title ? 'var(--store-font-heading, var(--font-sn-display))' : 'var(--store-font-body, var(--font-sn-body))');
}
export function variantDevice(section: ProductVariantsLook | undefined, group: VariantGroupLook | undefined, desktop: boolean): VariantDeviceLook {
  return { ...section?.mobile, ...(desktop ? section?.desktop : {}), ...group?.mobile, ...(desktop ? group?.desktop : {}) };
}