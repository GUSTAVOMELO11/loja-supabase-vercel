import { useRef, useState } from 'react';
import { Globe, ImagePlus, Loader2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DEFAULT_FAVICON } from '@/lib/store-favicon';

const TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/x-icon', 'image/vnd.microsoft.icon'];
export const FAVICON_ACCEPT = TYPES.join(',') + ',.ico';

/** Edits only the store draft; this preview never modifies the editor document's favicon. */
export function FaviconField({ url, storeName, onUpload, onRemove }: { url: string | null | undefined; storeName: string; onUpload: (file: File) => Promise<void>; onRemove: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function pick(original?: File) {
    if (!original || busy) return;
    const file = /\.ico$/i.test(original.name) && (!original.type || original.type === 'application/octet-stream') ? new File([original], original.name, { type: 'image/x-icon' }) : original;
    if (!TYPES.includes(file.type)) { setError('Use PNG, JPG, WEBP ou ICO.'); return; }
    if (file.size > 2 * 1024 * 1024) { setError('O favicon deve ter no máximo 2 MB.'); return; }
    setError(''); setBusy(true);
    try { await onUpload(file); } catch { setError('Não foi possível enviar o favicon. Tente novamente.'); } finally { setBusy(false); }
  }
  return <section aria-label="Favicon da loja" className="min-w-0 space-y-3 rounded-lg border border-border p-3">
    <div><h3 className="text-xs font-semibold">Favicon da loja</h3><p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">É o ícone que aparece na aba do navegador. Prefira uma imagem quadrada de 64 × 64 ou 128 × 128 px.</p></div>
    <div className="overflow-hidden rounded-lg border border-border bg-surface p-2" aria-label="Prévia da aba do navegador">
      <div className="flex min-w-0 items-center gap-2 rounded-md border border-border bg-card px-3 py-2">
        <img src={url || DEFAULT_FAVICON} alt={url ? 'Favicon escolhido' : 'Favicon padrão'} width={20} height={20} className="size-5 shrink-0 object-contain" />
        <span className="min-w-0 flex-1 truncate text-[11px] font-medium">{storeName || 'Sua loja'}</span><X size={12} aria-hidden="true" className="shrink-0 text-muted-foreground" />
      </div>
      <div className="mt-2 flex items-center gap-1.5 px-1 text-[10px] text-muted-foreground"><Globe size={11} aria-hidden="true" /><span>{url ? 'Ícone próprio da loja' : 'Usando o ícone padrão'}</span></div>
    </div>
    <div className="flex flex-wrap gap-2">
      <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => input.current?.click()}>{busy ? <Loader2 size={14} className="animate-spin" /> : <ImagePlus size={14} />}{busy ? 'Enviando…' : url ? 'Substituir favicon' : 'Enviar favicon'}</Button>
      {url && <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => { setError(''); onRemove(); }}>Remover favicon</Button>}
      <input ref={input} type="file" aria-label="Arquivo do favicon" accept={FAVICON_ACCEPT} hidden disabled={busy} onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; void pick(file); }} />
    </div>
    <p className="text-[10px] leading-relaxed text-muted-foreground">PNG, JPG, WEBP ou ICO · até 2 MB. O novo ícone vale para a loja após publicar o tema.</p>
    {error && <p role="alert" className="text-[11px] text-destructive">{error}</p>}
  </section>;
}
