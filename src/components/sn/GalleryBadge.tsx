import type { CSSProperties } from 'react';
import { TickerGlyph } from '@/components/sn/AnnouncementTicker';
import { badgeBackground, badgeEffects, type GalleryBadge as Badge } from '@/lib/gallery-badge';
import { findFontFamily, findFontOption } from '@/lib/store-fonts';

/** Camada fixa sobre o card da galeria: não rola com as fotos e não captura cliques. */
export function GalleryBadge({ badge: b }: { badge: Badge }) {
  const family = b.font === 'inherit' ? undefined : findFontFamily(findFontOption(b.font).family);
  const fx = badgeEffects(b);
  const vars = {
    '--gb-l-m': `${b.mobile.left}px`, '--gb-b-m': `${b.mobile.bottom}px`, '--gb-fs-m': `${b.mobile.text_size}px`, '--gb-is-m': `${b.mobile.icon_size}px`,
    '--gb-h-m': b.mobile.height ? `${b.mobile.height}px` : 'auto', '--gb-w-m': b.mobile.width ? `${b.mobile.width}px` : 'auto',
    '--gb-l-d': `${b.desktop.left}px`, '--gb-b-d': `${b.desktop.bottom}px`, '--gb-fs-d': `${b.desktop.text_size}px`, '--gb-is-d': `${b.desktop.icon_size}px`,
    '--gb-h-d': b.desktop.height ? `${b.desktop.height}px` : 'auto', '--gb-w-d': b.desktop.width ? `${b.desktop.width}px` : 'auto',
    background: badgeBackground(b.bg, b.bg_opacity), color: b.text_color, fontWeight: b.weight, gap: b.gap,
    padding: `${b.pad_y}px ${b.pad_x}px`, borderRadius: b.radius,
    border: b.border_width ? `${b.border_width}px solid ${b.border_color}` : 'none',
    boxShadow: fx.boxShadow, letterSpacing: `${b.letter_spacing}px`, lineHeight: b.line_height,
    '--gb-ps': b.pulse_scale / 100, '--gb-po': b.pulse_opacity / 100, '--gb-pd': `${b.pulse_speed}s`, '--gb-pg': b.pulse_glow ? b.icon_glow_color : 'transparent',
    fontFamily: family?.stack,
  } as CSSProperties;
  const cls = `gallery-badge${b.mobile.show ? '' : ' gb-hide-m'}${b.desktop.show ? '' : ' gb-hide-d'}`;
  return <span data-gallery-badge="" className={cls} style={vars}>
    {family?.google && <link rel="stylesheet" href={`https://fonts.googleapis.com/css2?family=${family.google}&display=swap`} />}
    {b.icon && <span className={`gallery-badge-icon${b.icon_pulse ? ' gb-pulse' : ''}`} style={{ color: b.icon_color, background: b.icon_bg ?? undefined, borderRadius: 999, padding: b.icon_bg ? 2 : 0, filter: fx.iconFilter }}><TickerGlyph icon={b.icon} size={16} strokeWidth={b.icon_stroke} /></span>}
    <span className="gallery-badge-text" style={{ textShadow: fx.textShadow }}>{b.text}</span>
  </span>;
}
