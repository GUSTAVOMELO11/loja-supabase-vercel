import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { VIDEO_ACCEPT } from '@/lib/media-upload';
import { richTextVideoHtml } from '@/lib/rich-text-video';

type Upload = (file: File, apply: (url: string) => void) => Promise<void>;

export function RichTextVideoDialog({ onClose, onClosed, onInsert, upload }: {
  onClose: () => void;
  onClosed: () => void;
  onInsert: (html: string) => void;
  upload?: Upload | undefined;
}) {
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  function insert(value: string) {
    const html = richTextVideoHtml(value);
    if (!html) { setError('Use um link HTTPS do YouTube, Vimeo ou de um arquivo MP4/WebM.'); return; }
    onInsert(html);
  }
  async function send(file: File | undefined) {
    if (!file || !upload || busy) return;
    setError(''); setBusy(true);
    try { await upload(file, insert); }
    catch (err) { setError(err instanceof Error ? err.message : 'Não foi possível enviar o vídeo.'); }
    finally { setBusy(false); }
  }
  return <Dialog open onOpenChange={open => { if (!open && !busy) onClose(); }}>
    <DialogContent className="max-w-lg" onCloseAutoFocus={event => { event.preventDefault(); onClosed(); }}>
      <DialogHeader>
        <DialogTitle>Inserir vídeo</DialogTitle>
        <DialogDescription>Cole o link ou envie um arquivo para colocar o vídeo no ponto escolhido do texto.</DialogDescription>
      </DialogHeader>
      <div className="space-y-3">
        <label className="block space-y-2 text-sm font-medium">
          <span>Link do vídeo</span>
          <Input type="url" value={url} disabled={busy} placeholder="https://…" onChange={event => { setUrl(event.target.value); setError(''); }} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); insert(url); } }} />
        </label>
        <p className="text-xs text-muted-foreground">YouTube, Vimeo ou arquivo MP4/WebM. Sem reprodução automática.</p>
        {upload && <label className="block space-y-2 text-sm font-medium">
          <span>{busy ? 'Enviando vídeo…' : 'Enviar vídeo do dispositivo'}</span>
          <input type="file" accept={VIDEO_ACCEPT} disabled={busy} className="block w-full text-sm" onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; void send(file); }} />
          <span className="block text-xs font-normal text-muted-foreground">Até 100 MB. Prefira MP4 (H.264) para compatibilidade.</span>
        </label>}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" disabled={busy} onClick={onClose}>Cancelar</Button>
        <Button type="button" disabled={busy || !url.trim()} onClick={() => insert(url)}>Inserir vídeo</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}
