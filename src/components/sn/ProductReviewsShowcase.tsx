import { lazy, Suspense, useCallback, useEffect, useId, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { BadgeCheck, ChevronLeft, ChevronRight, Play, Star } from 'lucide-react';
import { MediaViewer, type ViewerItem } from '@/components/product/ReviewMediaViewer';
import { CreatorVideos } from '@/components/product/CreatorVideos';
import { ReviewImage } from '@/components/product/ReviewImage';
import type { Product, Review, StoreSettings } from '@/lib/product-types';
import { getMoreReviews } from '@/lib/store.functions';
import {
  countLabel, externalRatingFor, filterReviews, formatCount, formatRating, ratingDistribution, realReviewSummary,
  resolveNearTitleReviewLook, resolveReviewColors, reviewColumns, reviewConfirmed, reviewMediaItems, shownReviewSummary,
  visibleReviews, REVIEWS_PAGE_SIZE, type ProductReviewsConfig, type ReviewFilter,
} from '@/lib/product-reviews';
import './ProductReviewsShowcase.css';

const ReviewSubmission = lazy(() => import('./ProductReviewSubmission'));
/** One SVG per rating; partial stars share one path without image/font requests. */
export function ColorStars({ value, size, color, track = '#ebebed' }: { value: number; size: number; color: string; track?: string }) {
  const id = `review-star-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const width = size * 5 + 8;
  const rating = Number.isFinite(value) ? Math.max(0, Math.min(5, value)) : 0;
  const full = Math.floor(rating);
  const fillWidth = Math.min(width, full * (size + 2) + (rating - full) * size);
  const stars = [0, 1, 2, 3, 4].map(i => <use key={i} href={`#${id}`} transform={`translate(${i * (size + 2)} 0) scale(${size / 24})`} />);
  return <svg className="reference-review-stars" width={width} height={size} viewBox={`0 0 ${width} ${size}`} role="img" aria-label={`Nota ${formatRating(rating)} de 5`} style={{ display: 'inline-block', flexShrink: 0, verticalAlign: 'middle' }}>
    <defs><path id={id} d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21 7 14.2 2 9.3l6.9-1Z" /><clipPath id={`${id}-fill`}><rect width={fillWidth} height={size} /></clipPath></defs>
    <g fill={track}>{stars}</g><g fill={color} clipPath={`url(#${id}-fill)`}>{stars}</g>
  </svg>;
}

/** Resumo junto ao nome do produto: ★★★★★ 4,8 (128 avaliações). Leva até a seção Avaliações. */
export function NearTitleRating({ product, config, onOpen }: { product: Product; config: ProductReviewsConfig | undefined; onOpen: () => void }) {
  const look = resolveNearTitleReviewLook(config);
  const decimal = "comma";
  const { rating, count } = shownReviewSummary(product);
  if (count === 0) return null;
  return (
    <button
      type="button"
      data-editor-section="rating"
      onClick={onOpen}
      className="inline-flex items-center gap-1.5 rounded-full text-left"
      style={{ fontSize: look.text_size, marginTop: look.position === "below" ? look.spacing : 0, marginBottom: look.position === "above" ? look.spacing : 0 }}
      aria-label={`Nota ${formatRating(rating, decimal)} de 5, ${formatCount(count)} ${countLabel(count)}. Ver avaliações`}
    >
      <ColorStars value={rating} size={look.star_size} color={look.star_color} />
      <span className="font-bold" style={{ color: look.rating_color }}>{formatRating(rating, decimal)}</span>
      {look.show_count && <span style={{ color: look.count_color }}>({formatCount(count)} {countLabel(count)})</span>}
    </button>
  );
}


function ReviewText({ text }: { text: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [clipped, setClipped] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || expanded) return;
    const measure = () => setClipped(el.scrollHeight > el.clientHeight + 1);
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(el);
    return () => observer?.disconnect();
  }, [text, expanded]);
  return <><p ref={ref} className="reference-review-text" data-expanded={expanded}>{text}</p>
    {(clipped || expanded) && <button type="button" className="reference-review-expand" aria-expanded={expanded} onClick={() => setExpanded(v => !v)}>{expanded ? 'Mostrar menos' : 'Mostrar mais'}</button>}</>;
}

function ReviewMedia({ review, onOpen }: { review: Review; onOpen: (items: ViewerItem[], index: number) => void }) {
  const items = reviewMediaItems(review);
  const [index, setIndex] = useState(0);
  const touch = useRef<number | null>(null);
  const swipedAt = useRef(0);
  const current = items[index] ?? items[0];
  if (!current) return null;
  const go = (direction: number) => setIndex(n => (n + direction + items.length) % items.length);
  return <div className="reference-review-media" role="group" aria-label={`Fotos e vídeos de ${review.name}`}>
    <button type="button" className="reference-review-media-open" aria-label={`${current.type === 'image' ? 'Ampliar foto' : 'Assistir vídeo'} de ${review.name}`}
      onClick={() => { if (Date.now() - swipedAt.current > 500) onOpen(items, index); }}
      onTouchStart={e => { touch.current = e.touches[0]?.clientX ?? null; }}
      onTouchEnd={e => { const x = e.changedTouches[0]?.clientX; if (items.length > 1 && touch.current !== null && x !== undefined && Math.abs(x - touch.current) > 40) { go(x < touch.current ? 1 : -1); swipedAt.current = Date.now(); } touch.current = null; }}>
      {current.type === 'image'
        ? <ReviewImage url={current.url} width={360} height={540} widthHint={360} sizes="(min-width: 1024px) 260px, (min-width: 700px) 30vw, 46vw" alt={`Foto enviada por ${review.name}`} />
        : <span className="reference-review-video"><Play size={30} fill="currentColor" aria-hidden /></span>}
    </button>
    {items.length > 1 && <>
      <div className="reference-review-dots" aria-label="Selecionar mídia">{items.slice(0, 6).map((item, n) => <button key={`${item.url}-${n}`} type="button" aria-label={`Mídia ${n + 1} de ${items.length}`} aria-current={index === n ? 'true' : undefined} onClick={() => setIndex(n)} />)}</div>
      <button type="button" className="reference-review-media-nav reference-review-media-prev" aria-label={`Foto anterior de ${review.name}`} onClick={() => go(-1)}><ChevronLeft size={18} /></button>
      <button type="button" className="reference-review-media-nav reference-review-media-next" aria-label={`Próxima foto de ${review.name}`} onClick={() => go(1)}><ChevronRight size={18} /></button>
    </>}
  </div>;
}

function ReviewCard({ review, onOpen }: { review: Review; onOpen: (items: ViewerItem[], index: number) => void }) {
  return <article className="reference-review-card" data-review-card>
    <ReviewMedia review={review} onOpen={onOpen} />
    <div className="reference-review-copy">
      <ColorStars value={Number(review.rating) || 0} size={14} color="var(--reviews-stars)" track="var(--reviews-bar-track)" />
      <p className="reference-review-name">{review.name}{reviewConfirmed(review) && <BadgeCheck size={11} fill="currentColor" aria-label="Compra confirmada" className="reference-review-verified" />}</p>
      {review.text?.trim() && <ReviewText text={review.text} />}
    </div>
  </article>;
}

const subscribeColumns = (notify: () => void) => { window.addEventListener('resize', notify, { passive: true }); return () => window.removeEventListener('resize', notify); };
const columnSnapshot = () => window.innerWidth >= 1024 ? 4 : window.innerWidth >= 700 ? 3 : 2;
const serverColumns = () => 2;

/** Only the reference layout exists. Data, moderation flags and server pagination stay product-specific. */
export function ProductReviewsShowcase({ product, config, preview = false, store }: { product: Product; config: ProductReviewsConfig | undefined; preview?: boolean; store?: StoreSettings }) {
  const colors = resolveReviewColors(config);
  const summary = shownReviewSummary(product);
  const total = realReviewSummary(product).count;
  const external = externalRatingFor(config, product.id);
  const dist = ratingDistribution(product);
  const columns = useSyncExternalStore(subscribeColumns, columnSnapshot, serverColumns);
  const [filter, setFilter] = useState<ReviewFilter>('all');
  const [result, setResult] = useState(() => ({ product, filter: 'all' as ReviewFilter, reviews: visibleReviews(product), total }));
  const [shown, setShown] = useState(REVIEWS_PAGE_SIZE);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const generation = useRef(0);
  const inFlight = useRef(false);
  const [viewer, setViewer] = useState<{ items: ViewerItem[]; index: number } | null>(null);
  const [writing, setWriting] = useState(false);
  const closeViewer = useCallback(() => setViewer(null), []);

  useEffect(() => {
    const token = ++generation.current;
    inFlight.current = false;
    setShown(REVIEWS_PAGE_SIZE);
    setError('');
    if (filter === 'all' || preview) {
      const list = filterReviews(visibleReviews(product), filter);
      setResult({ product, filter, reviews: list, total: filter === 'all' ? total : list.length });
      setLoading(false);
      return () => { if (generation.current === token) generation.current++; };
    }
    setLoading(true);
    getMoreReviews({ data: { slug: product.slug, offset: 0, limit: REVIEWS_PAGE_SIZE, filter } })
      .then(data => { if (generation.current === token) setResult({ product, filter, reviews: data.reviews, total: data.total }); })
      .catch(() => { if (generation.current === token) setError('Não foi possível carregar as avaliações. Tente novamente.'); })
      .finally(() => { if (generation.current === token) setLoading(false); });
    return () => { if (generation.current === token) generation.current++; };
  }, [product, filter, preview, total, retry]);

  const current = result.product === product && result.filter === filter;
  const loaded = current ? result.reviews : [];
  const filteredTotal = current ? result.total : 0;
  const loadMore = async () => {
    if (inFlight.current || loading) return;
    const target = Math.min(filteredTotal, shown + REVIEWS_PAGE_SIZE);
    if (target <= loaded.length || preview) { setShown(target); return; }
    const token = generation.current;
    inFlight.current = true; setLoading(true); setError('');
    try {
      const data = await getMoreReviews({ data: { slug: product.slug, offset: loaded.length, limit: Math.min(20, target - loaded.length), filter } });
      if (generation.current !== token) return;
      setResult(previous => ({ ...previous, reviews: [...previous.reviews, ...data.reviews], total: data.total }));
      setShown(Math.min(target, data.total));
    } catch { if (generation.current === token) setError('Não foi possível carregar mais avaliações. Tente novamente.'); }
    finally { if (generation.current === token) { inFlight.current = false; setLoading(false); } }
  };
  const style = Object.fromEntries(Object.entries(colors).map(([key, value]) => [`--reviews-${key.replaceAll('_', '-')}`, value])) as CSSProperties;
  const hasHighlights = config?.show_highlights !== false && (product.creator_videos?.length ?? 0) > 0;
  const cards = loaded.slice(0, shown);
  return <section id="sn-tabs" aria-label="Avaliações de clientes" data-reviews-model="reference" className="reference-reviews" style={style}>
    <div className="reference-reviews-inner">
      {hasHighlights && <div className="reference-review-highlights"><CreatorVideos videos={product.creator_videos} sections={product.sections ?? {}} /></div>}
      {summary.count > 0 && <div className="reference-reviews-summary" data-review-summary>
        <h2 className="sr-only">Avaliações de clientes</h2>
        <p className="reference-reviews-average" data-review-average>{formatRating(summary.rating).replace(/,0$/, '')}</p>
        <ColorStars value={summary.rating} size={22} color="var(--reviews-stars)" track="var(--reviews-bar-track)" />
        <p className="reference-reviews-count" data-review-count>{formatCount(summary.count)} {countLabel(summary.count)}</p>
        {!summary.manual && <div className="reference-review-distribution" aria-label="Distribuição das notas">{[5, 4, 3, 2, 1].map(rating => <button type="button" className="reference-review-bar" data-review-bar={rating} aria-label={`Filtrar ${rating} ${rating === 1 ? 'estrela' : 'estrelas'}: ${dist[rating - 1] ?? 0} avaliações`} key={rating} onClick={() => setFilter(String(rating) as ReviewFilter)}>
          <span>{rating}</span><Star size={14} fill="currentColor" strokeWidth={0} aria-hidden /><span className="reference-review-track"><span style={{ width: `${Math.min(100, ((dist[rating - 1] ?? 0) / Math.max(1, total)) * 100)}%` }} /></span><span>{formatCount(dist[rating - 1] ?? 0)}</span>
        </button>)}</div>}
      </div>}
      {external && <p className="reference-reviews-external">Avaliações no {external.source}: {formatRating(external.rating)} de 5{external.count ? ` (${formatCount(external.count)} ${countLabel(external.count)})` : ''}</p>}
      <div className="reference-reviews-actions">
        <button type="button" className="reference-review-write" onClick={() => setWriting(true)}>Escrever uma avaliação</button>
        <select aria-label="Filtrar avaliações" value={filter} onChange={e => setFilter(e.target.value as ReviewFilter)}><option value="all">Todas</option><option value="media">Com fotos e vídeos</option>{[5, 4, 3, 2, 1].map(n => <option key={n} value={n}>{n} {n === 1 ? 'estrela' : 'estrelas'}</option>)}</select>
      </div>
      {!error && !cards.length && (loading || !current) && <p className="reference-reviews-status" role="status">Carregando avaliações…</p>}
      {cards.length > 0 && <div className="reference-reviews-columns" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>{reviewColumns(cards, columns).map((lane, column) => <div key={column} className="reference-reviews-lane">{lane.map((review, index) => <ReviewCard key={`${product.id}-${column}-${review.name}-${index}`} review={review} onOpen={(items, start) => { if (!preview) setViewer({ items, index: start }); }} />)}</div>)}</div>}
      {!loading && current && !cards.length && !error && <p className="reference-reviews-status">{total ? 'Nenhuma avaliação neste filtro.' : 'Este produto ainda não tem avaliações. Seja o primeiro a avaliar.'}</p>}
      {error && <p className="reference-reviews-status" role="alert">{error} <button type="button" onClick={() => filter !== 'all' && !current ? setRetry(n => n + 1) : void loadMore()}>Tentar novamente</button></p>}
      {current && shown < filteredTotal && <button type="button" className="reference-review-more" disabled={loading} onClick={() => void loadMore()}>{loading ? 'Carregando…' : 'Ver mais avaliações'}</button>}
    </div>
    {viewer && typeof document !== 'undefined' && createPortal(<MediaViewer items={viewer.items} start={viewer.index} onClose={closeViewer} background={colors.viewer} />, document.body)}
    {writing && <Suspense fallback={<p role="status" className="reference-reviews-status">Abrindo formulário…</p>}><ReviewSubmission product={product} store={store} preview={preview} colors={colors} onClose={() => setWriting(false)} /></Suspense>}
  </section>;
}
