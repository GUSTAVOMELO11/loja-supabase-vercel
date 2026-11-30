import { resolveHomeSectionTypography } from '@/lib/home-sections';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import useEmblaCarousel from 'embla-carousel-react';
import { useQuery } from '@tanstack/react-query';
import { MessageCircleMore, Star } from 'lucide-react';
import type { HomeSection } from '@/lib/home-sections';
import { listHomeReviewSources } from '@/lib/store.functions';
import { DEFAULT_TESTIMONIALS, referencedReviewProducts, resolveTestimonials, type ResolvedTestimonial, type Testimonials } from '@/lib/testimonials';

type LinkProduct = { id: string; slug: string; title: string };
const SHADOWS = { none: 'none', small: '0 6px 18px -10px rgba(40, 20, 70, 0.22)', medium: '0 14px 32px -14px rgba(40, 20, 70, 0.32)' } as const;

/** Seção "Depoimentos (Avaliações)"; sem depoimentos reais visíveis, não aparece para o cliente. */
export function TestimonialsSection({ section, storeId, products, device, preview = false }: { section: HomeSection; storeId?: string | undefined; products: LinkProduct[]; device?: 'mobile' | 'desktop' | undefined; preview?: boolean }) {
  section = resolveHomeSectionTypography(section);
  const t: Testimonials = { ...DEFAULT_TESTIMONIALS, ...section.testimonials };
  const productIds = referencedReviewProducts(t);
  const { data: sources = [] } = useQuery({
    queryKey: ['home-review-sources', storeId, productIds.join(',')],
    queryFn: () => listHomeReviewSources({ data: { storeId: storeId!, productIds } }),
    enabled: !!storeId && productIds.length > 0,
    staleTime: 60_000,
  });
  if (!section.enabled) return null;
  const items = resolveTestimonials(t, sources);
  if (!items.length && !preview) return null;
  const byProduct = new Map(products.map(p => [p.id, p]));
  const title = section.title.trim(), subtitle = section.subtitle.trim();
  const showTitle = section.show_title && !!title, showSubtitle = section.show_subtitle && !!subtitle;
  const vars = {
    '--tm-bg': section.section_bg || '#f6f0fc', '--tm-accent': t.accent, '--tm-card': t.card_bg, '--tm-text': t.text_color,
    '--tm-name': t.name_color, '--tm-initials': t.initials_color, '--tm-circle': t.circle_color, '--tm-star': t.star_color,
    '--tm-dot': t.dot_inactive, '--tm-dot-active': t.dot_active, '--tm-border': t.border_color, '--tm-border-w': `${t.border_width}px`,
    '--tm-shadow': SHADOWS[t.shadow], '--tm-radius': `${t.card_radius}px`, '--tm-text-size': `${t.text_size}px`,
    '--tm-star-size': `${t.star_size}px`, '--tm-star-gap': `${t.star_gap}px`, '--tm-dot-size': `${t.dot_size}px`, '--tm-dot-gap': `${t.dot_gap}px`,
    '--tm-pt': `${t.padding_top}px`, '--tm-pb': `${t.padding_bottom}px`, '--tm-gap': `${t.card_gap}px`, '--tm-pad': `${t.card_padding}px`,
    '--tm-max': `${t.max_width}px`, '--tm-min-h': `${t.card_min_height}px`,
    '--tm-per-m': t.per_view_mobile, '--tm-per-d': t.per_view_desktop,
  } as CSSProperties;
  const words = title.split(/\s+/);
  const lastWord = t.highlight_last_word && words.length > 1 ? words.pop() : undefined;
  const titleFont = t.title_font === 'body' ? { fontFamily: 'var(--font-sn-body)' } : {};
  const card = (item: ResolvedTestimonial) => <TestimonialCard key={item.id} item={item} config={t} product={t.show_product && item.product_id ? byProduct.get(item.product_id) : undefined} preview={preview} />;
  return (
    <section data-editor-section={section.id} data-editor-section-id={section.id} data-device={device} className="testimonials" style={vars}>
      <div className="testimonials__inner">
        {(showTitle || showSubtitle || t.show_icon) && (
          <header style={{ textAlign: section.align, marginBottom: section.content_gap }}>
            {t.show_icon && <div className="testimonials__ornament" data-align={section.align} aria-hidden="true"><span /><MessageCircleMore size={36} strokeWidth={1.8} /><span /></div>}
            {showTitle && (
              <h2 className="testimonials__title" style={{ fontSize: section.title_size, color: section.title_color, fontWeight: t.title_weight, ...titleFont }}>
                {lastWord ? <>{words.join(' ')} <span className="testimonials__highlight">{lastWord}</span></> : title}
              </h2>
            )}
            {showSubtitle && <p style={{ fontSize: section.subtitle_size, color: section.subtitle_color, marginTop: section.heading_gap }}>{subtitle}</p>}
          </header>
        )}
        {!items.length ? (
          <div className="testimonials__empty">Nenhum depoimento visível. Adicione um depoimento real ou selecione avaliações dos produtos no painel ao lado. Sem depoimentos, a seção não aparece para os clientes.</div>
        ) : t.display === 'carousel' ? (
          <TestimonialsCarousel count={items.length} config={t}>{items.map(item => <div key={item.id} className="testimonials__slide">{card(item)}</div>)}</TestimonialsCarousel>
        ) : (
          <div className="testimonials__list">{items.map(card)}</div>
        )}
      </div>
    </section>
  );
}

function TestimonialCard({ item, config, product, preview }: { item: ResolvedTestimonial; config: Testimonials; product?: LinkProduct | undefined; preview: boolean }) {
  return (
    <article className="testimonials__card">
      {config.show_stars && (
        <div className="testimonials__stars" role="img" aria-label={`Nota ${item.rating} de 5`}>
          {[1, 2, 3, 4, 5].map(n => <Star key={n} className={n <= item.rating ? 'is-on' : ''} aria-hidden="true" />)}
        </div>
      )}
      <p className="testimonials__text">{item.text}</p>
      <footer className="testimonials__author">
        {item.photo ? <img src={item.photo} alt="" className="testimonials__avatar" loading="lazy" /> : item.initials ? <span className="testimonials__avatar" aria-hidden="true">{item.initials}</span> : null}
        <span className="min-w-0">
          <span className="testimonials__name">{item.name}</span>
          {product && <a className="testimonials__product" href={`/produto/${encodeURIComponent(product.slug)}`} onClick={preview ? e => e.preventDefault() : undefined}>{product.title}</a>}
        </span>
      </footer>
    </article>
  );
}

function TestimonialsCarousel({ count, config, children }: { count: number; config: Testimonials; children: ReactNode }) {
  const [viewport, api] = useEmblaCarousel({ align: 'start', containScroll: 'trimSnaps', loop: false, duration: 28 });
  const [snaps, setSnaps] = useState<number[]>([]);
  const [selected, setSelected] = useState(0);
  const lastInteraction = useRef(0);
  const hovering = useRef(false);
  useEffect(() => {
    if (!api) return;
    const update = () => { setSnaps(api.scrollSnapList()); setSelected(api.selectedScrollSnap()); };
    const touched = () => { lastInteraction.current = Date.now(); };
    update(); api.on('select', update); api.on('reInit', update); api.on('pointerDown', touched);
    return () => { api.off('select', update); api.off('reInit', update); api.off('pointerDown', touched); };
  }, [api]);
  useEffect(() => { api?.reInit(); }, [api, count, config.per_view_mobile, config.per_view_desktop, config.card_gap]);
  useEffect(() => {
    if (!api || !config.autoplay || snaps.length < 2) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => {
      if (hovering.current || Date.now() - lastInteraction.current < config.interval) return;
      if (api.canScrollNext()) api.scrollNext(); else api.scrollTo(0);
    }, config.interval);
    return () => window.clearInterval(timer);
  }, [api, config.autoplay, config.interval, snaps.length]);
  return (
    <div onMouseEnter={() => { hovering.current = true; }} onMouseLeave={() => { hovering.current = false; }} onFocusCapture={() => { hovering.current = true; }} onBlurCapture={() => { hovering.current = false; }}>
      <div ref={viewport} className="testimonials__viewport"><div className="testimonials__track">{children}</div></div>
      {config.dots && snaps.length > 1 && (
        <div className="testimonials__dots">
          {snaps.map((_, i) => <button key={i} type="button" aria-label={`Ir para depoimento ${i + 1}`} aria-current={selected === i} className={selected === i ? 'is-active' : ''} onClick={() => { lastInteraction.current = Date.now(); api?.scrollTo(i); }} />)}
        </div>
      )}
    </div>
  );
}
