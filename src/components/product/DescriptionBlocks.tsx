import { imageSrcSet, sizedImage } from "@/lib/media-url";
import type { DescriptionBlock } from "@/lib/product-types";

export function Block({ block }: { block: DescriptionBlock }) {
  switch (block.type) {
    case "heading":
      return <h3 className="pt-1 text-[14px] font-extrabold">{block.text}</h3>;
    case "subheading":
      return <h4 className="text-[13px] font-bold">{block.text}</h4>;
    case "paragraph":
      return <p className="whitespace-pre-line text-[13px] leading-relaxed text-foreground/90"><RichText text={block.text} /></p>;
    case "spacer":
      return <div aria-hidden className={block.size === "lg" ? "h-8" : block.size === "sm" ? "h-1" : "h-4"} />;
    case "list":
      return (
        <ul className="space-y-1.5">
          {block.items.map((item) => (
            <li key={item} className="flex gap-2 text-[13px] leading-relaxed text-foreground/90">
              <span className="mt-[2px] font-bold text-primary">•</span>
              <span><RichText text={item} /></span>
            </li>
          ))}
        </ul>
      );
    case "image":
      return (
        <figure>
          <img src={sizedImage(block.url, 720)} srcSet={imageSrcSet(block.url)} sizes="(min-width: 520px) 520px, 100vw" alt={block.alt ?? ""} loading="lazy" decoding="async" className="h-auto w-full rounded-xl object-contain" />
          {block.caption && <figcaption className="mt-1 text-center text-[11.5px] text-muted-foreground">{block.caption}</figcaption>}
        </figure>
      );
    case "video":
      return (
        <video
          src={block.url}
          poster={block.poster}
          controls
          playsInline
          preload="none"
          className="w-full rounded-xl border border-border"
        />
      );
    default:
      return null;
  }
}

/** Negrito com **texto**. */
function RichText({ text }: { text: string }) {
  return <>{text.split(/(\*\*[^*]+\*\*)/g).map((part, i) => (part.startsWith("**") && part.endsWith("**") && part.length > 4 ? <strong key={i}>{part.slice(2, -2)}</strong> : part))}</>;
}
