import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import useEmblaCarousel from "embla-carousel-react";
import { Award, BadgeCheck, ChevronLeft, ChevronRight, MapPin, Play, Quote, Star, User } from "lucide-react";

import { MediaViewer, type ViewerItem } from "@/components/product/ReviewMediaViewer";
import { CreatorVideos } from "@/components/product/CreatorVideos";
import { ReviewImage } from '@/components/product/ReviewImage';
import type { Product, Review } from "@/lib/product-types";
import { getMoreReviews } from "@/lib/store.functions";
import { ProductReviewsGallery } from "./ProductReviewsGallery";
import {
  cardShadow, countLabel, externalRatingFor, formatCount, formatRating, initialShown, nextShown, realReviewSummary, shownReviewSummary,
  resolveReviewsLook, reviewConfirmed, reviewLocation, showMoreButton, visibleReviews, type ProductReviewsConfig, type ReviewsLook,
} from "@/lib/product-reviews";

/** Estrelas com cor e tamanho configuráveis (preenchimento parcial para notas como 4,6). */
export function ColorStars({ value, size, color, track = "#e4dbe9" }: { value: number; size: number; color: string; track?: string }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-[2px]" aria-label={`Nota ${formatRating(value)} de 5`} role="img">
      {[0, 1, 2, 3, 4].map((i) => {
        const fill = Math.max(0, Math.min(1, value - i));
        return (
          <span key={i} className="relative inline-block" style={{ width: size, height: size }}>
            <Star size={size} className="absolute inset-0" style={{ color: track }} fill="currentColor" strokeWidth={0} />
            <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
              <Star size={size} style={{ color }} fill="currentColor" strokeWidth={0} />
            </span>
          </span>
        );
      })}
    </span>
  );
}

/** Resumo junto ao nome do produto: ★★★★★ 4,8 (128 avaliações). Leva até a seção Avaliações. */
export function NearTitleRating({ product, config, onOpen }: { product: Product; config: ProductReviewsConfig | undefined; onOpen: () => void }) {
  const look = resolveReviewsLook(config).near_title;
  const decimal = resolveReviewsLook(config).summary.decimal;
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

function ClampText({ text, lines, style, linkColor }: { text: string; lines: number; style: CSSProperties; linkColor: string }) {
  const ref = useRef<HTMLParagraphElement | null>(null);
  const [open, setOpen] = useState(false);
  const [overflow, setOverflow] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || lines === 0 || open) return;
    const check = () => setOverflow(el.scrollHeight > el.clientHeight + 1);
    check();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(check) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, [text, lines, open]);
  const clamp: CSSProperties = lines > 0 && !open ? { display: "-webkit-box", WebkitLineClamp: lines, WebkitBoxOrient: "vertical", overflow: "hidden" } : {};
  return (
    <div className="min-w-0">
      <p ref={ref} className="whitespace-pre-line break-words leading-[1.5]" style={{ ...style, ...clamp }}>{text}</p>
      {lines > 0 && (overflow || open) && (
        <button type="button" onClick={() => setOpen((o) => !o)} className="mt-1 text-[13px] font-semibold underline underline-offset-2" style={{ color: linkColor }}>
          {open ? "Ler menos" : "Ler mais"}
        </button>
      )}
    </div>
  );
}

function ReviewMedia({ r, look, onOpen }: { r: Review; look: ReviewsLook; onOpen: (items: ViewerItem[], index: number) => void }) {
  const items: ViewerItem[] = [...(r.photos ?? []).map((url) => ({ type: "image" as const, url })), ...(r.videos ?? []).map((url) => ({ type: "video" as const, url }))];
  const first = items[0];
  if (!first) return null;
  const left = look.media.position === "left";
  const box: CSSProperties = { borderRadius: look.media.radius, aspectRatio: left ? "4 / 5" : "4 / 3", maxHeight: left ? undefined : 320 };
  return (
    <button type="button" onClick={() => onOpen(items, 0)} aria-label={first.type === "image" ? `Ampliar foto de ${r.name}` : `Assistir vídeo de ${r.name}`} className="relative block w-full overflow-hidden bg-muted" style={box}>
      {first.type === "image" ? (
        <ReviewImage url={first.url} widthHint={480} sizes={left ? '(min-width: 768px) 210px, 38vw' : '(min-width: 768px) 620px, 90vw'} alt={`Foto enviada por ${r.name}`} className="pointer-events-none size-full object-cover" />
      ) : (
        <>
          <video src={`${first.url}#t=0.1`} preload="none" muted playsInline className="pointer-events-none size-full object-cover" />
          <span className="absolute inset-0 grid place-items-center"><span className="grid size-10 place-items-center rounded-full bg-foreground/55 text-background"><Play size={18} fill="currentColor" /></span></span>
        </>
      )}
      {items.length > 1 && <span className="absolute bottom-1.5 right-1.5 rounded-full bg-foreground/60 px-2 py-0.5 text-[11px] font-semibold text-background">+{items.length - 1}</span>}
    </button>
  );
}

function VerifiedBadge({ look }: { look: ReviewsLook }) {
  const v = look.verified;
  return (
    <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap font-semibold" style={{ background: v.bg, color: v.text_color, fontSize: v.text_size, borderRadius: v.radius, padding: `${v.padding_y}px ${v.padding_x}px`, border: v.border_width ? `${v.border_width}px solid ${v.border_color}` : undefined }}>
      <BadgeCheck size={v.icon_size} style={{ color: v.icon_color }} /> Compra confirmada
    </span>
  );
}

function ReviewCard({ r, look, onOpen }: { r: Review; look: ReviewsLook; onOpen: (items: ViewerItem[], index: number) => void }) {
  const c = look.cards;
  const hasMedia = look.media.show && ((r.photos?.length ?? 0) > 0 || (r.videos?.length ?? 0) > 0);
  const pos = look.media.position;
  const place = reviewLocation(r);
  const media = hasMedia ? <ReviewMedia r={r} look={look} onOpen={onOpen} /> : null;
  const text = (
    <div className="min-w-0">
      {c.show_stars && Number(r.rating) > 0 && <ColorStars value={Number(r.rating)} size={c.star_size} color={c.star_color} />}
      {r.text?.trim() && (
        <div className={`flex gap-2 ${c.show_stars ? "mt-2" : ""}`}>
          {c.show_quote && <Quote size={18} className="mt-0.5 shrink-0 -scale-x-100" style={{ color: c.icon_color }} fill="currentColor" strokeWidth={0} />}
          <ClampText text={r.text} lines={c.lines} linkColor={c.name_color} style={{ color: c.text_color, fontSize: c.text_size, fontWeight: c.text_weight }} />
        </div>
      )}
    </div>
  );
  return (
    <article className="h-full min-w-0" style={{ background: c.bg, border: c.border_width ? `${c.border_width}px solid ${c.border_color}` : undefined, borderRadius: c.radius, boxShadow: cardShadow(c.shadow), padding: c.padding }}>
      {media && pos === "left" ? (
        <div className="grid items-start gap-3" style={{ gridTemplateColumns: `minmax(88px, min(${look.media.width}%, 210px)) minmax(0, 1fr)` }}>{media}{text}</div>
      ) : (
        <div className="space-y-3">{pos === "top" && media}{text}{pos === "bottom" && media}</div>
      )}
      {c.show_divider && <div className="mt-3 h-px" style={{ background: c.divider_color }} />}
      <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-2">
        <div className="flex min-w-0 items-center gap-2">
          {c.show_avatar && (r.avatar ? (
            <ReviewImage url={r.avatar} sizes="32px" alt="" width={32} height={32} className="size-8 shrink-0 rounded-full object-cover" />
          ) : (
            <span className="grid size-8 shrink-0 place-items-center rounded-full" style={{ background: `color-mix(in oklab, ${c.icon_color} 22%, transparent)`, color: c.name_color }}><User size={16} /></span>
          ))}
          <span className="truncate font-bold" style={{ color: c.name_color, fontSize: c.name_size }}>{r.name}</span>
        </div>
        {c.show_location && place && <span className="inline-flex min-w-0 items-center gap-1 text-[13px]" style={{ color: c.location_color }}><span className="h-4 w-px" style={{ background: c.divider_color }} /><MapPin size={14} style={{ color: c.icon_color }} /><span className="truncate">{place}</span></span>}
        {c.show_date && r.date && <span className="text-[12px]" style={{ color: c.date_color }}>{r.date}</span>}
        {look.verified.show && reviewConfirmed(r) && <span className="ml-auto"><VerifiedBadge look={look} /></span>}
      </div>
    </article>
  );
}

function Carousel({ items, look, render }: { items: Review[]; look: ReviewsLook; render: (r: Review) => React.ReactNode }) {
  const [ref, api] = useEmblaCarousel({ align: "start", containScroll: "trimSnaps" });
  const [sel, setSel] = useState(0);
  const [snaps, setSnaps] = useState<number[]>([]);
  useEffect(() => {
    if (!api) return;
    const upd = () => { setSel(api.selectedScrollSnap()); setSnaps(api.scrollSnapList()); };
    upd(); api.on("select", upd); api.on("reInit", upd);
    return () => { api.off("select", upd); api.off("reInit", upd); };
  }, [api]);
  const gap = look.cards.gap;
  const basis = `min(${Math.min(look.cards.width, 88)}%, 380px)`;
  const arrow = "absolute top-[40%] z-10 hidden size-10 -translate-y-1/2 place-items-center rounded-full bg-background shadow-md sm:grid disabled:opacity-0";
  return (
    <div className="relative">
      <div ref={ref} className="overflow-hidden" style={{ touchAction: "pan-y pinch-zoom" }}>
        <div className="flex items-stretch" style={{ marginLeft: -gap }}>
          {items.map((r, i) => <div key={`${r.name}-${i}`} className="min-w-0 shrink-0 grow-0" style={{ flexBasis: basis, paddingLeft: gap }}>{render(r)}</div>)}
        </div>
      </div>
      {snaps.length > 1 && <>
        {look.display.arrows && <>
          <button type="button" aria-label="Avaliação anterior" disabled={!api?.canScrollPrev()} onClick={() => api?.scrollPrev()} className={`${arrow} -left-2`} style={{ color: look.cards.name_color }}><ChevronLeft size={22} /></button>
          <button type="button" aria-label="Próxima avaliação" disabled={!api?.canScrollNext()} onClick={() => api?.scrollNext()} className={`${arrow} -right-2`} style={{ color: look.cards.name_color }}><ChevronRight size={22} /></button>
        </>}
        {look.display.dots && <div className="mt-4 flex justify-center gap-2">{snaps.map((_, i) => <button key={i} type="button" aria-label={`Ir para avaliação ${i + 1}`} onClick={() => api?.scrollTo(i)} className="size-2.5 rounded-full" style={{ background: look.cards.name_color, opacity: i === sel ? 1 : 0.25 }} />)}</div>}
      </>}
    </div>
  );
}

/**
 * Seção "Avaliações" (modelo global): mesma aparência em todos os produtos da loja, mas cada produto
 * mostra só as próprias avaliações cadastradas. Carrega mais avaliações sob demanda, sem recarregar a página.
 */
export function ProductReviewsShowcase(props: { product: Product; config: ProductReviewsConfig | undefined; preview?: boolean }) {
  return props.config?.model === "gallery" ? <ProductReviewsGallery {...props} /> : <ClassicReviewsShowcase {...props} />;
}

function ClassicReviewsShowcase({ product, config, preview = false }: { product: Product; config: ProductReviewsConfig | undefined; preview?: boolean }) {
  const look = resolveReviewsLook(config);
  const summary = shownReviewSummary(product);
  const total = realReviewSummary(product).count;
  const external = externalRatingFor(config, product.id);
  const [loaded, setLoaded] = useState<Review[]>(() => visibleReviews(product));
  const [shown, setShown] = useState(() => initialShown(look, total));
  const [loading, setLoading] = useState(false);
  const [viewer, setViewer] = useState<{ items: ViewerItem[]; index: number } | null>(null);

  // Produto trocado (prévia do editor) ou configuração alterada: recomeça do início.
  useEffect(() => { setLoaded(visibleReviews(product)); }, [product]);
  useEffect(() => { setShown(initialShown(look, total)); }, [look.display.initial, total]); // eslint-disable-line react-hooks/exhaustive-deps

  // Garante que as avaliações a exibir estejam carregadas (levas de até 20, só deste produto, sem recarregar a página).
  const inflight = useRef(false);
  useEffect(() => {
    if (preview || inflight.current || shown <= loaded.length || loaded.length >= total) return;
    inflight.current = true;
    setLoading(true);
    const offset = loaded.length;
    getMoreReviews({ data: { slug: product.slug, offset, limit: Math.min(20, shown - offset) } })
      .then((r) => { setLoaded((l) => (l.length === offset ? [...l, ...r.reviews] : l)); if (!r.reviews.length) setShown(offset); })
      .catch(() => setShown(offset))
      .finally(() => { inflight.current = false; setLoading(false); });
  }, [shown, loaded.length, total, product.slug, preview]);

  const showHighlights = config?.show_highlights !== false && (product.creator_videos?.length ?? 0) > 0;
  if (total === 0 && summary.count === 0 && !external && !showHighlights) {
    return preview ? <section id="sn-tabs" className="mx-auto mt-10 max-w-[760px] px-4"><p className="rounded-xl border border-dashed border-border p-4 text-center text-[13px] text-muted-foreground">Este produto ainda não tem avaliações cadastradas. A seção aparece na loja quando houver avaliações.</p></section> : null;
  }

  const items = loaded.slice(0, Math.min(shown, loaded.length));
  const s = look.summary, sec = look.section, more = look.more, fmt = look.display.format;
  const open = (list: ViewerItem[], index: number) => setViewer({ items: list, index });
  const card = (r: Review) => <ReviewCard r={r} look={look} onOpen={open} />;
  const wide = fmt !== "list";
  const inner: CSSProperties = sec.full_bleed ? {} : { background: sec.bg, borderRadius: 24 };
  const align = more.align === "full" ? "stretch" : more.align === "left" ? "flex-start" : more.align === "right" ? "flex-end" : "center";

  return (
    <section id="sn-tabs" data-reviews-model="" className="w-full" style={{ marginTop: sec.margin_top, background: sec.full_bleed ? sec.bg : undefined }}>
      <div className={`mx-auto ${wide ? "max-w-[1200px]" : "max-w-[760px]"} ${sec.full_bleed ? "" : "mx-4 sm:mx-auto"}`} style={{ ...inner, paddingTop: sec.padding_top, paddingBottom: sec.padding_bottom, paddingLeft: sec.padding_x, paddingRight: sec.padding_x }}>
        {showHighlights && <div className="mb-6"><CreatorVideos videos={product.creator_videos} sections={product.sections ?? {}} /></div>}

        {s.show && (summary.count > 0 || external) && (
          <div className="relative flex items-center gap-4 overflow-hidden" style={{ background: s.bg, border: s.border_width ? `${s.border_width}px solid ${s.border_color}` : undefined, borderRadius: s.radius, padding: s.padding }}>
            {summary.count > 0 && s.show_rating && <>
              <span className="shrink-0 font-sn-display font-extrabold leading-none tracking-[-0.02em]" style={{ color: s.rating_color, fontSize: s.rating_size }}>{formatRating(summary.rating, s.decimal)}</span>
              <span aria-hidden className="w-px self-stretch" style={{ background: s.border_color }} />
            </>}
            <div className="min-w-0 flex-1">
              {summary.count > 0 && s.show_stars && <ColorStars value={summary.rating} size={s.star_size} color={s.star_color} />}
              <h2 className="mt-1 font-sn-display font-bold leading-tight" style={{ color: s.title_color, fontSize: s.title_size }}>{s.title}</h2>
              {summary.count > 0 && s.show_count && <p className="mt-0.5" style={{ color: s.subtitle_color, fontSize: s.count_size }}>{s.count_prefix} <span className="font-semibold" style={{ color: s.count_color }}>{formatCount(summary.count)}</span> {countLabel(summary.count)}</p>}
              {external && (
                <p className="mt-1.5 text-[12px] leading-snug" style={{ color: s.subtitle_color }}>
                  <span className="font-semibold">Avaliações no {external.source}:</span> {formatRating(external.rating, s.decimal)} de 5{external.count ? ` (${formatCount(external.count)} ${countLabel(external.count)})` : ""}
                </p>
              )}
            </div>
            {s.show_icon && <Award size={34} strokeWidth={1.5} className="pointer-events-none absolute right-3 top-3 shrink-0 opacity-90 sm:static sm:opacity-100" style={{ color: s.icon_color }} aria-hidden />}
          </div>
        )}

        {items.length > 0 && (
          <div style={{ marginTop: s.show ? look.cards.gap + 6 : 0 }}>
            {fmt === "carousel" ? <Carousel items={items} look={look} render={card} /> : fmt === "grid" ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:[grid-template-columns:repeat(var(--rv-cols),minmax(0,1fr))]" style={{ gap: look.cards.gap, ["--rv-cols" as string]: look.cards.grid_columns }}>
                {items.map((r, i) => <div key={`${r.name}-${i}`} className="min-w-0">{card(r)}</div>)}
              </div>
            ) : (
              <div className="mx-auto flex flex-col" style={{ gap: look.cards.gap, maxWidth: `${look.cards.width}%` }}>
                {items.map((r, i) => <div key={`${r.name}-${i}`} className="min-w-0">{card(r)}</div>)}
              </div>
            )}
          </div>
        )}

        {showMoreButton(look, shown, total) && (
          <div className="flex" style={{ justifyContent: align, marginTop: more.spacing_top, marginBottom: more.spacing_bottom }}>
            <button
              type="button"
              disabled={loading}
              onClick={() => setShown((n) => nextShown(n, look, total))}
              className="h-11 px-6 font-semibold transition-opacity hover:opacity-85 disabled:opacity-60"
              style={{ background: more.bg, color: more.text_color, border: more.border_width ? `${more.border_width}px solid ${more.border_color}` : "none", borderRadius: more.radius, fontSize: more.size, width: more.align === "full" ? "100%" : undefined }}
            >
              {loading ? "Carregando…" : more.text}
            </button>
          </div>
        )}
      </div>
      {viewer && typeof document !== "undefined" && createPortal(<MediaViewer items={viewer.items} start={viewer.index} onClose={() => setViewer(null)} />, document.body)}
    </section>
  );
}
