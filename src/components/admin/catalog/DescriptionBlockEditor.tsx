import type { DescriptionBlock } from "@/lib/product-types";
import { IMAGE_ACCEPT, VIDEO_ACCEPT } from "@/lib/media-upload";
import { DragHandle, Order, UploadBtn, inputCls } from "@/components/admin/product-form-shared";

const BLOCK_LABEL: Record<DescriptionBlock["type"], string> = { heading: "Título", subheading: "Subtítulo", paragraph: "Texto", list: "Lista", image: "Imagem", video: "Vídeo", spacer: "Espaçamento" };

export function DescriptionEditor({ block, onChange, onRemove, onUp, onDown, onUpload }: { block: DescriptionBlock; onChange: (block: DescriptionBlock) => void; onRemove: () => void; onUp: () => void; onDown: () => void; onUpload: (file: File, apply: (url: string) => void) => Promise<void> }) {
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
        <span className="flex items-center gap-1 text-[11px] font-bold uppercase text-muted-foreground"><DragHandle /> {BLOCK_LABEL[block.type]}</span>
        <Order onUp={onUp} onDown={onDown} onRemove={onRemove} />
      </div>
      {(block.type === "heading" || block.type === "subheading" || block.type === "paragraph") && <textarea value={block.text} rows={block.type === "paragraph" ? 4 : 2} onChange={(e) => onChange({ ...block, text: e.target.value })} className={inputCls} />}
      {block.type === "list" && <textarea value={block.items.join("\n")} rows={4} placeholder="Um item por linha" onChange={(e) => onChange({ type: "list", items: e.target.value.split(/\n/).map((x) => x.trim()).filter(Boolean) })} className={inputCls} />}
      {block.type === "spacer" && (
        <select value={block.size ?? "md"} onChange={(e) => onChange({ type: "spacer", size: e.target.value as "sm" | "md" | "lg" })} className={inputCls}>
          <option value="sm">Pequeno</option><option value="md">Médio</option><option value="lg">Grande</option>
        </select>
      )}
      {block.type === "image" && (
        <>
          {block.url && <img src={block.url} alt="" className="max-h-40 rounded-lg object-contain" />}
          <div className="flex gap-2">
            <UploadBtn label={block.url ? "Substituir imagem" : "Enviar imagem"} accept={IMAGE_ACCEPT} onFile={(f) => onUpload(f, (url) => onChange({ ...block, url }))} />
            {block.url && <button type="button" onClick={() => onChange({ ...block, url: "" })} className="text-[11px] font-semibold text-destructive">Remover</button>}
          </div>
          <input value={block.url} placeholder="ou link da imagem" onChange={(e) => onChange({ ...block, url: e.target.value })} className={inputCls} />
          <input value={block.alt ?? ""} placeholder="Texto alternativo" onChange={(e) => onChange({ ...block, alt: e.target.value })} className={inputCls} />
          <input value={block.caption ?? ""} placeholder="Legenda (opcional)" onChange={(e) => onChange({ ...block, caption: e.target.value })} className={inputCls} />
        </>
      )}
      {block.type === "video" && (
        <>
          {block.url && <video src={block.url} poster={block.poster} controls preload="metadata" playsInline className="max-h-48 rounded-lg" />}
          <div className="flex flex-wrap gap-2">
            <UploadBtn label={block.url ? "Substituir vídeo" : "Enviar vídeo"} accept={VIDEO_ACCEPT} onFile={(f) => onUpload(f, (url) => onChange({ ...block, url }))} />
            <UploadBtn label={block.poster ? "Substituir capa" : "Enviar capa"} accept={IMAGE_ACCEPT} onFile={(f) => onUpload(f, (poster) => onChange({ ...block, poster }))} />
          </div>
          <input value={block.url} placeholder="ou link do vídeo" onChange={(e) => onChange({ ...block, url: e.target.value })} className={inputCls} />
        </>
      )}
    </div>
  );
}
