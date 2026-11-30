import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { BadgeCheck, ChevronLeft, ChevronRight, Play, Star, X } from "lucide-react";

import { CreatorVideos } from "@/components/product/CreatorVideos";
import { sizedImage } from "@/lib/media-url";
import { ReviewImage } from '@/components/product/ReviewImage';
import type { Product, Review } from "@/lib/product-types";
import { getMoreReviews } from "@/lib/store.functions";
import { cardShadow, countLabel, formatCount, formatRating, realReviewSummary, shownReviewSummary, reviewConfirmed, reviewLocation, visibleReviews, type ProductReviewsConfig } from "@/lib/product-reviews";
import {
  galleryFont, galleryFontIds, initials, ratingDistribution, resolveGalleryLook, reviewMediaItems, sortReviews, visibleMedia,
  type GalleryLook, type MediaItem,
} from "@/lib/product-reviews-gallery";
import { typographyFontsHref } from "@/lib/store-fonts";

const justify = (a: string) => (a === "left" ? "flex-start" : a === "right" ? "flex-end" : "center");
const ratioOf = (r: GalleryLook["media_ratio"]) => (r === "square" ? "1 / 1" : r === "portrait" ? "3 / 4" : "4 / 3");

function Stars({ value, size, color, gap }: { value: number; size: number; color: string; gap: number }) {
  return (
    <span className="inline-flex shrink-0 items-center" style={{ gap }} role="img" aria-label={`Nota ${formatRating(value)} de 5`}>
      {[0, 1, 2, 3, 4].map((i) => {
        const fill = Math.max(0, Math.min(1, value - i));
        return (
          <span key={i} className="relative inline-block" style={{ width: size, height: size }}>
            <Star size={size} className="absolute inset-0" style={{ color: "#e5e7eb" }} fill="currentColor" strokeWidth={0} />
            <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}><Star size={size} style={{ color }} fill="currentColor" strokeWidth={0} /></span>
          </span>
        );
      })}
    </span>
  );
}

function Thumb({ item, alt, radius, style, extra, look, onClick }: { item: MediaItem; alt: string; radius: number; style?: CSSProperties | undefined; extra?: number; look: GalleryLook; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label={extra ? `Ver mais ${extra} mídias` : item.type === "image" ? `Ampliar ${alt}` : `Assistir vídeo de ${alt}`} className="relative block min-h-0 min-w-0 overflow-hidden bg-muted" style={{ borderRadius: radius, ...style }} data-review-thumb="">
      {item.type === "image" ? (
        <ReviewImage url={item.url} widthHint={480} sizes="auto, (min-width: 768px) 240px, 45vw" alt={alt} className="pointer-events-none size-full object-cover" />
      ) : (
        <>
          <video src={`${item.url}#t=0.1`} preload="none" muted playsInline className="pointer-events-none size-full object-cover" />
          <span className="absolute inset-0 grid place-items-center"><span className="grid size-9 place-items-center rounded-full bg-foreground/55 text-background"><Play size={16} fill="currentColor" /></span></span>
        </>
      )}
      {!!extra && <span className="absolute inset-0 grid place-items-center text-[20px] font-bold" style={{ background: `color-mix(in srgb, ${look.more_bg} ${look.more_opacity}%, transparent)`, color: look.more_color }}>+{extra}</span>}
    </button>
  );
}

/** Galeria da avaliação: 1, 2, 3, 4 ou mais mídias com composição própria e "+X" para as restantes. */
export function ReviewGallery({ r, look, onOpen }: { r: Review; look: GalleryLook; onOpen: (items: MediaItem[], index: number) => void }) {
  const items = reviewMediaItems(r);
  if (!items.length) return null;
  const { shown, extra } = visibleMedia(items.length, look.media_layout, look.media_max);
  const list = items.slice(0, shown);
  const g = look.media_gap, rad = look.media_radius, h = look.media_size;
  const thumb = (i: number, style?: CSSProperties) => (
    <Thumb key={i} item={list[i]!} alt={`Foto ${i + 1} enviada por ${r.name}`} radius={rad} look={look} style={style} extra={i === shown - 1 ? extra : 0} onClick={() => onOpen(items, i)} />
  );
  const wrap: CSSProperties = { gap: g, maxWidth: `${look.media_width}%` };
  if (look.media_layout === "mosaic" && shown >= 3) {
    const right = shown === 3 ? [1, 2] : shown === 4 ? [1, 2, 3] : [1, 2, 3, 4];
    const rightGrid: CSSProperties = shown === 4 ? { gridTemplateColumns: "1fr 1fr", gridTemplateRows: "1fr 1fr" } : shown === 3 ? { gridTemplateRows: "1fr 1fr" } : { gridTemplateColumns: "1fr 1fr", gridTemplateRows: "1fr 1fr" };
    return (
      <div data-review-gallery="mosaic" className="grid" style={{ ...wrap, gridTemplateColumns: "1.65fr 1fr", height: h * 1.4 }}>
        {thumb(0, { height: "100%" })}
        <div className="grid min-h-0" style={{ gap: g, ...rightGrid }}>
          {right.map((i, k) => thumb(i, shown === 4 && k === 0 ? { gridColumn: "1 / span 2" } : undefined))}
        </div>
      </div>
    );
  }
  if (look.media_layout === "grid") {
    return <div data-review-gallery="grid" className="grid grid-cols-3" style={wrap}>{list.map((_, i) => thumb(i, { aspectRatio: ratioOf(look.media_ratio) }))}</div>;
  }
  // Uma mídia, duas lado a lado ou faixa em linha.
  const cols = shown === 1 ? 1 : shown;
  return (
    <div data-review-gallery={shown === 1 ? "single" : "row"} className="grid" style={{ ...wrap, gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, maxWidth: shown === 1 ? `min(${look.media_width}%, 360px)` : wrap.maxWidth }}>
      {list.map((_, i) => thumb(i, { aspectRatio: ratioOf(look.media_ratio), maxHeight: shown <= 2 ? h * 1.3 : h }))}
    </div>
  );
}

function VerifiedSeal({ look }: { look: GalleryLook }) {
  const s = look.verified_style;
  const base: CSSProperties = { color: look.verified_text_color, fontSize: look.verified_size, fontFamily: galleryFont(look.verified_font) };
  const box: CSSProperties = s === "pill" ? { background: look.verified_bg, borderRadius: 999, padding: "2px 9px" } : s === "outline" ? { border: `1px solid ${look.verified_icon_color}`, borderRadius: 999, padding: "1px 8px" } : s === "filled" ? { background: look.verified_icon_color, color: "#ffffff", borderRadius: 6, padding: "2px 8px" } : {};
  return (
    <span data-verified-seal="" className="inline-flex max-w-full items-center gap-1 whitespace-nowrap font-medium" style={{ ...base, ...box }}>
      <BadgeCheck size={Math.round(look.verified_size * 1.3)} style={{ color: s === "filled" ? "#ffffff" : look.verified_icon_color }} strokeWidth={1.8} />
      <span className="truncate">{look.verified_text}</span>
    </span>
  );
}

function GalleryCard({ r, look, onOpen }: { r: Review; look: GalleryLook; onOpen: (items: MediaItem[], index: number) => void }) {
  const place = reviewLocation(r);
  const verified = look.verified_show && reviewConfirmed(r) ? <VerifiedSeal look={look} /> : null;
  const stars = look.stars_show && Number(r.rating) > 0 ? <Stars value={Number(r.rating)} size={look.star_size} color={look.star_color} gap={look.star_gap} /> : null;
  const paragraphs = (r.text ?? "").split(/\n+/).map((p) => p.trim()).filter(Boolean);
  const textStyle: CSSProperties = { fontFamily: galleryFont(look.text_font), fontSize: look.text_size, fontWeight: look.text_weight, color: look.text_color, lineHeight: look.text_line_height / 10, textAlign: look.text_align };
  const clamp: CSSProperties = look.text_lines > 0 ? { display: "-webkit-box", WebkitLineClamp: look.text_lines, WebkitBoxOrient: "vertical", overflow: "hidden" } : {};
  return (
    <article data-gallery-card="" className="min-w-0" style={{ background: look.card_bg, border: look.card_border_width ? `${look.card_border_width}px solid ${look.card_border_color}` : undefined, borderRadius: look.card_radius, boxShadow: cardShadow(look.card_shadow), padding: look.card_padding }}>
      <div className="flex items-start gap-3">
        {look.avatar_show && (r.avatar ? (
          <ReviewImage url={r.avatar} sizes={`${look.avatar_size}px`} alt="" width={look.avatar_size} height={look.avatar_size} className="shrink-0 rounded-full object-cover" style={{ width: look.avatar_size, height: look.avatar_size }} />
        ) : (
          <span aria-hidden className="grid shrink-0 place-items-center rounded-full font-bold" style={{ width: look.avatar_size, height: look.avatar_size, background: look.avatar_bg, color: look.avatar_color, fontSize: look.avatar_size * 0.38 }}>{initials(r.name)}</span>
        ))}
        <div className="flex min-w-0 flex-1 flex-col" style={{ gap: look.info_gap }}>
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            <span className="min-w-0 break-words" style={{ fontSize: look.name_size, fontWeight: look.name_weight, color: look.name_color }}>{r.name}</span>
            {look.verified_position === "beside_name" && verified}
          </div>
          {look.show_location && place && <span style={{ fontSize: look.location_size, color: look.location_color }}>{place}</span>}
          {look.show_date && r.date && <span style={{ fontSize: look.location_size, color: look.location_color }}>{r.date}</span>}
          {look.verified_position === "below_name" && verified}
          {look.star_align === "below_name" && stars}
        </div>
        {look.star_align === "right" && stars && <div className="shrink-0 pt-1">{stars}</div>}
      </div>
      {paragraphs.length > 0 && (
        <div className="mt-3 flex flex-col break-words" style={{ gap: look.paragraph_gap, ...clamp }}>
          {paragraphs.map((p, i) => <p key={i} style={textStyle}>{p}</p>)}
        </div>
      )}
      {look.show_variant && r.variant?.trim() && <p className="mt-2" style={{ fontSize: look.variant_size, color: look.variant_color, textAlign: look.text_align }}>{r.variant}</p>}
      {look.verified_position === "below_text" && verified && <div className="mt-2">{verified}</div>}
      {look.media_show && reviewMediaItems(r).length > 0 && <div className="mt-3"><ReviewGallery r={r} look={look} onOpen={onOpen} /></div>}
    </article>
  );
}

/** Visualizador ampliado com navegação entre as mídias da mesma avaliação (imagem inteira, sem corte). */
export function GalleryViewer({ items, start, look, onClose }: { items: MediaItem[]; start: number; look: GalleryLook; onClose: () => void }) {
  const [i, setI] = useState(start);
  const go = (d: number) => setI((n) => (n + d + items.length) % items.length);
  const touch = useRef<number | null>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); if (e.key === "ArrowRight") go(1); if (e.key === "ArrowLeft") go(-1); };
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", onKey); };
  }); // eslint-disable-line react-hooks/exhaustive-deps
  const item = items[i];
  if (!item) return null;
  const nav = "absolute top-1/2 z-10 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-background/90 text-foreground shadow";
  return (
    <div role="dialog" aria-modal="true" aria-label="Fotos da avaliação" data-gallery-viewer="" className="fixed inset-0 z-[200] flex items-center justify-center" style={{ background: `color-mix(in srgb, ${look.viewer_bg} ${look.viewer_opacity}%, transparent)` }} onClick={onClose}
      onTouchStart={(e) => { touch.current = e.touches[0]?.clientX ?? null; }}
      onTouchEnd={(e) => { const x = e.changedTouches[0]?.clientX; if (touch.current != null && x != null && Math.abs(x - touch.current) > 40) go(x < touch.current ? 1 : -1); touch.current = null; }}>
      <button type="button" aria-label="Fechar" onClick={onClose} className="absolute right-3 top-3 z-10 grid size-10 place-items-center rounded-full bg-background/90 text-foreground"><X size={20} /></button>
      <div className="flex max-h-[86vh] max-w-[94vw] items-center justify-center" onClick={(e) => e.stopPropagation()}>
        {item.type === "image" ? <img src={sizedImage(item.url, 1400)} alt={`Mídia ${i + 1} de ${items.length}`} className="max-h-[86vh] max-w-[94vw] object-contain" /> : <video key={item.url} src={item.url} controls autoPlay playsInline className="max-h-[86vh] max-w-[94vw]" />}
      </div>
      {items.length > 1 && <>
        <button type="button" aria-label="Anterior" onClick={(e) => { e.stopPropagation(); go(-1); }} className={`${nav} left-3`}><ChevronLeft size={22} /></button>
        <button type="button" aria-label="Próxima" onClick={(e) => { e.stopPropagation(); go(1); }} className={`${nav} right-3`}><ChevronRight size={22} /></button>
        <span className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-background/90 px-3 py-1 text-[13px] font-semibold text-foreground">{i + 1} / {items.length}</span>
      </>}
    </div>
  );
}

/** Galeria Premium: resumo compartilhado com o título; paginação sempre sobre os comentários reais. */
export function ProductReviewsGallery({ product, config, preview = false }: { product: Product; config: ProductReviewsConfig | undefined; preview?: boolean }) {
  const look = resolveGalleryLook(config?.gallery);
  const summary = shownReviewSummary(product);
  const total = realReviewSummary(product).count;
  const dist = ratingDistribution(product);
  const maxDist = Math.max(1, ...dist);
  const [loaded, setLoaded] = useState<Review[]>(() => sortReviews(visibleReviews(product), look.sort));
  const [sortedFor, setSortedFor] = useState<string>("default");
  const [shown, setShown] = useState(() => Math.min(total, look.initial));
  const [loading, setLoading] = useState(false);
  const [viewer, setViewer] = useState<{ items: MediaItem[]; index: number } | null>(null);
  const inflight = useRef(false);

  useEffect(() => { setLoaded(sortReviews(visibleReviews(product), look.sort)); setSortedFor(preview ? look.sort : "default"); }, [product, look.sort, preview]);
  useEffect(() => { setShown(Math.min(total, look.initial)); }, [look.initial, total]);

  // Loja publicada com ordenação diferente: a 1ª leva vem do servidor já ordenada sobre todas as avaliações.
  useEffect(() => {
    if (preview || look.sort === "default" || sortedFor === look.sort || total === 0) return;
    let live = true;
    getMoreReviews({ data: { slug: product.slug, offset: 0, limit: Math.min(20, Math.max(1, shown)), sort: look.sort } })
      .then((r) => { if (live) { setLoaded(r.reviews); setSortedFor(look.sort); } }).catch(() => undefined);
    return () => { live = false; };
  }, [preview, look.sort, sortedFor, product.slug, total]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (preview || inflight.current || shown <= loaded.length || loaded.length >= total) return;
    if (look.sort !== "default" && sortedFor !== look.sort) return;
    inflight.current = true;
    setLoading(true);
    const offset = loaded.length;
    getMoreReviews({ data: { slug: product.slug, offset, limit: Math.min(20, shown - offset), sort: look.sort } })
      .then((r) => { setLoaded((l) => (l.length === offset ? [...l, ...r.reviews] : l)); if (!r.reviews.length) setShown(offset); })
      .catch(() => setShown(offset))
      .finally(() => { inflight.current = false; setLoading(false); });
  }, [shown, loaded.length, total, product.slug, preview, look.sort, sortedFor]);

  const fontsHref = useMemo(() => typographyFontsHref(undefined, galleryFontIds(look)), [look.title_font, look.text_font, look.verified_font]); // eslint-disable-line react-hooks/exhaustive-deps
  const showHighlights = config?.show_highlights !== false && (product.creator_videos?.length ?? 0) > 0;
  if (total === 0 && summary.count === 0 && !showHighlights) {
    return preview ? <section id="sn-tabs" className="mx-auto mt-10 max-w-[760px] px-4"><p className="rounded-xl border border-dashed border-border p-4 text-center text-[13px] text-muted-foreground">Este produto ainda não tem avaliações cadastradas. A seção aparece na loja quando houver avaliações.</p></section> : null;
  }
  const items = loaded.slice(0, Math.min(shown, loaded.length));
  const open = (list: MediaItem[], index: number) => setViewer({ items: list, index });
  const block = (width: number, children: ReactNode, mb = 0) => <div className="flex w-full" style={{ justifyContent: justify(look.section_align), marginBottom: mb }}><div className="w-full min-w-0" style={{ maxWidth: `${width}%` }}>{children}</div></div>;

  return (
    <section id="sn-tabs" data-reviews-model="gallery" className="w-full" style={{ background: look.bg, marginTop: 32 }}>
      {fontsHref && <link rel="stylesheet" href={fontsHref} />}
      <div className="mx-auto w-full max-w-[880px]" style={{ paddingTop: look.padding_top, paddingBottom: look.padding_bottom, paddingLeft: look.padding_x, paddingRight: look.padding_x }}>
        {showHighlights && <div className="mb-6"><CreatorVideos videos={product.creator_videos} sections={product.sections ?? {}} /></div>}
        {look.title_show && look.title_text.trim() && <h2 data-gallery-title="" style={{ fontFamily: galleryFont(look.title_font, true), fontSize: look.title_size, fontWeight: look.title_weight, color: look.title_color, textAlign: look.title_align, marginBottom: look.title_margin_bottom, lineHeight: 1.2 }}>{look.title_text}</h2>}

        {look.sum_show && summary.count > 0 && block(look.sum_width, (
          <div data-gallery-summary="" style={{ background: look.sum_bg, border: look.sum_border_width ? `${look.sum_border_width}px solid ${look.sum_border_color}` : undefined, borderRadius: look.sum_radius, boxShadow: cardShadow(look.sum_shadow), padding: look.sum_padding }}>
            <div className="flex flex-col" style={{ alignItems: justify(look.sum_align), textAlign: look.sum_align }}>
              <span data-gallery-average="" className="font-extrabold leading-none tracking-[-0.02em]" style={{ fontSize: look.avg_size, color: look.avg_color }}>{formatRating(summary.rating, "dot")}</span>
              <span className="mt-2"><Stars value={summary.rating} size={look.sum_star_size} color={look.sum_star_color} gap={4} /></span>
              <span data-gallery-count="" className="mt-1.5" style={{ fontSize: look.count_size, color: look.count_color }}>{formatCount(summary.count)} {countLabel(summary.count)}</span>
            </div>
            {look.bars_show && !summary.manual && (
              <div className="mt-4 flex flex-col" style={{ gap: look.bar_gap }}>
                {[5, 4, 3, 2, 1].map((n) => {
                  const c = dist[n - 1] ?? 0;
                  return (
                    <div key={n} data-gallery-bar={n} className="grid items-center gap-2.5" style={{ gridTemplateColumns: `1.1em ${look.bar_star_size}px minmax(0,1fr) 2.6em`, fontSize: look.bar_num_size, color: look.bar_num_color }}>
                      <span className="text-center tabular-nums">{n}</span>
                      <Star size={look.bar_star_size} style={{ color: look.bar_star_color }} fill="currentColor" strokeWidth={0} />
                      <span className="block overflow-hidden" style={{ height: look.bar_height, borderRadius: look.bar_radius, background: look.bar_track }}>
                        <span className="block h-full" style={{ width: `${c ? Math.max(3, (c / maxDist) * 100) : 0}%`, borderRadius: look.bar_radius, background: look.bar_fill }} />
                      </span>
                      <span className="text-right tabular-nums">{formatCount(c)}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ), look.sum_margin_bottom)}

        {items.length > 0 && block(look.card_width, <div className="flex flex-col" style={{ gap: look.card_gap }}>{items.map((r, i) => <GalleryCard key={`${r.name}-${i}`} r={r} look={look} onOpen={open} />)}</div>)}

        {shown < total && (
          <div className="mt-5 flex" style={{ justifyContent: justify(look.section_align) }}>
            <button type="button" disabled={loading} onClick={() => setShown((n) => Math.min(total, n + look.step))} className="h-11 rounded-full border px-6 text-[14px] font-semibold disabled:opacity-60" style={{ borderColor: look.card_border_color, color: look.name_color, background: look.card_bg }}>
              {loading ? "Carregando…" : look.more_text}
            </button>
          </div>
        )}
      </div>
      {viewer && typeof document !== "undefined" && createPortal(<GalleryViewer items={viewer.items} start={viewer.index} look={look} onClose={() => setViewer(null)} />, document.body)}
    </section>
  );
}
