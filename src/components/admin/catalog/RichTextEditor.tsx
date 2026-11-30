import { useEffect, useRef, useState, type ReactNode } from "react";
import { AlignCenter, AlignJustify, AlignLeft, AlignRight, Bold, Code, Image as ImageIcon, Italic, Link as LinkIcon, List, ListOrdered, Underline, Video } from "lucide-react";
import { toast } from "sonner";

const btn = "grid size-8 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-surface hover:text-foreground";

/**
 * Editor de texto rico da descrição do produto (negrito, itálico, títulos, listas, links, imagens, vídeos e HTML).
 * O valor é HTML; a gravação sanitiza no servidor e a página pública renderiza com segurança.
 */
export function RichTextEditor({
  value,
  onChange,
  onUploadImage,
  beforeContent,
  editorLabel = "Descrição do produto",
}: {
  beforeContent?: ReactNode;
  editorLabel?: string;
  value: string;
  onChange: (html: string) => void;
  onUploadImage?: (file: File, apply: (url: string) => void) => Promise<void>;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [htmlMode, setHtmlMode] = useState(false);
  const [htmlDraft, setHtmlDraft] = useState(value);
  const lastEmitted = useRef(value);

  // Só reescreve o conteúdo quando o valor veio de fora (troca de produto), nunca durante a digitação.
  useEffect(() => {
    if (value !== lastEmitted.current) {
      if (ref.current) ref.current.innerHTML = value;
      lastEmitted.current = value;
    }
    setHtmlDraft(value);
  }, [value]);

  function emit() {
    const html = ref.current?.innerHTML ?? "";
    if (html === lastEmitted.current) return;
    lastEmitted.current = html;
    onChange(html);
  }

  function exec(command: string, arg?: string) {
    ref.current?.focus();
    document.execCommand(command, false, arg);
    emit();
  }

  function addLink() {
    const url = window.prompt("Endereço do link (https://…)");
    if (!url) return;
    if (!/^https?:\/\//.test(url)) { toast.error("Use um link começando com https://"); return; }
    exec("createLink", url);
  }

  function addImage() {
    const url = window.prompt("Endereço da imagem (https://…)");
    if (!url) return;
    if (!/^https?:\/\//.test(url)) { toast.error("Use um link começando com https://"); return; }
    exec("insertImage", url);
  }

  function addVideo() {
    const url = window.prompt("Link de incorporação do vídeo (YouTube/Vimeo, formato embed)");
    if (!url) return;
    if (!/^https?:\/\/(www\.)?(youtube(-nocookie)?\.com|player\.vimeo\.com|vimeo\.com)\//.test(url)) {
      toast.error("Use um link de incorporação do YouTube ou Vimeo.");
      return;
    }
    exec("insertHTML", `<iframe src="${url}" width="560" height="315" allowfullscreen frameborder="0" title="Vídeo"></iframe><p><br></p>`);
  }

  return (
    <div data-rich-text-editor="" className="overflow-hidden rounded-lg border border-input bg-card">
      <div className="flex flex-wrap items-center gap-0.5 border-b border-border bg-surface/60 px-2 py-1.5">
        <select
          aria-label="Estilo do parágrafo"
          className="h-8 rounded-md border border-input bg-card px-2 text-[12px]"
          defaultValue="p"
          onChange={(e) => exec("formatBlock", e.target.value)}
        >
          <option value="p">Parágrafo</option>
          <option value="h2">Título</option>
          <option value="h3">Subtítulo</option>
          <option value="blockquote">Citação</option>
        </select>
        <span className="mx-1 h-5 w-px bg-border" />
        <button type="button" className={btn} title="Negrito" aria-label="Negrito" onClick={() => exec("bold")}><Bold size={15} /></button>
        <button type="button" className={btn} title="Itálico" aria-label="Itálico" onClick={() => exec("italic")}><Italic size={15} /></button>
        <button type="button" className={btn} title="Sublinhado" aria-label="Sublinhado" onClick={() => exec("underline")}><Underline size={15} /></button>
        <span className="mx-1 h-5 w-px bg-border" />
        <button type="button" className={btn} title="Alinhar à esquerda" aria-label="Alinhar à esquerda" onClick={() => exec("justifyLeft")}><AlignLeft size={15} /></button>
        <button type="button" className={btn} title="Centralizar" aria-label="Centralizar" onClick={() => exec("justifyCenter")}><AlignCenter size={15} /></button>
        <button type="button" className={btn} title="Alinhar à direita" aria-label="Alinhar à direita" onClick={() => exec("justifyRight")}><AlignRight size={15} /></button>
        <button type="button" className={btn} title="Justificar" aria-label="Justificar" onClick={() => exec("justifyFull")}><AlignJustify size={15} /></button>
        <span className="mx-1 h-5 w-px bg-border" />
        <button type="button" className={btn} title="Lista" aria-label="Lista com marcadores" onClick={() => exec("insertUnorderedList")}><List size={15} /></button>
        <button type="button" className={btn} title="Lista numerada" aria-label="Lista numerada" onClick={() => exec("insertOrderedList")}><ListOrdered size={15} /></button>
        <span className="mx-1 h-5 w-px bg-border" />
        <button type="button" className={btn} title="Inserir link" aria-label="Inserir link" onClick={addLink}><LinkIcon size={15} /></button>
        <button type="button" className={btn} title="Inserir imagem por link" aria-label="Inserir imagem" onClick={addImage}><ImageIcon size={15} /></button>
        {onUploadImage && (
          <label className={`${btn} cursor-pointer`} title="Enviar imagem" aria-label="Enviar imagem">
            <ImageIcon size={15} className="text-primary" />
            <input
              type="file"
              hidden
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) void onUploadImage(f, (url) => exec("insertImage", url));
              }}
            />
          </label>
        )}
        <button type="button" className={btn} title="Incorporar vídeo" aria-label="Incorporar vídeo" onClick={addVideo}><Video size={15} /></button>
        <span className="mx-1 h-5 w-px bg-border" />
        <button
          type="button"
          className={`${btn} ${htmlMode ? "bg-secondary text-foreground" : ""}`}
          title="Ver/editar HTML"
          aria-label="Ver ou editar HTML"
          onClick={() => {
            if (htmlMode) {
              lastEmitted.current = htmlDraft;
              onChange(htmlDraft);
              if (ref.current) ref.current.innerHTML = htmlDraft;
            } else {
              setHtmlDraft(ref.current?.innerHTML ?? value);
            }
            setHtmlMode(!htmlMode);
          }}
        >
          <Code size={15} />
        </button>
      </div>
      {beforeContent && <div data-rich-text-sections="">{beforeContent}</div>}
      {htmlMode ? (
        <textarea
          aria-label={beforeContent ? "HTML do texto existente de Detalhes do produto" : "HTML da descrição"}
          value={htmlDraft}
          onChange={(e) => setHtmlDraft(e.target.value)}
          rows={12}
          className="w-full resize-y bg-card p-3 font-mono text-[12px] outline-none"
        />
      ) : (
        <div
          ref={ref}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          aria-label={editorLabel}
          onInput={emit}
          onBlur={emit}
          className="prose-sm min-h-40 w-full bg-card p-3 text-[13px] leading-relaxed outline-none [&_h2]:mb-2 [&_h2]:text-[17px] [&_h2]:font-bold [&_h3]:mb-1.5 [&_h3]:text-[15px] [&_h3]:font-bold [&_img]:my-2 [&_img]:max-w-full [&_img]:rounded-lg [&_iframe]:my-2 [&_iframe]:w-full [&_iframe]:max-w-[560px] [&_iframe]:rounded-lg [&_li]:ml-5 [&_p]:mb-2 [&_ul]:list-disc [&_ol]:list-decimal [&_a]:text-primary [&_a]:underline"
          dangerouslySetInnerHTML={{ __html: value }}
        />
      )}
      <p className="border-t border-border bg-surface/60 px-3 py-1.5 text-[10.5px] text-muted-foreground">
        {beforeContent ? "O texto é verificado ao salvar. As seções acima são editadas pelos seus próprios controles." : "O texto é verificado por segurança ao salvar e aparece na página do produto."}
      </p>
    </div>
  );
}
