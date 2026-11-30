import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, BadgeCheck, ChevronDown, ChevronLeft, ChevronRight, Download, EyeOff, ImagePlus, Images, Loader2, Pin, PinOff, Plus, Search, Star, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { ReviewsCsvImport } from '../ReviewsCsvImport';
import { ReviewImage } from '@/components/product/ReviewImage';
import { IMAGE_ACCEPT, VIDEO_ACCEPT } from '@/lib/media-upload';
import { optimizeReviewImage } from '@/lib/review-image-upload';
import { CSV_MAX_ROWS, downloadText, reviewsCsv } from '@/lib/reviews-csv';
import type { Review } from '@/lib/product-types';
import './product-reviews-editor.css';

type Props = { reviews: Review[]; displayedCount?: number; productName: string; onChange: (update: (reviews: Review[]) => Review[]) => void; upload: (file: File) => Promise<string>; disabled?: boolean; onBusyChange?: (busy: boolean) => void };
const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Local catalog draft only. Stable in-memory keys prevent selection/uploads drifting after reordering. */
export function ProductReviewsEditor({ reviews, displayedCount, productName, onChange, upload, disabled = false, onBusyChange }: Props) {
  const keys = useRef(new WeakMap<Review, string>());
  const sequence = useRef(0);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const keyOf = (review: Review) => { let key = keys.current.get(review); if (!key) { key = `review-${++sequence.current}`; keys.current.set(review, key); } return key; };
  const [selected, setSelected] = useState<string[]>([]);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [optimize, setOptimize] = useState(true);
  const [busy, setBusy] = useState('');
  const [importBusy, setImportBusy] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const entries = reviews.map((review, index) => ({ review, index, key: keyOf(review) }));
  const chosen = entries.filter(entry => selected.includes(entry.key));
  const blocked = disabled || !!busy || importBusy;
  const confirmed = reviews.filter(review => review.confirmed).length;
  const photos = reviews.reduce((count, review) => count + (review.photos?.length ?? 0), 0);
  const filtered = entries.filter(({ review }) => normalize([review.name, review.text, review.variant, review.city, review.state].filter(Boolean).join(' ')).includes(normalize(query.trim())) && (filter === 'all' || filter === 'photos' && !!review.photos?.length || filter === 'unconfirmed' && !review.confirmed || filter === 'pinned' && review.pinned || filter === 'hidden' && review.hidden));
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, pages - 1);
  const visible = filtered.slice(currentPage * pageSize, (currentPage + 1) * pageSize);
  const patchKeys = (ids: string[], patch: Partial<Review>) => onChange(current => current.map(review => { const key = keyOf(review); if (!ids.includes(key)) return review; const next = { ...review, ...patch }; keys.current.set(next, key); return next; }));
  const patch = (key: string, value: Partial<Review>) => patchKeys([key], value);
  function remove(ids: string[]) {
    if (!window.confirm(`Excluir ${ids.length} avaliação(ões) deste produto? Salve o produto para gravar a exclusão.`)) return;
    onChange(current => current.filter(review => !ids.includes(keyOf(review))));
    setSelected(current => current.filter(key => !ids.includes(key)));
    if (expanded && ids.includes(expanded)) setExpanded(null);
  }
  function move(key: string, direction: number) {
    onChange(current => { const index = current.findIndex(review => keyOf(review) === key), next = index + direction; if (index < 0 || next < 0 || next >= current.length) return current; const list = [...current]; [list[index], list[next]] = [list[next]!, list[index]!]; return list; });
  }
  function exportCsv(list: Review[]) {
    for (let i = 0; i < list.length; i += CSV_MAX_ROWS) downloadText(`avaliacoes-${productName.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 50)}${list.length > CSV_MAX_ROWS ? `-parte-${Math.floor(i / CSV_MAX_ROWS) + 1}` : ''}.csv`, reviewsCsv(list.slice(i, i + CSV_MAX_ROWS), window.location.origin, i));
  }
  async function addMedia(key: string, files: File[], field: 'photos' | 'videos' | 'avatar') {
    if (blocked || !files.length) return;
    const existing = reviews.find(review => keyOf(review) === key);
    if (!existing) return;
    const cap = field === 'photos' ? 20 : field === 'videos' ? 10 : 1;
    const room = field === 'avatar' ? 1 : cap - (existing[field]?.length ?? 0);
    if (files.length > room) { toast.error(`Você pode adicionar até ${Math.max(0, room)} arquivo(s) nesta avaliação.`); return; }
    onBusyChange?.(true);
    try {
      const urls: string[] = [];
      for (const [index, original] of files.entries()) {
        if (!alive.current) return;
        setBusy(`Enviando ${index + 1} de ${files.length}…`);
        try { urls.push(await upload(optimize && field !== 'videos' ? await optimizeReviewImage(original) : original)); }
        catch (error) { if (alive.current) toast.error(error instanceof Error ? error.message : 'Falha ao enviar arquivo.'); }
      }
      if (!alive.current || !urls.length) return;
      onChange(current => current.map(review => {
        if (keyOf(review) !== key) return review;
        const next = { ...review, ...(field === 'avatar' ? { avatar: urls[0]! } : { [field]: [...(review[field] ?? []), ...urls] }) };
        keys.current.set(next, key); return next;
      }));
      toast.success('Mídia adicionada. Salve o produto para gravar.');
    } finally { if (alive.current) { setBusy(''); onBusyChange?.(false); } }
  }
  function addReview() {
    const review: Review = { name: '', rating: 5, date: '', text: '', confirmed: false, photos: [], avatar: null };
    const key = keyOf(review); onChange(current => [...current, review]);
    setQuery(''); setFilter('all'); setPage(Math.floor(reviews.length / pageSize)); setExpanded(key);
  }
  const changePage = (next: number) => { setPage(next); setExpanded(null); listRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }); };
  return <section className="product-reviews-editor" aria-label="Gerenciar avaliações do produto" aria-busy={!!busy || importBusy}>
    <fieldset disabled={blocked} className="pre-form">
      <div className="pre-stats">{[[displayedCount ?? reviews.length, displayedCount === undefined ? 'Avaliações' : 'Avaliações exibidas'], [confirmed, 'Compras confirmadas'], [photos, 'Fotos'], [reviews.filter(review => !review.hidden).length, 'Comentários visíveis']].map(([count, label]) => <div key={label}><strong>{count}</strong><span>{label}</span></div>)}</div>
      <div className="pre-top-actions"><button type="button" className="pre-btn" onClick={addReview} disabled={reviews.length >= 1000}><Plus size={16}/>Adicionar avaliação</button><button type="button" className="pre-btn pre-outline" disabled={!reviews.length} onClick={() => exportCsv(reviews)}><Download size={15}/>Exportar CSV</button><button type="button" className="pre-btn pre-outline" disabled={!reviews.length || confirmed === reviews.length} onClick={() => { patchKeys(entries.map(entry => entry.key), { confirmed: true }); toast.success('Todas marcadas como compra confirmada no rascunho. Salve o produto para gravar.'); }}><BadgeCheck size={16}/>Marcar todas como compra confirmada</button></div>
      <details className="pre-import"><summary>Importar avaliações por CSV<ChevronDown size={16}/></summary><ReviewsCsvImport existing={reviews} optimizeImages={optimize} onBusyChange={value => { setImportBusy(value); onBusyChange?.(value); }} onImport={add => { onChange(current => { const list = [...current]; for (const { review, order } of add) { if (order !== null && order >= 1 && order <= list.length) list.splice(order - 1, 0, review); else list.push(review); } return list; }); setPage(0); }} /></details>
      <div className="pre-performance"><span className="pre-performance-icon"><Images size={21}/></span><div><strong>Fotos leves, carregamento sob demanda</strong><p>A loja carrega as miniaturas perto da tela e amplia as fotos ao tocar. As avaliações continuam aparecendo em lotes.</p><label><input type="checkbox" checked={optimize} onChange={event => setOptimize(event.target.checked)}/>Otimizar novas fotos enviadas pelo computador (WebP)</label><small>Alta qualidade, até 1.600 px, quando o navegador permitir e o arquivo ficar menor. Links do CSV usam miniaturas na loja.</small></div></div>
      <div className="pre-filters"><label className="pre-search"><Search size={16}/><input type="search" aria-label="Buscar avaliações" placeholder="Buscar por nome ou comentário…" value={query} onChange={event => { setQuery(event.target.value); setPage(0); }}/></label><select aria-label="Filtrar avaliações" value={filter} onChange={event => { setFilter(event.target.value); setPage(0); }}><option value="all">Todas as avaliações</option><option value="photos">Com fotos</option><option value="unconfirmed">Sem compra confirmada</option><option value="pinned">Fixadas</option><option value="hidden">Ocultas na loja</option></select></div>
      <div className="pre-selection"><button type="button" className="pre-btn pre-outline pre-small" disabled={!reviews.length} onClick={() => setSelected(chosen.length === reviews.length ? [] : entries.map(entry => entry.key))}>{chosen.length === reviews.length && reviews.length ? 'Desmarcar todas' : 'Selecionar todas'}</button><button type="button" className="pre-btn pre-outline pre-small" disabled={!visible.length} onClick={() => setSelected(current => visible.every(entry => current.includes(entry.key)) ? current.filter(key => !visible.some(entry => entry.key === key)) : [...new Set([...current, ...visible.map(entry => entry.key)])])}>Selecionar esta página</button><span aria-live="polite">{chosen.length} selecionada(s) de {reviews.length}</span>{chosen.length > 0 && <><button type="button" className="pre-btn pre-outline pre-small" onClick={() => patchKeys(chosen.map(entry => entry.key), { confirmed: true })}>Confirmar selecionadas</button><button type="button" className="pre-btn pre-outline pre-small" onClick={() => patchKeys(chosen.map(entry => entry.key), { confirmed: false })}>Remover confirmação</button><button type="button" className="pre-btn pre-outline pre-small" onClick={() => exportCsv(chosen.map(entry => entry.review))}>Exportar selecionadas</button><button type="button" className="pre-btn pre-outline pre-small pre-danger" onClick={() => remove(chosen.map(entry => entry.key))}><Trash2 size={14}/>Excluir selecionadas ({chosen.length})</button></>}</div>
      <div className="pre-list" ref={listRef}>
        {!visible.length && <p className="pre-empty">{reviews.length ? 'Nenhuma avaliação encontrada com esses filtros.' : 'Nenhuma avaliação cadastrada. Adicione uma ou importe seu CSV.'}</p>}
        {visible.map(({ review, index, key }) => <article key={key} className="pre-review" data-selected={selected.includes(key)} data-pinned={!!review.pinned}>
          <div className="pre-review-heading"><input type="checkbox" aria-label={`Selecionar avaliação ${index + 1}`} checked={selected.includes(key)} onChange={event => setSelected(current => event.target.checked ? [...current, key] : current.filter(id => id !== key))}/><span className="pre-avatar">{review.avatar ? <ReviewImage url={review.avatar} sizes="36px" width={36} height={36} alt=""/> : (review.name.trim().charAt(0) || '?').toUpperCase()}</span><div className="pre-review-person"><strong>{review.name || 'Nova avaliação'}</strong><span>{review.date || `Avaliação ${index + 1}`}</span></div><span className="pre-rating"><Star size={13} fill="currentColor"/>{String(review.rating).replace('.', ',')}</span><button type="button" className="pre-icon" aria-label={review.pinned ? `Desafixar avaliação ${index + 1}` : `Fixar avaliação ${index + 1} no topo`} onClick={() => patch(key, { pinned: !review.pinned })}>{review.pinned ? <PinOff size={15}/> : <Pin size={15}/>}</button><button type="button" className="pre-btn pre-outline pre-small" aria-label={`${expanded === key ? 'Fechar edição da' : 'Editar'} avaliação ${index + 1}`} aria-expanded={expanded === key} onClick={() => setExpanded(expanded === key ? null : key)}>{expanded === key ? 'Fechar' : 'Editar'}</button></div>
          <div className="pre-review-badges">{review.confirmed && <span className="pre-confirmed"><BadgeCheck size={13}/>Compra confirmada</span>}{review.pinned && <span><Pin size={12}/>Fixada no topo</span>}{review.hidden && <span><EyeOff size={13}/>Oculta na loja</span>}{!!review.photos?.length && <span><Images size={13}/>{review.photos.length} foto(s)</span>}{!!review.videos?.length && <span>{review.videos.length} vídeo(s)</span>}</div>
          {expanded !== key && <p className="pre-excerpt">{review.text || 'Preencha o comentário desta avaliação.'}</p>}
          {expanded === key && <div className="pre-fields">
            <div className="pre-name-rating"><label>Nome<input aria-label={`Nome da avaliação ${index + 1}`} value={review.name} maxLength={100} onChange={event => patch(key, { name: event.target.value })}/></label><label>Nota<select aria-label={`Nota da avaliação ${index + 1}`} value={review.rating} onChange={event => patch(key, { rating: Number(event.target.value) })}>{[...new Set([5, 4.9, 4.8, 4.7, 4.5, 4, 3, 2, 1, review.rating])].sort((a,b)=>b-a).map(rating => <option key={rating} value={rating}>{String(rating).replace('.', ',')} ★</option>)}</select></label></div>
            <label>Data ou tempo<input aria-label={`Data da avaliação ${index + 1}`} value={review.date} maxLength={80} placeholder="Ex.: 20/11/2026" onChange={event => patch(key, { date: event.target.value })}/></label>
            <label>Comentário<textarea aria-label={`Comentário da avaliação ${index + 1}`} value={review.text} maxLength={3000} rows={4} onChange={event => patch(key, { text: event.target.value })}/></label>
            <div className="pre-media"><strong>Fotos da avaliação ({review.photos?.length ?? 0}/20)</strong><div>{(review.photos ?? []).map((url, photoIndex) => <div key={`${url}-${photoIndex}`} className="pre-photo"><ReviewImage url={url} sizes="72px" width={72} height={72} alt={`Foto ${photoIndex + 1} da avaliação ${index + 1}`}/><button type="button" aria-label={`Remover foto ${photoIndex + 1} da avaliação ${index + 1}`} onClick={() => patch(key, { photos: (review.photos ?? []).filter((_, i) => i !== photoIndex) })}><X size={12}/></button></div>)}<label className="pre-upload" title="Adicionar fotos"><ImagePlus size={19}/><span>Adicionar fotos</span><input type="file" hidden multiple accept={IMAGE_ACCEPT} aria-label={`Adicionar fotos à avaliação ${index + 1}`} onChange={event => { const files = Array.from(event.target.files ?? []); event.target.value = ''; void addMedia(key, files, 'photos'); }}/></label></div></div>
            <details className="pre-extra"><summary>Avatar, vídeos e informações opcionais</summary><div className="pre-fields"><label>Avatar<input type="file" accept={IMAGE_ACCEPT} aria-label={`Avatar da avaliação ${index + 1}`} onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void addMedia(key, [file], 'avatar'); }}/></label>{review.avatar && <button type="button" className="pre-btn pre-outline pre-small" onClick={() => patch(key, { avatar: null })}>Remover avatar</button>}<label>Adicionar vídeos<input type="file" multiple accept={VIDEO_ACCEPT} aria-label={`Vídeos da avaliação ${index + 1}`} onChange={event => { const files = Array.from(event.target.files ?? []); event.target.value = ''; void addMedia(key, files, 'videos'); }}/></label>{review.videos?.map((_, videoIndex) => <button key={videoIndex} type="button" className="pre-btn pre-outline pre-small" onClick={() => patch(key, { videos: (review.videos ?? []).filter((_, i) => i !== videoIndex) })}>Remover vídeo {videoIndex + 1}</button>)}<label>Variante comprada<input value={review.variant ?? ''} maxLength={80} onChange={event => patch(key, { variant: event.target.value })}/></label><div className="pre-name-rating"><label>Cidade<input value={review.city ?? ''} maxLength={100} onChange={event => patch(key, { city: event.target.value })}/></label><label>Estado<input value={review.state ?? ''} maxLength={100} onChange={event => patch(key, { state: event.target.value })}/></label></div></div></details>
            <div className="pre-review-footer"><label><input type="checkbox" checked={!!review.confirmed} onChange={event => patch(key, { confirmed: event.target.checked })}/>Compra confirmada</label><label><input type="checkbox" checked={!!review.hidden} onChange={event => patch(key, { hidden: event.target.checked })}/>Ocultar na loja</label><button type="button" className="pre-icon" aria-label={`Mover avaliação ${index + 1} para cima`} disabled={index === 0} onClick={() => move(key, -1)}><ArrowUp size={16}/></button><button type="button" className="pre-icon" aria-label={`Mover avaliação ${index + 1} para baixo`} disabled={index === reviews.length - 1} onClick={() => move(key, 1)}><ArrowDown size={16}/></button><button type="button" className="pre-icon pre-danger" aria-label={`Excluir avaliação ${index + 1}`} onClick={() => remove([key])}><Trash2 size={16}/></button></div>
          </div>}
        </article>)}
      </div>
      <div className="pre-pagination"><span aria-live="polite">{filtered.length ? currentPage * pageSize + 1 : 0}–{Math.min((currentPage + 1) * pageSize, filtered.length)} de {filtered.length} avaliações</span><label>Por página<select aria-label="Avaliações por página no editor" value={pageSize} onChange={event => { setPageSize(Number(event.target.value)); setPage(0); }}>{[5,10,20].map(size => <option key={size} value={size}>{size}</option>)}</select></label><button type="button" className="pre-icon" aria-label="Página anterior de avaliações" disabled={!currentPage} onClick={() => changePage(currentPage - 1)}><ChevronLeft size={17}/></button><span>{currentPage + 1} / {pages}</span><button type="button" className="pre-icon" aria-label="Próxima página de avaliações" disabled={currentPage + 1 >= pages} onClick={() => changePage(currentPage + 1)}><ChevronRight size={17}/></button></div>
    </fieldset>
    {(busy || importBusy) && <p className="pre-progress" role="status"><Loader2 size={16} className="animate-spin"/>{busy || 'Importando avaliações…'}</p>}
    <p className="pre-save-note">As alterações valem apenas para este produto. Clique em <strong>Salvar produto</strong> para gravar.</p>
  </section>;
}
