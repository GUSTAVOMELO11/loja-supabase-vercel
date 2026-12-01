import { useEffect, useRef, useState } from "react";
import { Play, Volume2, VolumeX } from "lucide-react";
import type { Media } from "@/lib/product-types";

export function GalleryVideo({ media, active }: { media: Media; active: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(true);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!active) {
      el.pause();
      setPlaying(false);
    }
  }, [active]);

  const toggle = () => {
    const el = ref.current;
    if (!el) return;
    if (el.paused) {
      void el.play();
      setPlaying(true);
    } else {
      el.pause();
      setPlaying(false);
    }
  };

  return (
    <div className="relative aspect-square w-full bg-foreground/90">
      <video
        ref={ref}
        src={media.url}
        poster={media.poster ?? undefined}
        muted={muted}
        playsInline
        loop
        preload="none"
        onClick={toggle}
        className="size-full object-cover"
      />
      <span className="absolute left-2.5 top-2.5 rounded-full bg-foreground/60 px-2 py-0.5 text-[10px] font-bold tracking-wide text-background">
        VÍDEO
      </span>
      <button
        type="button"
        onClick={() => setMuted((m) => !m)}
        className="absolute right-2.5 top-2.5 inline-flex items-center gap-1.5 rounded-full bg-foreground/60 px-2.5 py-1 text-[11px] font-semibold text-background"
      >
        {muted ? <VolumeX size={13} /> : <Volume2 size={13} />}
        {muted ? "Toque para ouvir" : "Som ligado"}
      </button>
      {!playing && (
        <button
          type="button"
          onClick={toggle}
          aria-label="Reproduzir vídeo"
          className="absolute inset-0 grid place-items-center"
        >
          <span className="grid size-14 place-items-center rounded-full bg-card/90 text-foreground shadow-card-soft">
            <Play size={22} className="translate-x-[1px] fill-current" />
          </span>
        </button>
      )}
    </div>
  );
}
