import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { findFontFamily, findFontOption } from '@/lib/store-fonts';
import { tickerDuration, tickerRepeats } from '@/lib/announcement-ticker';
import { resolveMarqueeLook, resolveMarqueeSpacing, visibleMarqueeItems, type MarqueeItem, type MarqueeLook } from '@/lib/home-marquee';
import { TickerGlyph } from '@/components/sn/AnnouncementTicker';
import type { HomeSettings } from '@/lib/product-types';

const SEPARATORS = { none: '', dot: '•', bar: '|', star: '★', diamond: '◆', glow: '●', circle: '○' } as const;

function Separator({ c }: { c: MarqueeLook }) {
  if (c.separator === 'none') return null;
  if (c.separator === 'line') return <span className="hm-sep hm-sep-line" aria-hidden />;
  return <span className={`hm-sep${c.separator === 'glow' ? ' hm-sep-glow' : ''}`} aria-hidden>{SEPARATORS[c.separator]}</span>;
}

function Item({ m, c }: { m: MarqueeItem; c: MarqueeLook }) {
  const icon = m.icon && c.icons_visible ? <span className="hm-icon"><TickerGlyph icon={m.icon} size={16} strokeWidth={c.icon_stroke / 10} /></span> : null;
  const body = <>{c.icon_position === 'before' && icon}<span className="hm-text" style={m.highlight ? { color: m.highlight } : undefined}>{m.text}</span>{c.icon_position === 'after' && icon}</>;
  return <li className="hm-item">
    {m.link ? <a href={m.link} target={/^https:/i.test(m.link) ? '_blank' : undefined} rel={/^https:/i.test(m.link) ? 'noopener noreferrer' : undefined}>{body}</a> : <span className="hm-item-body">{body}</span>}
    <Separator c={c} />
  </li>;
}

/**
 * Texto rolante da Página Inicial com aparência avançada (home.marquee_look).
 * Sem configuração salva, renderiza a faixa clássica — nada muda para lojas existentes.
 */
export function HomeMarquee({ home, bg, text }: { home: Pick<HomeSettings, 'marquee_look' | 'marquee_items' | 'marquee_spacing'>; bg: string; text: string }) {
  const c = resolveMarqueeLook(home);
  const spacing = resolveMarqueeSpacing(home);
  const spacingStyle = { '--hm-top-m': `${spacing.mobile}px`, '--hm-top-d': `${spacing.desktop}px` } as CSSProperties;
  const group = useRef<HTMLUListElement>(null);
  const [width, setWidth] = useState(0);
  const items = c ? visibleMarqueeItems(c) : [];
  const key = JSON.stringify(c ? [items, c.gap, c.mobile.font_size, c.desktop.font_size, c.font, c.font_weight, c.letter_spacing, c.separator, c.separator_size] : null);
  useEffect(() => {
    const el = group.current; if (!el) return;
    const measure = () => setWidth(el.scrollWidth);
    measure(); const ro = new ResizeObserver(measure); ro.observe(el); return () => ro.disconnect();
  }, [key]);
  if (!c) {
    const legacy = (home.marquee_items ?? []).filter(t => t.trim());
    if (!legacy.length) return null;
    return <section data-editor-section="home-marquee" className="home-marquee-spacing overflow-hidden py-3" style={{ ...spacingStyle, background: bg, color: text }}>
      <div className="sn-marquee flex w-max gap-10 whitespace-nowrap text-[13px] font-semibold uppercase tracking-wide">
        {[0, 1].map((copy) => (
          <div key={copy} className="flex gap-10" aria-hidden={copy === 1}>
            {[...legacy, ...legacy].map((item, i) => <span key={i} className="flex items-center gap-10">{item}<span>★</span></span>)}
          </div>
        ))}
      </div>
    </section>;
  }
  if (!items.length || (!c.mobile.enabled && !c.desktop.enabled)) return null;
  const family = findFontFamily(findFontOption(c.font).family);
  const repeats = tickerRepeats(items.length);
  const list = Array.from({ length: repeats }, () => items).flat();
  const style = {
    ...spacingStyle,
    '--hm-bg': bg, '--hm-text': text, '--hm-icon': c.icon_color, '--hm-sep': c.separator_color,
    '--hm-border-top': `${c.border_top_width}px solid ${c.border_top_color}`, '--hm-border-bottom': `${c.border_bottom_width}px solid ${c.border_bottom_color}`,
    '--hm-weight': c.font_weight, '--hm-ls': `${c.letter_spacing / 10}em`, '--hm-lh': c.line_height / 10,
    '--hm-gap': `${c.gap}px`, '--hm-py': `${c.padding_y}px`, '--hm-icon-gap': `${c.icon_gap}px`,
    '--hm-sep-size': `${c.separator_size}px`, '--hm-sep-gap': `${c.separator_gap}px`,
    '--hm-align': c.align === 'top' ? 'flex-start' : c.align === 'bottom' ? 'flex-end' : 'center',
    '--hm-h-m': `${c.mobile.height}px`, '--hm-h-d': `${c.desktop.height}px`,
    '--hm-fs-m': `${c.mobile.font_size}px`, '--hm-fs-d': `${c.desktop.font_size}px`,
    '--hm-is-m': `${c.mobile.icon_size}px`, '--hm-is-d': `${c.desktop.icon_size}px`,
    '--hm-px-m': `${c.mobile.padding_x}px`, '--hm-px-d': `${c.desktop.padding_x}px`,
    '--hm-dur-m': `${tickerDuration(width || 800, c.mobile.speed)}s`, '--hm-dur-d': `${tickerDuration(width || 800, c.desktop.speed)}s`,
    ...(family ? { fontFamily: family.stack } : {}),
  } as CSSProperties;
  const cls = ['home-marquee home-marquee-spacing', c.mobile.enabled ? '' : 'hm-hide-m', c.desktop.enabled ? '' : 'hm-hide-d', c.uppercase ? 'hm-upper' : '', c.animate ? 'hm-animate' : 'hm-static', c.paused ? 'hm-paused' : '', c.direction === 'ltr' ? 'hm-ltr' : '', c.fx_icon_glow ? 'hm-fx-icons' : '', c.fx_sep_glow ? 'hm-fx-sep' : '', c.fx_text_shadow ? 'hm-fx-text' : ''].filter(Boolean).join(' ');
  return <section data-editor-section="home-marquee" className={cls} style={style} role="region" aria-label="Avisos promocionais">
    {family && <link rel="stylesheet" href={`https://fonts.googleapis.com/css2?family=${family.google}&display=swap`} />}
    <div className="hm-track">
      <ul ref={group} className="hm-group">{list.map((m, i) => <Item key={`${m.id}-${i}`} m={m} c={c} />)}</ul>
      {c.animate && <ul className="hm-group" aria-hidden>{list.map((m, i) => <Item key={`b-${m.id}-${i}`} m={m} c={c} />)}</ul>}
    </div>
  </section>;
}
