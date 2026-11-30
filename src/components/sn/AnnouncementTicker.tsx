import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { BadgeCheck, Clock, CreditCard, Flame, Gift, Headset, Heart, Lock, Package, Percent, Shield, ShoppingCart, Sparkles, Star, Tag, Truck, Zap, type LucideIcon } from 'lucide-react';
import { findFontFamily, findFontOption } from '@/lib/store-fonts';
import { resolveTicker, tickerDuration, tickerRepeats, visibleTickerMessages, type TickerConfig, type TickerIcon, type TickerMessage } from '@/lib/announcement-ticker';

const ICONS: Record<Exclude<TickerIcon, 'pix'>, LucideIcon> = { truck: Truck, gift: Gift, star: Star, shield: Shield, lock: Lock, cart: ShoppingCart, tag: Tag, zap: Zap, flame: Flame, heart: Heart, percent: Percent, 'credit-card': CreditCard, package: Package, clock: Clock, sparkles: Sparkles, 'badge-check': BadgeCheck, headset: Headset };
function PixIcon({ size }: { size: number }) {
  return <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" aria-hidden><path d="M12 2.6 9.2 5.4a3 3 0 0 1 2.1.9L12 7l.7-.7a3 3 0 0 1 2.1-.9L12 2.6Zm-4.6 4.1H5.7L2.6 9.8a3 3 0 0 0 0 4.4l3.1 3.1h1.7c.5 0 1-.2 1.4-.6l2.1-2.1a1.5 1.5 0 0 1 2.2 0l2.1 2.1c.4.4.9.6 1.4.6h1.7l3.1-3.1a3 3 0 0 0 0-4.4l-3.1-3.1h-1.7c-.5 0-1 .2-1.4.6l-2.1 2.1a1.5 1.5 0 0 1-2.2 0L8.8 7.3c-.4-.4-.9-.6-1.4-.6Zm1.8 11.9L12 21.4l2.8-2.8a3 3 0 0 1-2.1-.9L12 17l-.7.7a3 3 0 0 1-2.1.9Z" /></svg>;
}
export function TickerGlyph({ icon, size, strokeWidth = 2, fill = false }: { icon: TickerIcon; size: number; strokeWidth?: number; fill?: boolean }) {
  if (icon === 'pix') return <PixIcon size={size} />;
  const Icon = ICONS[icon];
  return <Icon size={size} strokeWidth={strokeWidth} fill={fill ? 'currentColor' : 'none'} aria-hidden />;
}
const SEPARATORS = { none: '', dot: '•', bar: '|', star: '★', diamond: '◆', glow: '●' } as const;

function Separator({ c }: { c: TickerConfig }) {
  if (c.separator === 'none') return null;
  if (c.separator === 'line') return <span className="ticker-sep ticker-sep-line" aria-hidden />;
  return <span className={`ticker-sep${c.separator === 'glow' ? ' ticker-sep-glow' : ''}`} aria-hidden>{SEPARATORS[c.separator]}</span>;
}

function Item({ m, c }: { m: TickerMessage; c: TickerConfig }) {
  const icon = m.icon ? <span className="ticker-icon"><TickerGlyph icon={m.icon} size={c.icon_size} strokeWidth={c.icon_stroke / 10} fill={c.icon_fill} /></span> : null;
  const body = <>{c.icon_position === 'before' && icon}<span className={m.highlight ? 'tk-hl' : undefined}>{m.text}</span>{c.icon_position === 'after' && icon}</>;
  return <li className="ticker-item">
    {m.link ? <a href={m.link} target={/^https:/i.test(m.link) ? '_blank' : undefined} rel={/^https:/i.test(m.link) ? 'noopener noreferrer' : undefined}>{body}</a> : <span className="ticker-item-body">{body}</span>}
    <Separator c={c} />
  </li>;
}

/** Faixa animada acima do cabeçalho. Animação em CSS (transform), dois grupos idênticos para laço contínuo. */
export function AnnouncementTicker({ config }: { config: Partial<TickerConfig> | undefined }) {
  const c = resolveTicker(config);
  const group = useRef<HTMLUListElement>(null);
  const [width, setWidth] = useState(0);
  const messages = c ? visibleTickerMessages(c) : [];
  const key = JSON.stringify(c ? [messages, c.gap, c.icon_size, c.mobile.font_size, c.desktop.font_size, c.font, c.font_weight, c.letter_spacing, c.separator, c.separator_size] : null);
  useEffect(() => {
    const el = group.current; if (!el) return;
    const measure = () => setWidth(el.scrollWidth);
    measure(); const ro = new ResizeObserver(measure); ro.observe(el); return () => ro.disconnect();
  }, [key]);
  if (!c || !messages.length || (!c.mobile.enabled && !c.desktop.enabled)) return null;
  const family = findFontFamily(findFontOption(c.font).family);
  const repeats = tickerRepeats(messages.length);
  const list = Array.from({ length: repeats }, () => messages).flat();
  const style = {
    '--tk-bg': c.bg, '--tk-text': c.text_color, '--tk-icon': c.icon_color, '--tk-sep': c.separator_color, '--tk-hl': c.highlight_color,
    '--tk-border': `${c.border_width}px solid ${c.border_color}`, '--tk-weight': c.font_weight, '--tk-ls': `${c.letter_spacing / 10}em`,
    '--tk-gap': `${c.gap}px`, '--tk-px': `${c.padding_x}px`, '--tk-icon-gap': `${c.icon_gap}px`,
    '--tk-sep-size': `${c.separator_size}px`, '--tk-sep-gap': `${c.separator_gap}px`,
    '--tk-align': c.align === 'top' ? 'flex-start' : c.align === 'bottom' ? 'flex-end' : 'center',
    '--tk-h-m': `${c.mobile.height}px`, '--tk-h-d': `${c.desktop.height}px`, '--tk-fs-m': `${c.mobile.font_size}px`, '--tk-fs-d': `${c.desktop.font_size}px`,
    '--tk-dur-m': `${tickerDuration(width || 800, c.mobile.speed)}s`, '--tk-dur-d': `${tickerDuration(width || 800, c.desktop.speed)}s`,
    ...(family ? { fontFamily: family.stack } : {}),
  } as CSSProperties;
  const cls = ['announcement-ticker', c.mobile.enabled ? '' : 'tk-hide-m', c.desktop.enabled ? '' : 'tk-hide-d', c.uppercase ? 'tk-upper' : '', c.animate ? 'tk-animate' : 'tk-static', c.paused ? 'tk-paused' : '', c.direction === 'ltr' ? 'tk-ltr' : '', c.fx_icon_glow ? 'tk-fx-icons' : '', c.fx_sep_glow ? 'tk-fx-sep' : '', c.fx_text_glow ? 'tk-fx-text' : ''].filter(Boolean).join(' ');
  return <div className={cls} style={style} role="region" aria-label="Avisos da loja" data-editor-section="header-ticker">
    {family && <link rel="stylesheet" href={`https://fonts.googleapis.com/css2?family=${family.google}&display=swap`} />}
    <div className="ticker-track">
      <ul ref={group} className="ticker-group">{list.map((m, i) => <Item key={`${m.id}-${i}`} m={m} c={c} />)}</ul>
      {c.animate && <ul className="ticker-group" aria-hidden>{list.map((m, i) => <Item key={`b-${m.id}-${i}`} m={m} c={c} />)}</ul>}
    </div>
  </div>;
}
