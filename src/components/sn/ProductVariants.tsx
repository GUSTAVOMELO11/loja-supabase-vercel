import { useEffect, useState } from 'react';
import { Check, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { optionSelectable, type Product, type VariantOption } from '@/lib/product-types';
import { optionPresentation, selectedVariantBackground, variantIndicator, variantDevice, variantFont, type ProductVariantsLook, type VariantGroupLook } from '@/lib/product-variants-look';
import type { ResolvedVision } from '@/lib/product-purchase';
import { findFontOption, typographyFontsHref } from '@/lib/store-fonts';
import { responsiveImage } from '@/lib/media-url';

function OptionImage({ option, size, look, onError }: { option: VariantOption; size: number; look: VariantGroupLook; onError: () => void }) {
  return <img {...(option.image ? responsiveImage(option.image, `auto, ${size}px`) : {})} alt="" loading="lazy" onError={onError} style={{ width: size, maxWidth: '100%', height: look.image_ratio === 'portrait' ? size * 1.25 : look.image_ratio === 'landscape' ? size * .75 : size, objectFit: look.image_fit ?? 'cover', borderRadius: look.image_radius ?? 4, flexShrink: 0 }} />;
}
export function ProductVariants({ product, selection, onChoose, config, legacy, device }: { product: Product; selection: Record<string, string>; onChoose: (group: string, value: string) => void; config?: ProductVariantsLook | undefined; legacy?: ResolvedVision; device?: 'mobile' | 'desktop' | undefined }) {
  const [desktop, setDesktop] = useState(false);
  const [failed, setFailed] = useState<Record<string, string>>({});
  useEffect(() => { const m = window.matchMedia('(min-width: 1024px)'); const update = () => setDesktop(m.matches); update(); m.addEventListener('change', update); return () => m.removeEventListener('change', update); }, []);
  if ((config?.show ?? legacy?.variants_show ?? true) === false) return null;
  const groups = (product.variants ?? []).filter(g => g.options.length);
  if (!groups.length) return null;
  const box = variantDevice(config, undefined, device ? device === 'desktop' : desktop);
  const fontIds = Object.values(config?.groups ?? {}).flatMap(g => [findFontOption(g.font).family, findFontOption(g.title_font).family]).filter((f): f is string => !!f);
  const fontsHref = typographyFontsHref(undefined, fontIds);
  return <div data-editor-section="variants" data-product-variants className="flex min-w-0 flex-col" style={{ width: `${box.area_width ?? 100}%`, maxWidth: '100%', marginTop: box.top, marginBottom: box.bottom, gap: box.group_gap ?? legacy?.gap ?? 16, background: config?.bg, border: config?.border_width ? `${config.border_width}px solid ${config.border ?? 'var(--color-sn-line)'}` : undefined, borderRadius: config?.radius, padding: config?.padding }}>
    {fontsHref && <link rel="stylesheet" href={fontsHref} />}
    {groups.map(group => {
      const l = config?.groups?.[group.name] ?? {};
      const d = variantDevice(config, l, device ? device === 'desktop' : desktop);
      const chosen = group.options.find(o => o.value === selection[group.name]);
      const align = l.align ?? (legacy?.title_align === 'center' ? 'center' : 'left');
      const radius = l.radius ?? legacy?.variant_radius ?? 8;
      const indicator = variantIndicator(l, radius);
      return <div key={group.name} data-variant-group={group.name} className="min-w-0 w-full">
        {l.title_show !== false && <p style={{ fontFamily: variantFont(l.title_font, true), fontSize: d.title_size ?? legacy?.variant_label_size ?? 14, fontWeight: l.title_weight, color: l.title_color ?? legacy?.variant_label_color, textAlign: align, marginBottom: l.title_gap ?? 8 }}>{group.label}:{l.value_show !== false && chosen ? ` ${chosen.label}` : ''}</p>}
        {chosen && group.options.some(o => !optionSelectable(product, selection, group.name, o.value)) && <Button type="button" size="icon" variant="ghost" className="mb-1 size-6" title={`Limpar escolha de ${group.label}`} aria-label={`Limpar escolha de ${group.label}`} onClick={() => onChoose(group.name, '')}><RotateCcw size={12} /></Button>}
        <div className="w-full min-w-0" style={{ display: d.columns ? 'grid' : 'flex', gridTemplateColumns: d.columns ? `repeat(${d.columns}, minmax(0, 1fr))` : undefined, flexWrap: 'wrap', justifyContent: align === 'left' ? 'flex-start' : align === 'right' ? 'flex-end' : 'center', gap: d.gap ?? 8, padding: indicator.enabled ? indicator.size / 2 + Math.max(Math.abs(indicator.x), Math.abs(indicator.y)) : undefined }}>
          {group.options.map(o => {
            const key = `${group.name}:${o.value}`;
            const selected = selection[group.name] === o.value;
            const available = optionSelectable(product, selection, group.name, o.value);
            const presentation = optionPresentation(group, o, l, failed[key] === o.image);
            const bg = l.bg ?? legacy?.variant_bg ?? 'var(--color-background)';
            const text = l.text ?? legacy?.variant_text ?? 'var(--color-foreground)';
            const border = l.border ?? legacy?.variant_border ?? 'var(--color-sn-line)';
            const borderWidth = !available ? l.unavailable_border_width ?? l.border_width ?? 1 : selected ? l.selected_border_width ?? 2 : l.border_width ?? 1;
            const reserve = Math.max(l.border_width ?? 1, l.selected_border_width ?? 2, l.unavailable_border_width ?? l.border_width ?? 1);
            return <Button key={o.value} type="button" variant="outline" aria-label={`${group.label}: ${o.label}`} aria-pressed={selected} aria-disabled={!available} title={!available ? o.sold_out_text || 'Indisponível' : o.label} onClick={() => { if (available) onChoose(group.name, o.value); }} className="relative h-auto min-w-0 whitespace-normal shrink-0" style={{
              width: d.columns ? '100%' : d.width || undefined, maxWidth: d.max_width ? `min(100%, ${d.max_width}px)` : '100%', minWidth: d.columns ? 0 : `min(100%, ${d.min_width ?? (legacy ? legacy.variant_height * 1.5 : 64)}px)`, minHeight: d.height ?? legacy?.variant_height ?? 44,
              padding: `${(d.padding_y ?? 6) + reserve - borderWidth}px ${(d.padding_x ?? 16) + reserve - borderWidth}px`, gap: l.text_gap ?? 8, fontFamily: variantFont(l.font), fontSize: d.font_size ?? legacy?.variant_font_size ?? 14, fontWeight: l.weight ?? 500, textAlign: align,
              flexDirection: l.image_position === 'top' ? 'column' : l.image_position === 'bottom' ? 'column-reverse' : l.image_position === 'right' ? 'row-reverse' : 'row', justifyContent: align === 'left' ? 'flex-start' : align === 'right' ? 'flex-end' : 'center', alignItems: l.vertical_align ?? 'center',
              background: !available ? l.unavailable_bg ?? bg : selected ? selectedVariantBackground(l, bg) : bg, color: !available ? l.unavailable_text ?? text : selected ? l.selected_text ?? text : text,
              borderColor: !available ? l.unavailable_border ?? border : selected ? l.selected_border ?? legacy?.variant_selected_border ?? 'var(--color-primary)' : border,
              borderWidth,
              borderStyle: !available ? l.unavailable_border_style ?? l.border_style ?? 'solid' : selected ? l.selected_border_style ?? l.border_style ?? 'solid' : l.border_style ?? 'solid', borderRadius: radius, overflow: 'visible',
              opacity: available ? 1 : (l.unavailable_opacity ?? 45) / 100, cursor: available ? 'pointer' : 'not-allowed', textDecoration: !available && l.unavailable_strike !== false ? 'line-through' : undefined,
              boxShadow: l.shadow === 'soft' ? 'var(--shadow-sm)' : l.shadow === 'raised' ? 'var(--shadow-md)' : undefined,
            }}>
              {presentation.image && <OptionImage option={o} size={d.image_size ?? 32} look={l} onError={() => setFailed(s => ({ ...s, [key]: o.image ?? '' }))} />}
              {presentation.text && <span className="min-w-0 break-words" style={{ overflowWrap: 'anywhere' }}>{o.label}</span>}
              {selected && indicator.enabled && <span data-variant-indicator aria-hidden="true" className="pointer-events-none absolute z-10 grid shrink-0 place-items-center rounded-full" style={{ width: indicator.size, height: indicator.size, background: indicator.bg, color: indicator.color,
                top: indicator.bottom ? undefined : indicator.inset - borderWidth + indicator.y, bottom: indicator.bottom ? indicator.inset - borderWidth - indicator.y : undefined,
                left: indicator.left ? indicator.inset - borderWidth + indicator.x : undefined, right: indicator.left ? undefined : indicator.inset - borderWidth - indicator.x,
                transform: `translate(${indicator.left ? '-50%' : '50%'}, ${indicator.bottom ? '50%' : '-50%'})` }}><Check style={{ width: indicator.size * .65, height: indicator.size * .65 }} strokeWidth={indicator.stroke} /></span>}
            </Button>;
          })}
        </div>
      </div>;
    })}
  </div>;
}
