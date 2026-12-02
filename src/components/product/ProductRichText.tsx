import { useEffect, useMemo, useRef, type HTMLAttributes } from 'react';
import { sanitizeHtml } from '@/lib/sanitize-html';

/** Shared product HTML: keeps native media and loads videos only as they become visible. */
export function ProductRichText({ html, ...props }: { html: string } & Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'dangerouslySetInnerHTML'>) {
  const root = useRef<HTMLDivElement>(null);
  // React 19 replaces innerHTML when this prop object changes, detaching observed players.
  const clean = useMemo(() => ({ __html: sanitizeHtml(html) }), [html]);
  useEffect(() => {
    const videos = [...(root.current?.querySelectorAll('video') ?? [])];
    if (!videos.length) return;
    const visible = new Set<HTMLVideoElement>();
    let disposed = false;
    const play = (video: HTMLVideoElement) => {
      if (disposed || document.hidden) return;
      video.muted = true; video.defaultMuted = true; video.playsInline = true;
      video.preload = 'metadata';
      void video.play().catch(() => { /* Native controls remain available if the browser blocks autoplay. */ });
    };
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const video = entry.target as HTMLVideoElement;
        if (entry.isIntersecting && entry.intersectionRatio >= .2) { visible.add(video); play(video); }
        else { visible.delete(video); video.pause(); }
      }
    }, { threshold: [0, .2] });
    for (const video of videos) {
      video.autoplay = false; video.preload = 'none'; video.muted = true; video.defaultMuted = true; video.playsInline = true;
      observer.observe(video);
    }
    const visibility = () => { for (const video of visible) { if (document.hidden) video.pause(); else play(video); } };
    document.addEventListener('visibilitychange', visibility);
    return () => { disposed = true; observer.disconnect(); document.removeEventListener('visibilitychange', visibility); for (const video of videos) video.pause(); };
  }, [clean]);
  return <div {...props} ref={root} data-rich-text-content="" dangerouslySetInnerHTML={clean} />;
}
