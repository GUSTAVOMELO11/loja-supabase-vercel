import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ImagePlus, Loader2, Upload, X } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { IMAGE_ACCEPT } from "@/lib/media-upload";
import type { Media } from "@/lib/product-types";

/** Uses only the current product's draft media. Choosing a photo reuses its URL;
 * uploading stays on the existing product upload flow. Neither action saves the product. */
export function VariantImagePicker({
  media,
  image,
  label,
  onChange,
  uploadOne,
  uploading,
}: {
  media: Media[];
  image?: string | null;
  label: string;
  onChange: (url: string | null) => void;
  uploadOne: (file: File, apply: (url: string) => void) => Promise<void>;
  uploading: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const alive = useRef(false);
  const latestChange = useRef(onChange);
  latestChange.current = onChange;
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const busy = uploading || sending;
  const photos = useMemo(() => {
    const seen = new Set<string>();
    return media.filter((item) => {
      if (item.type !== "image" || !item.url.trim() || seen.has(item.url)) return false;
      seen.add(item.url);
      return true;
    });
  }, [media]);

  function select(url: string) {
    latestChange.current(url);
    setOpen(false);
  }
  async function send(file: File) {
    setSending(true);
    setError("");
    try {
      await uploadOne(file, (url) => {
        if (alive.current) select(url);
      });
    } catch {
      if (alive.current) setError("Não foi possível enviar a imagem. Tente novamente.");
    } finally {
      if (alive.current) setSending(false);
    }
  }

  return (
    <div className="relative size-11 shrink-0">
      <Dialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (next) setError("");
        }}
      >
        <DialogTrigger asChild>
          <button
            type="button"
            aria-label={`Escolher imagem: ${label}`}
            title="Escolher imagem da variante"
            disabled={busy}
            className={`grid size-11 place-items-center overflow-hidden rounded-lg border border-input text-muted-foreground transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50 ${image ? "" : "border-dashed"}`}
          >
            {image ? (
              <img
                src={image}
                alt={`Imagem da variante ${label}`}
                className="size-full object-cover"
              />
            ) : (
              <ImagePlus size={16} aria-hidden="true" />
            )}
          </button>
        </DialogTrigger>
        <DialogContent className="max-h-[calc(100dvh-32px)] w-[calc(100%-32px)] max-w-xl gap-0 overflow-y-auto rounded-xl p-0">
          <DialogHeader className="px-5 pt-5 pr-12 text-left">
            <DialogTitle className="text-base leading-snug">Imagem da variante</DialogTitle>
            <p className="text-sm font-medium">{label}</p>
            <DialogDescription className="text-xs leading-relaxed">
              Escolha uma foto já adicionada em Mídia deste produto ou envie uma nova imagem.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 p-5">
            <div>
              <h3 className="mb-3 text-xs font-semibold">Mídias do produto ({photos.length})</h3>
              {photos.length ? (
                <div className="grid grid-cols-2 gap-3 min-[380px]:grid-cols-3 sm:grid-cols-4">
                  {photos.map((photo, i) => (
                    <button
                      type="button"
                      key={photo.url}
                      aria-label={`Usar imagem ${i + 1}`}
                      aria-pressed={image === photo.url}
                      disabled={busy}
                      onClick={() => select(photo.url)}
                      className={`relative aspect-square min-w-0 overflow-hidden rounded-lg border-2 bg-surface transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50 ${image === photo.url ? "border-primary" : "border-border hover:border-primary"}`}
                    >
                      <img
                        src={photo.url}
                        alt={photo.alt || `Foto ${i + 1} do produto`}
                        loading="lazy"
                        className="size-full object-contain"
                      />
                      <span className="absolute bottom-1 left-1 rounded bg-foreground/75 px-1.5 py-0.5 text-[10px] font-medium text-background">
                        Foto {i + 1}
                      </span>
                      {image === photo.url && (
                        <span className="absolute top-1 right-1 grid size-5 place-items-center rounded-full bg-primary text-primary-foreground">
                          <Check size={13} aria-hidden="true" />
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              ) : (
                <p className="rounded-lg border border-dashed border-border px-4 py-7 text-center text-xs leading-relaxed text-muted-foreground">
                  Este produto ainda não tem fotos em Mídia. Você pode enviar uma imagem abaixo.
                </p>
              )}
            </div>
            <div className="border-t border-border pt-4">
              <label
                className={`flex min-h-10 items-center justify-center gap-2 rounded-lg border border-input px-3 py-2.5 text-xs font-semibold focus-within:outline-2 focus-within:outline-primary ${busy ? "cursor-wait opacity-60" : "cursor-pointer hover:bg-surface"}`}
              >
                {busy ? (
                  <Loader2 size={15} className="animate-spin" aria-hidden="true" />
                ) : (
                  <Upload size={15} aria-hidden="true" />
                )}
                {busy ? "Enviando imagem…" : "Enviar nova imagem"}
                <input
                  type="file"
                  accept={IMAGE_ACCEPT}
                  aria-label={`Enviar nova imagem: ${label}`}
                  className="sr-only"
                  disabled={busy}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (file) void send(file);
                  }}
                />
              </label>
              {error && (
                <p role="alert" className="mt-2 text-xs text-destructive">
                  {error}
                </p>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
      {image && (
        <button
          type="button"
          aria-label={`Remover imagem: ${label}`}
          title="Remover imagem desta variante"
          disabled={busy}
          onClick={() => onChange(null)}
          className="absolute top-0 right-0 grid size-4 place-items-center rounded-tr-lg rounded-bl bg-foreground/80 text-background disabled:opacity-50"
        >
          <X size={10} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
