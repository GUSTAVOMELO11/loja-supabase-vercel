import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { AlignCenter, AlignJustify, AlignLeft, AlignRight, Bold, Code, Image as ImageIcon, Italic, Link as LinkIcon, List, ListOrdered, Underline, Video } from "lucide-react";
import { toast } from "sonner";
import { RichTextVideoDialog } from './RichTextVideoDialog';
import { RichTextMediaHandles } from './RichTextMediaHandles';

const btn = "grid size-8 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-surface hover:text-foreground";

/**
 * Editor de texto rico da descrição do produto (negrito, itálico, títulos, listas, links, imagens, vídeos e HTML).
 * O valor é HTML; a gravação sanitiza no servidor e a página pública renderiza com segurança.
 */
export function RichTextEditor({
  value,
  onChange,
  onUploadImage,
  onUploadVideo,
  beforeContent,
  editorLabel = "Descrição do produto",
}: {
  beforeContent?: ReactNode;
  editorLabel?: string;
  value: string;
  onChange: (html: string) => void;
  onUploadImage?: (file: File, apply: (url: string) => void) => Promise<void>;
  onUploadVideo?: (file: File, apply: (url: string) => void) => Promise<void>;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const [selectedMedia, setSelectedMedia] = useState<HTMLElement | null>(null);
  const [htmlMode, setHtmlMode] = useState(false);
  const [htmlDraft, setHtmlDraft] = useState(value);
  const lastEmitted = useRef(value);
  const initialized = useRef<HTMLDivElement | null>(null);
  const savedSelection = useRef<Range | null>(null);
  const pendingVideo = useRef<string | null>(null);
  const [videoOpen, setVideoOpen] = useState(false);
  const [paragraphStyle, setParagraphStyle] = useState('p');

  // Só reescreve o conteúdo quando o valor veio de fora (troca de produto), nunca durante a digitação.
  useLayoutEffect(() => {
    const editor = ref.current;
    if (editor && (editor !== initialized.current || value !== lastEmitted.current)) {
      editor.innerHTML = value;
      initialized.current = editor;
      savedSelection.current = null;
      setSelectedMedia(null);
      setParagraphStyle('p');
    }
    lastEmitted.current = value;
  }, [value, htmlMode]);
  useEffect(() => {
    setHtmlDraft(value);
  }, [value]);
  useEffect(() => {
    const focusFrame = () => queueMicrotask(() => {
      const element = document.activeElement;
      if (element instanceof HTMLIFrameElement && ref.current?.contains(element)) {
        const range = document.createRange(); range.selectNode(element);
        savedSelection.current = range; setSelectedMedia(element);
      }
    });
    window.addEventListener('blur', focusFrame);
    return () => window.removeEventListener('blur', focusFrame);
  }, []);

  function rememberSelection() {
    const selection = window.getSelection();
    const editor = ref.current;
    if (selection?.rangeCount && editor?.contains(selection.anchorNode) && editor.contains(selection.focusNode)) {
      savedSelection.current = selection.getRangeAt(0).cloneRange();
      if (selection.toString() && document.activeElement === editor) setSelectedMedia(null);
      const node = selection.anchorNode;
      const element = node instanceof Element ? node : node?.parentElement;
      const block = element?.closest('h1,h2,h3,blockquote');
      let style = 'p';
      if (block && editor.contains(block)) {
        style = block.tagName === 'BLOCKQUOTE' || block.getAttribute('data-rich-heading') === 'true' ? block.tagName.toLowerCase() : '';
      }
      setParagraphStyle(style);
    }
  }

  function restoreSelection() {
    const editor = ref.current;
    if (!editor) return;
    editor.focus({ preventScroll: true });
    const selection = window.getSelection();
    if (!selection) return;
    let range = savedSelection.current;
    if (!range || !editor.contains(range.startContainer) || !editor.contains(range.endContainer)) {
      range = document.createRange();
      range.selectNodeContents(editor);
      range.collapse(false);
    }
    selection.removeAllRanges();
    selection.addRange(range);
  }

  function emit() {
    rememberSelection();
    const html = ref.current?.innerHTML ?? "";
    if (html === lastEmitted.current) return;
    lastEmitted.current = html;
    onChange(html);
  }

  function exec(command: string, arg?: string) {
    if (!ref.current) return;
    const alignment = ({ justifyLeft: 'left', justifyCenter: 'center', justifyRight: 'right', justifyFull: 'justify' } as Record<string, string>)[command];
    if (alignment && selectedMedia && ref.current.contains(selectedMedia)) {
      selectedMedia.setAttribute('data-rich-align', alignment === 'justify' ? 'left' : alignment);
      emit(); return;
    }
    restoreSelection();
    document.execCommand(command, false, arg);
    if (alignment) {
      for (const node of ref.current.querySelectorAll<HTMLElement>('p,div,h1,h2,h3,h4,h5,h6,blockquote')) {
        if (['left', 'center', 'right', 'justify'].includes(node.style.textAlign)) {
          node.setAttribute('align', node.style.textAlign); node.style.removeProperty('text-align');
          if (!node.getAttribute('style')) node.removeAttribute('style');
        }
      }
    }
    if (command === 'formatBlock') {
      const selection = window.getSelection();
      const range = selection?.rangeCount ? selection.getRangeAt(0) : null;
      for (const node of ref.current.querySelectorAll('h1,h2,h3,[data-rich-heading]')) {
        if (!/^H[123]$/.test(node.tagName)) node.removeAttribute('data-rich-heading');
        else if (node.tagName.toLowerCase() === arg && range?.intersectsNode(node)) node.setAttribute('data-rich-heading', 'true');
      }
    }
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

  function finishVideoDialog() {
    const html = pendingVideo.current;
    pendingVideo.current = null;
    if (html) exec('insertHTML', html);
    else restoreSelection();
  }

  function removeSelectedMedia() {
    if (!selectedMedia || !ref.current?.contains(selectedMedia)) return;
    const range = document.createRange(); range.selectNode(selectedMedia);
    savedSelection.current = range;
    restoreSelection();
    document.execCommand('delete', false);
    setSelectedMedia(null);
    emit();
  }

  return (
    <div ref={frame} data-rich-text-editor="" className="relative overflow-hidden rounded-lg border border-input bg-card">
      <div className="flex flex-wrap items-center gap-0.5 border-b border-border bg-surface/60 px-2 py-1.5" onPointerDownCapture={rememberSelection}>
        <select
          aria-label="Estilo do parágrafo"
          className="h-8 rounded-md border border-input bg-card px-2 text-[12px]"
          value={paragraphStyle}
          disabled={htmlMode}
          onChange={(e) => exec("formatBlock", e.target.value)}
        >
          <option value="" disabled>Formato</option>
          <option value="p">Parágrafo</option>
          <option value="h1">Título 1</option>
          <option value="h2">Título 2</option>
          <option value="h3">Título 3</option>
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
        <button type="button" className={btn} title="Inserir vídeo" aria-label="Inserir vídeo" disabled={htmlMode} onClick={() => { rememberSelection(); setVideoOpen(true); }}><Video size={15} /></button>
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
          onSelect={rememberSelection}
          onKeyUp={rememberSelection}
          onPointerUp={rememberSelection}
          onPointerDown={event => {
            const target = event.target instanceof Element ? event.target.closest<HTMLElement>('img,video,iframe') : null;
            setSelectedMedia(target && ref.current?.contains(target) ? target : null);
            if (target && ref.current?.contains(target)) {
              const range = document.createRange(); range.selectNode(target);
              const selection = window.getSelection(); selection?.removeAllRanges(); selection?.addRange(range);
              savedSelection.current = range.cloneRange();
            }
          }}
          className="prose-sm min-h-40 w-full bg-card p-3 text-[13px] leading-relaxed outline-none [&_h2]:mb-2 [&_h2]:text-[17px] [&_h2]:font-bold [&_h3]:mb-1.5 [&_h3]:text-[15px] [&_h3]:font-bold [&_img]:my-2 [&_img]:max-w-full [&_img]:rounded-lg [&_iframe]:my-2 [&_iframe]:w-full [&_iframe]:max-w-[560px] [&_iframe]:aspect-video [&_iframe]:h-auto [&_iframe]:rounded-lg [&_video]:my-2 [&_video]:w-full [&_video]:max-w-[560px] [&_video]:rounded-lg [&_li]:ml-5 [&_p]:mb-2 [&_ul]:list-disc [&_ol]:list-decimal [&_a]:text-primary [&_a]:underline"
        />
      )}
      <p className="border-t border-border bg-surface/60 px-3 py-1.5 text-[10.5px] text-muted-foreground">
        {beforeContent ? "O texto é verificado ao salvar. As seções acima são editadas pelos seus próprios controles." : "O texto é verificado por segurança ao salvar e aparece na página do produto."}
      </p>
      {!htmlMode && selectedMedia && frame.current && ref.current?.contains(selectedMedia) && <RichTextMediaHandles media={selectedMedia} frame={frame.current} layoutKey={value} onChange={emit} onRemove={removeSelectedMedia} />}
      {videoOpen && <RichTextVideoDialog upload={onUploadVideo} onClose={() => setVideoOpen(false)} onClosed={finishVideoDialog} onInsert={html => { pendingVideo.current = html; setVideoOpen(false); }} />}
    </div>
  );
}
