import { sizedImage } from "@/lib/media-url";
import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";

export type ViewerItem = { type: "image" | "video"; url: string };

/** Visualizador em tela cheia (portal no body: fica acima de tudo, sem ser cortado pela página). */
export function MediaViewer({ items, start, onClose }: { items: ViewerItem[]; start: number; onClose: () => void }) {
  const [i, setI] = useState(start);
  const item = items[i];
  const go = (d: number) => setI((n) => (n + d + items.length) % items.length);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (!item) return null;
  return (
    <div role="dialog" aria-modal="true" onClick={onClose} className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-foreground/90 p-3">
      <div onClick={(e) => e.stopPropagation()} className="flex w-full max-w-[520px] items-center justify-center">
        {item.type === "image" ? (
          <img key={item.url} src={sizedImage(item.url, 1080)} alt={`Mídia ${i + 1} de ${items.length}`} className="block max-h-[80vh] max-w-full rounded-2xl object-contain" />
        ) : (
          <video key={item.url} src={item.url} controls autoPlay playsInline preload="auto" className="block h-auto max-h-[80vh] w-full rounded-2xl bg-foreground object-contain" />
        )}
      </div>
      {items.length > 1 && (
        <div onClick={(e) => e.stopPropagation()} className="mt-3 flex items-center gap-4 text-background">
          <button type="button" onClick={() => go(-1)} aria-label="Anterior" className="grid size-10 place-items-center rounded-full bg-background/15"><ChevronLeft size={22} /></button>
          <span className="text-[13px] font-semibold tabular-nums">{i + 1} de {items.length}</span>
          <button type="button" onClick={() => go(1)} aria-label="Próxima" className="grid size-10 place-items-center rounded-full bg-background/15"><ChevronRight size={22} /></button>
        </div>
      )}
      <button type="button" onClick={onClose} aria-label="Fechar" className="absolute right-4 top-4 grid size-10 place-items-center rounded-full bg-background/15 text-background">
        <X size={22} />
      </button>
    </div>
  );
}
