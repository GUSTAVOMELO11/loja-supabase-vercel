import { useEffect, useRef, useState } from 'react';
import { Play } from 'lucide-react';
import { ProductDemoVideo } from './ProductDemoVideo';
import { isHlsUrl, pandaThumb } from './StreamVideo';
import { stableMediaUrl } from '@/lib/media-url';
import type { CustomItem } from '@/lib/product-custom-page';

type Props = { item: CustomItem; radius: number; accent: string; loop: boolean; autoplay: boolean; controls: boolean; border?: string | undefined; aspectRatio?: string | undefined };

/** Video links pasted into the optional image field must never become broken <img>s. */
export function videoPoster(thumb: string | undefined, url: string) {
  const candidate = stableMediaUrl(thumb);
  return (candidate && !/\.(mp4|webm|mov|m4v|m3u8)([?#]|$)/i.test(candidate) ? candidate : pandaThumb(url)) || undefined;
}

/** Prime nearby demonstrations; play only the cards the customer can see. */
export function ProductInlineVideo({ item, radius, accent, loop, autoplay, controls, border, aspectRatio }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const visibleRef = useRef(false);
  const autoPausing = useRef(false);
  const [near, setNear] = useState(false);
  const [visible, setVisible] = useState(false);
  const [started, setStarted] = useState(false);
  const [paused, setPaused] = useState(true);
  const [manualPaused, setManualPaused] = useState(false);
  const [failedPoster, setFailedPoster] = useState<string>();
  useEffect(() => {
    const el = ref.current;
    if (!el || near) return;
    if (typeof IntersectionObserver === 'undefined') { setNear(true); return; }
    const io = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) { setNear(true); io.disconnect(); }
    }, { rootMargin: autoplay ? '800px' : '200px' });
    // Warm every carousel card, including those initially clipped horizontally.
    io.observe(autoplay ? el.closest('[data-custom-section]') ?? el : el);
    return () => io.disconnect();
  }, [near, autoplay]);
  useEffect(() => {
    const el = ref.current;
    if (!el || !autoplay) return;
    const update = (shown: boolean) => {
      visibleRef.current = shown;
      if (!shown && video.current && !video.current.paused) {
        autoPausing.current = true;
        video.current.pause();
      }
      setVisible(shown);
    };
    if (typeof IntersectionObserver === 'undefined') { update(true); return; }
    const io = new IntersectionObserver(([entry]) => update(!!entry?.isIntersecting && entry.intersectionRatio >= 0.15), { threshold: [0, 0.15] });
    io.observe(el);
    return () => io.disconnect();
  }, [autoplay]);
  const url = stableMediaUrl(item.url);
  const candidate = videoPoster(item.thumb, url);
  const poster = candidate !== failedPoster ? candidate : undefined;
  const aspect = aspectRatio ?? (item.orientation === 'horizontal' ? '16 / 9' : '9 / 16');
  const playIcon = <span className="relative grid size-16 place-items-center rounded-full text-background shadow-lg ring-4 ring-background/70 transition-transform group-hover:scale-105" style={{ background: accent }}><Play size={24} fill="currentColor" className="ml-0.5" /></span>;
  const toggle = () => {
    const v = video.current;
    if (!v) return;
    if (v.paused) { setManualPaused(false); void v.play().catch(() => undefined); }
    else if (v.muted && item.video_playback?.muted !== true) v.muted = false;
    else { setManualPaused(true); v.pause(); }
  };
  return (
    <div ref={ref} data-inline-video="" className="relative w-full overflow-hidden bg-foreground/5" style={{ aspectRatio: aspect, borderRadius: radius, border }}>
      {near && (autoplay || started) ? (
        <>
          <ProductDemoVideo ref={video} src={url} playback={item.video_playback} poster={poster} className="absolute inset-0 h-full w-full object-cover" playsInline muted={autoplay} autoPlay loop={loop} controls={controls}
            active={autoplay ? visible && !manualPaused : undefined} preload={autoplay && visible ? 'auto' : 'metadata'}
            onPlay={() => { autoPausing.current = false; setPaused(false); setManualPaused(false); }}
            onPause={() => {
              setPaused(true);
              if (autoplay && visibleRef.current && !autoPausing.current && !video.current?.ended) setManualPaused(true);
              autoPausing.current = false;
            }} />
          {!controls && <button type="button" aria-label={paused ? 'Reproduzir vídeo' : 'Pausar vídeo'} onClick={toggle} className="group absolute inset-0 grid place-items-center">{paused && playIcon}</button>}
        </>
      ) : (
        <button type="button" aria-label="Reproduzir vídeo" onClick={() => setStarted(true)} className="group absolute inset-0 grid place-items-center">
          {poster ? <img src={poster} alt="" loading="lazy" decoding="async" onError={() => setFailedPoster(poster)} className="absolute inset-0 h-full w-full object-cover" /> : near && !isHlsUrl(url) ? <video src={`${url.split('#')[0]}#t=${item.video_playback?.start ?? 0.1}`} preload="metadata" muted playsInline className="absolute inset-0 h-full w-full object-cover" /> : null}
          {playIcon}
        </button>
      )}
    </div>
  );
}
