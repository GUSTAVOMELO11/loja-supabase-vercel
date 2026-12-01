import { ChevronLeft, ChevronRight, Play } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";

import { GalleryVideo } from "@/components/product/GalleryVideo";
import { imageSrcSet, sizedImage } from "@/lib/media-url";
import type { Media } from "@/lib/product-types";
import type { GalleryBadge as Badge } from "@/lib/gallery-badge";
import { GalleryBadge } from "./GalleryBadge";

type Thumbs = { accent: string; border: string };

/**
 * Carrossel de fotos e vídeos com deslize. Modelo clássico: paginação em pílula.
 * Modelo com miniaturas (opcional): setas sobre a foto, contador e faixa horizontal de miniaturas.
 */
export function SnGallery({ media: sourceMedia, imageSelection, title, card = null, thumbs = null, badge = null }: { media: Media[]; imageSelection?: { url: string } | undefined; title: string; card?: CSSProperties | null; thumbs?: Thumbs | null; badge?: Badge | null }) {
  const activeImage = imageSelection?.url;
  const rail = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [failedImage, setFailedImage] = useState<string>();
  const media = useMemo(() => activeImage && activeImage !== failedImage && !sourceMedia.some(m => m.type === 'image' && m.url === activeImage) ? [...sourceMedia, { type: 'image' as const, url: activeImage }] : sourceMedia, [sourceMedia, activeImage, failedImage]);
  useEffect(() => {
    if (!activeImage || activeImage === failedImage) return;
    const next = media.findIndex(m => m.type === 'image' && m.url === activeImage);
    const el = rail.current;
    if (next < 0 || !el) return;
    el.scrollTo({ left: next * el.clientWidth, behavior: 'instant' });
    setIndex(next);
  }, [activeImage, imageSelection, media, failedImage]);
  useEffect(() => {
    if (activeImage !== failedImage) return;
    rail.current?.scrollTo({ left: 0, behavior: 'instant' });
    setIndex(0);
  }, [activeImage, failedImage]);

  useEffect(() => {
    const el = rail.current;
    if (!el) return;
    const onScroll = () => setIndex(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  // Mantém a miniatura ativa visível, rolando só a faixa (nunca a página).
  useEffect(() => {
    const box = strip.current;
    const item = box?.children[index] as HTMLElement | undefined;
    if (!box || !item) return;
    box.scrollTo({ left: item.offsetLeft - (box.clientWidth - item.clientWidth) / 2, behavior: "smooth" });
  }, [index]);

  const goTo = (i: number) => {
    const el = rail.current;
    if (!el) return;
    const next = Math.min(media.length - 1, Math.max(0, i));
    el.scrollTo({ left: next * el.clientWidth, behavior: "smooth" });
  };

  if (!media.length) return <div className="aspect-square w-full bg-sn-panel" />;

  const many = media.length > 1;

  // Card opcional (Editor Visual): só envolve as fotos; navegação e vídeos seguem iguais.
  const railEl = (
      <div ref={rail} className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain">
        {media.map((m, i) => (
          <div key={`${m.url}-${i}`} className="w-full shrink-0 snap-center">
            {m.type === "video" ? (
              <GalleryVideo media={m} active={i === index} />
            ) : (
              <img
                src={sizedImage(m.url, 720)}
                srcSet={imageSrcSet(m.url)}
                sizes="(min-width: 1024px) 600px, 100vw"
                alt={m.alt ?? `${title} — imagem ${i + 1}`}
                loading={i === 0 ? "eager" : "lazy"}
                onError={() => { if (m.url === activeImage) setFailedImage(m.url); }}
                className="aspect-square w-full object-contain"
              />
            )}
          </div>
        ))}
      </div>
  );

  const badgeEl = badge ? <GalleryBadge badge={badge} /> : null;

  if (thumbs) {
    const arrow = "absolute top-1/2 z-10 grid size-10 -translate-y-1/2 place-items-center rounded-full border border-sn-line bg-card text-sn-ink shadow-md transition-opacity hover:opacity-90 disabled:opacity-35 lg:size-11";
    return (
      <div data-gallery-model="thumbs">
        <div data-gallery-card="" className="relative overflow-hidden p-1 lg:p-2" style={card ?? undefined}>
          {railEl}
          {badgeEl}
          {many && (
            <>
              <span data-gallery-counter className="absolute right-3 top-3 z-10 rounded-full bg-sn-ink/55 px-2.5 py-1 text-[12px] font-semibold leading-none text-card lg:right-4 lg:top-4" aria-live="polite">
                {index + 1}/{media.length}
              </span>
              <button type="button" aria-label="Imagem anterior" onClick={() => goTo(index - 1)} disabled={index === 0} className={`${arrow} left-2.5 lg:left-4`}>
                <ChevronLeft size={22} />
              </button>
              <button type="button" aria-label="Próxima imagem" onClick={() => goTo(index + 1)} disabled={index === media.length - 1} className={`${arrow} right-2.5 lg:right-4`}>
                <ChevronRight size={22} />
              </button>
            </>
          )}
        </div>
        {many && (
          <div ref={strip} data-gallery-thumbs className="no-scrollbar mt-3 flex gap-2 overflow-x-auto overscroll-x-contain scroll-smooth pb-0.5 lg:gap-2.5">
            {media.map((m, i) => {
              const active = i === index;
              const thumb = m.type === "video" ? m.poster : m.url;
              return (
                <button
                  key={`${m.url}-${i}`}
                  type="button"
                  aria-label={`Ver ${m.type === "video" ? "vídeo" : "imagem"} ${i + 1}`}
                  aria-current={active}
                  onClick={() => goTo(i)}
                  className="relative aspect-square w-[66px] shrink-0 overflow-hidden rounded-lg bg-card transition-[border-color] sm:w-[76px] lg:w-[84px]"
                  style={{ border: `${active ? 2 : 1}px solid ${active ? thumbs.accent : thumbs.border}` }}
                >
                  {thumb ? (
                    <img src={sizedImage(thumb, 160)} alt="" loading="lazy" className="size-full object-contain p-1" />
                  ) : (
                    <span className="block size-full bg-sn-panel" />
                  )}
                  {m.type === "video" && (
                    <span className="absolute inset-0 grid place-items-center">
                      <span className="grid size-7 place-items-center rounded-full bg-sn-ink/60 text-card"><Play size={14} fill="currentColor" /></span>
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return (
    <div>
      {card ? <div data-gallery-card="" className="relative overflow-hidden p-1 lg:p-2" style={card}>{railEl}{badgeEl}</div> : badgeEl ? <div className="relative">{railEl}{badgeEl}</div> : railEl}
      {many && (
        <div className="mt-3 flex justify-center">
          <div className="flex items-center gap-4 rounded-full border border-sn-line px-4 py-1.5">
            <button type="button" aria-label="Anterior" onClick={() => goTo(index - 1)} className="text-sn-ink disabled:opacity-30" disabled={index === 0}>
              <ChevronLeft size={20} />
            </button>
            <div className="flex items-center gap-1.5">
              {media.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  aria-label={`Ir para ${i + 1}`}
                  onClick={() => goTo(i)}
                  className={`rounded-full bg-sn-ink transition-all ${i === index ? "size-3" : "size-1 opacity-50"}`}
                />
              ))}
            </div>
            <button type="button" aria-label="Próximo" onClick={() => goTo(index + 1)} className="text-sn-ink disabled:opacity-30" disabled={index === media.length - 1}>
              <ChevronRight size={20} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
