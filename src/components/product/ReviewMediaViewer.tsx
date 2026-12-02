import { sizedImage } from '@/lib/media-url';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import './review-media-viewer.css';

export type ViewerItem = { type: 'image' | 'video'; url: string };

/** Full-screen review media; only the selected original is requested after opening. */
export function MediaViewer({ items, start, onClose, background = '#000000' }: { items: ViewerItem[]; start: number; onClose: () => void; background?: string }) {
  const [index, setIndex] = useState(Math.max(0, Math.min(items.length - 1, start)));
  const root = useRef<HTMLDivElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const touch = useRef<number | null>(null);
  const item = items[index];
  const go = (direction: number) => setIndex(n => (n + direction + items.length) % items.length);
  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    close.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); onClose(); }
      if (event.key === 'ArrowRight') { event.preventDefault(); setIndex(n => (n + 1) % items.length); }
      if (event.key === 'ArrowLeft') { event.preventDefault(); setIndex(n => (n - 1 + items.length) % items.length); }
      if (event.key === 'Tab') {
        const buttons = Array.from(root.current?.querySelectorAll<HTMLElement>('button, video[controls]') ?? []);
        const first = buttons[0], last = buttons.at(-1);
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => { document.body.style.overflow = overflow; window.removeEventListener('keydown', onKey, true); if (previousFocus?.isConnected) previousFocus.focus(); };
  }, [items.length, onClose]);
  if (!item) return null;
  return <div ref={root} role="dialog" aria-modal="true" aria-label="Fotos e vídeos da avaliação" className="review-media-viewer" style={{ '--review-viewer-bg': background } as CSSProperties} onClick={onClose}
    onTouchStart={event => { if (item.type === 'image') touch.current = event.touches[0]?.clientX ?? null; }}
    onTouchEnd={event => { const x = event.changedTouches[0]?.clientX; if (touch.current !== null && x !== undefined && Math.abs(x - touch.current) > 40) go(x < touch.current ? 1 : -1); touch.current = null; }}>
    <div className="review-media-viewer-content" onClick={event => event.stopPropagation()}>
      {item.type === 'image' ? <img key={item.url} src={sizedImage(item.url, 1400)} alt={`Mídia ${index + 1} de ${items.length}`} /> : <video key={item.url} src={item.url} controls autoPlay playsInline preload="none" />}
    </div>
    <button ref={close} type="button" onClick={onClose} aria-label="Fechar" className="review-media-viewer-close"><X size={36} strokeWidth={2.5} /></button>
    {items.length > 1 && <>
      <button type="button" onClick={event => { event.stopPropagation(); go(-1); }} aria-label="Anterior" className="review-media-viewer-nav" data-direction="previous"><ChevronLeft size={24} /></button>
      <button type="button" onClick={event => { event.stopPropagation(); go(1); }} aria-label="Próxima" className="review-media-viewer-nav" data-direction="next"><ChevronRight size={24} /></button>
      <span className="review-media-viewer-count" aria-live="polite">{index + 1}/{items.length}</span>
    </>}
  </div>;
}
