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
    const manuallyPaused = new Set<HTMLVideoElement>();
    const releaseControls: Array<() => void> = [];
    let disposed = false;
    const play = (video: HTMLVideoElement) => {
      if (disposed || document.hidden || manuallyPaused.has(video)) return;
      video.muted = true; video.defaultMuted = true; video.playsInline = true;
      video.preload = 'metadata';
      void video.play().catch(error => {
        if (disposed || (error instanceof DOMException && error.name === 'AbortError')) return;
        video.controls = true; video.removeAttribute('role'); video.setAttribute('aria-label', 'Vídeo do produto');
      });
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
      video.controls = false; video.loop = true; video.tabIndex = 0; video.setAttribute('role', 'button');
      const label = () => video.setAttribute('aria-label', video.paused ? 'Reproduzir vídeo' : 'Pausar vídeo');
      const toggle = (event: Event) => {
        if (video.controls) return;
        if (event instanceof KeyboardEvent && !['Enter', ' '].includes(event.key)) return;
        event.preventDefault();
        if (video.paused) { manuallyPaused.delete(video); play(video); }
        else { manuallyPaused.add(video); video.pause(); }
      };
      video.addEventListener('click', toggle); video.addEventListener('keydown', toggle);
      video.addEventListener('play', label); video.addEventListener('pause', label); label();
      releaseControls.push(() => {
        video.removeEventListener('click', toggle); video.removeEventListener('keydown', toggle);
        video.removeEventListener('play', label); video.removeEventListener('pause', label);
      });
      observer.observe(video);
    }
    const visibility = () => { for (const video of visible) { if (document.hidden) video.pause(); else play(video); } };
    document.addEventListener('visibilitychange', visibility);
    return () => { disposed = true; observer.disconnect(); document.removeEventListener('visibilitychange', visibility); for (const release of releaseControls) release(); for (const video of videos) video.pause(); };
  }, [clean]);
  return <div {...props} ref={root} data-rich-text-content="" dangerouslySetInnerHTML={clean} />;
}
