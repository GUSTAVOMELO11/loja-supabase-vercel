import type { CSSProperties } from 'react';
import { INFO_ICON_STROKE, infoIcon } from '@/lib/product-info';
import { responsiveImage } from '@/lib/media-url';
import { ratioCss, type CustomItem, type CustomSection, type CustomStyle } from '@/lib/product-custom-page';
import './product-editorial.css';

/** Uma composição reutilizável, alimentada pelos mesmos campos do editor de detalhes. */
export function ProductEditorialSection({ section: s, style: st }: { section: CustomSection; style: CustomStyle }) {
  const e = s.editorial!;
  // Lista vazia/oculta é uma escolha do lojista: nunca restaura a foto principal.
  const media = e.media !== undefined
    ? e.media.filter(item => !item.hidden && item.url)
    : s.image ? [{ id: 'main', url: s.image, text: e.image_alt || s.title || '' }] : [];
  const facts = (e.facts ?? []).filter(item => !item.hidden && (item.title?.trim() || item.text?.trim()));
  const faq = (s.items ?? []).filter(item => !item.hidden && (item.title?.trim() || item.text?.trim()));
  const variables = {
    '--pe-title-mobile': `${e.title_mobile ?? st.title_size}px`,
    '--pe-title-desktop': `${st.title_size}px`,
    '--pe-text-size': `${st.text_size}px`,
    '--pe-caption-size': `${Math.max(14, st.text_size - 2)}px`,
    '--pe-item-title': `${s.item_title_size ?? 18}px`,
    '--pe-ink': st.title_color,
    '--pe-text': st.text_color,
    '--pe-accent': st.accent_color,
    '--pe-card': s.card_bg || '#ffffff',
    '--pe-border': s.card_border || `${st.text_color}24`,
    '--pe-radius': `${st.radius}px`,
    '--pe-gap': `${s.gap ?? 12}px`,
    '--pe-content-gap': `${s.heading_gap ?? 18}px`,
  } as CSSProperties;
  const heading = <div className="pe-heading" style={{ textAlign: st.align }}>
    {s.eyebrow?.trim() && <p className="pe-eyebrow">{s.eyebrow}</p>}
    {(s.title?.trim() || s.title_highlight?.trim()) && <h2 style={{ fontSize: 'var(--pe-title)' }}>
      {s.title}{s.title && s.title_highlight ? ' ' : ''}{s.title_highlight && <span>{s.title_highlight}</span>}
    </h2>}
    {s.subtitle?.trim() && <p className="pe-subtitle" data-custom-subtitle>{s.subtitle}</p>}
  </div>;
  const photo = media.length > 0 && <div className={`pe-media ${media.length > 1 ? 'pe-media-grid' : ''}`}>
    {media.map(item => <figure key={item.id}>
      <img {...responsiveImage(item.url ?? '', '100vw')} alt={item.text || item.title || e.image_alt || s.title || ''} loading="lazy" draggable={false}
        style={{ aspectRatio: ratioCss(s.ratio), borderRadius: st.radius }} />
      {item.title?.trim() && <figcaption>{item.title}</figcaption>}
    </figure>)}
  </div>;
  const NoteIcon = e.note_icon ? infoIcon(e.note_icon) : null;
  const note = e.note?.trim() && <p className={NoteIcon ? 'pe-note pe-note-icon' : 'pe-note'}>
    {NoteIcon && <NoteIcon size={19} strokeWidth={INFO_ICON_STROKE} aria-hidden="true" />}{e.note}
  </p>;
  const factsView = facts.length > 0 && <EditorialFacts facts={facts} />;

  if (s.type === 'faq') return <div data-editorial-section="faq" style={variables}>
    <div className="pe-faq-heading" style={{ marginBottom: s.heading_gap ?? 24 }}>{heading}</div>
    <div className="pe-faq-grid">{faq.map(item => <article className="pe-question" key={item.id}>
      {item.title && <h3 style={{ fontSize: 'var(--pe-item-title)' }}>{item.title}</h3>}
      {item.text && <p className="pe-body" style={{ fontSize: st.text_size }}>{item.text}</p>}
    </article>)}</div>
  </div>;

  const layout = s.layout ?? 'image_top';
  const side = media.length > 0 && (layout === 'left' || layout === 'right');
  return <div data-editorial-section="image-text" style={variables}>
    <div className={`pe-layout ${side ? 'pe-layout-side' : ''} pe-layout-${layout}`}>
      {photo}
      <div className="pe-copy" style={{ textAlign: st.align }}>
        {heading}
        {s.text?.trim() && <p className="pe-body" style={{ fontSize: st.text_size }}>{s.text}</p>}
        {note}
        {e.facts_position === 'text' && factsView}
      </div>
    </div>
    {e.facts_position !== 'text' && factsView && <div className="pe-facts-below">{factsView}</div>}
  </div>;
}

function EditorialFacts({ facts }: { facts: CustomItem[] }) {
  if (!facts.some(item => item.kicker?.trim())) return <dl className="pe-fact-grid" data-editorial-facts="grid">
    {facts.map(item => <div key={item.id}><dt>{item.title}</dt><dd>{item.text}</dd></div>)}
  </dl>;
  const groups = new Map<string, CustomItem[]>();
  for (const item of facts) {
    const label = item.kicker?.trim() || '';
    groups.set(label, [...(groups.get(label) ?? []), item]);
  }
  return <div className="pe-fact-groups" data-editorial-facts="groups">
    {[...groups].map(([label, items]) => <div className="pe-fact-group" key={label}>
      {label && <h3>{label}</h3>}
      <dl>{items.map(item => <div key={item.id}><dt>{item.title}</dt><dd>{item.text}</dd></div>)}</dl>
    </div>)}
  </div>;
}
