import { useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import { Trash2 } from 'lucide-react';

export function RichTextMediaHandles({ media, frame, layoutKey, onChange, onRemove }: { media: HTMLElement; frame: HTMLElement; layoutKey: string; onChange: () => void; onRemove: () => void }) {
  const [box, setBox] = useState({ left: 0, top: 0, width: 0, height: 0 });
  const drag = useRef<{ x: number; width: number; direction: number } | null>(null);
  function measure() {
    const rect = media.getBoundingClientRect(), parent = frame.getBoundingClientRect();
    setBox({ left: rect.left - parent.left, top: rect.top - parent.top, width: rect.width, height: rect.height });
  }
  useLayoutEffect(() => {
    measure();
    const observer = new ResizeObserver(measure); observer.observe(media); observer.observe(frame);
    return () => observer.disconnect();
  }, [media, frame, layoutKey]);
  function resize(width: number) {
    const editor = media.closest<HTMLElement>('[contenteditable="true"]');
    const limit = editor ? editor.clientWidth - 24 : frame.clientWidth;
    const next = Math.max(64, Math.min(limit, Math.round(width)));
    media.style.width = `${next}px`; media.style.maxWidth = '100%'; media.style.height = 'auto';
    media.setAttribute('width', String(next)); measure();
  }
  function finish() { if (drag.current) { drag.current = null; onChange(); } }
  function move(event: PointerEvent<HTMLButtonElement>) {
    if (!drag.current) return;
    event.preventDefault(); resize(drag.current.width + (event.clientX - drag.current.x) * drag.current.direction);
  }
  return <div aria-label="Tamanho da mídia selecionada" className="pointer-events-none absolute z-20 border border-primary" style={box}>
    <button type="button" aria-label={media.tagName === 'IMG' ? 'Excluir imagem' : 'Excluir vídeo'}
      className="pointer-events-auto absolute right-2 top-2 inline-flex h-8 items-center gap-1 rounded-md border border-border bg-white px-2 text-[12px] text-destructive shadow-sm"
      onPointerDown={event => event.preventDefault()} onClick={onRemove}><Trash2 size={14} />Excluir</button>
    {(['superior esquerdo', 'superior direito', 'inferior esquerdo', 'inferior direito'] as const).map((corner, index) => <button
      key={corner} type="button" aria-label={`Redimensionar pelo canto ${corner}`} title="Arraste para ajustar o tamanho"
      className="pointer-events-auto absolute size-3 rounded-sm border border-primary bg-white"
      style={{ left: index % 2 === 0 ? -6 : undefined, right: index % 2 ? -6 : undefined, top: index < 2 ? -6 : undefined, bottom: index >= 2 ? -6 : undefined, cursor: index === 0 || index === 3 ? 'nwse-resize' : 'nesw-resize', touchAction: 'none' }}
      onPointerDown={event => { event.preventDefault(); event.stopPropagation(); drag.current = { x: event.clientX, width: media.getBoundingClientRect().width, direction: index % 2 ? 1 : -1 }; event.currentTarget.setPointerCapture(event.pointerId); }}
      onPointerMove={move} onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish}
      onKeyDown={event => { if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { event.preventDefault(); resize(media.getBoundingClientRect().width + (event.key === 'ArrowRight' ? 10 : -10)); onChange(); } }}
    />)}
  </div>;
}
