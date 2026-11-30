import { prepareProductDetailsStarter, resolveProductDetailsStarter } from '@/lib/product-details-starters';
import type { Media } from '@/lib/product-types';
import { isEditorialSection } from '@/lib/product-custom-page';
import { createPortal } from "react-dom";
import { HexColorInput } from '@/components/admin/HexColorInput';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { verifyReviewPurchase } from '@/lib/review-purchase.functions';
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  ArrowDown, ArrowUp, BarChart3, ChevronDown, ChevronLeft, CircleHelp, Copy, Eye, EyeOff, GripVertical, Image as ImageIcon, Images, LayoutGrid, Loader2,
  Monitor, PanelLeft, Pencil, PlaySquare, Plus, Smartphone, Trash2, Upload, X, ArrowLeftRight, Gem, ListOrdered, Rows3, Info, Star, ShieldCheck, MapPin,
} from 'lucide-react';
import { ProductLocatorProperties } from '@/components/admin/ProductLocatorProperties';
import { ProductDemoVideo } from '@/components/product/ProductDemoVideo';
import { formatVideoSeconds, MAX_VIDEO_SECONDS, videoClipBounds, videoPlaybackSchema, type VideoPlayback } from '@/lib/product-video-playback';
import { createLocatorBlock } from '@/lib/product-locator';
import { homeSectionVisible } from '@/lib/home-sections';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Slider } from '@/components/ui/slider';
import { EditorSwitch } from '@/components/admin/catalog/EditorSwitch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { IMAGE_ACCEPT, VIDEO_ACCEPT } from '@/lib/media-upload';
import { INFO_ICON_STROKE, infoIcon, infoIconChoices, moveById, reorderById } from '@/lib/product-info';
import type { StoreSettings } from '@/lib/product-types';
import {
  ANCHOR_LABELS, applyPremiumLook, applyVideoPremiumLook, resolveVideoCard, MAX_VIDEO_HIGHLIGHTS, VIDEO_SIZE_DEFAULT, GRID_CARDS_CENTERED, benefitMobileColumns, isIntegratedBenefits, mobileRows, resolveGridCards, visibleItems, CUSTOM_ANCHORS, CUSTOM_TYPES, MAX_ITEMS, MAX_REVIEWS, resolveReviewsLook, reviewVerified, VERIFIED_BADGE_DEFAULTS, VERIFIED_BADGE_TEXT, CUSTOMER_BADGE_TEXT, customerBadgeTextProblem, type ReviewPurchaseResult, MAX_SECTIONS, RATIOS, SAFE_MEDIA, TYPE_INFO, TYPE_LAYOUTS,
  normalizeProductDetailsPage, resolveItemTitleSize, createCustomSection, duplicateSection, hasLocatorSection, newItem, resolveCaption, resolveStyle, setProductPage, uid,
  type CustomAnchor, type CustomItem, type EditorialContent, type GridCards, type CustomLayout, type CustomRatio, type CustomSection, type CustomSectionType, type CustomStyle, type ProductCustomPage, type ProductPages, type VideoCard, type VideoHighlight,
} from '@/lib/product-custom-page';

/** Ponte com o Editor Visual: rascunho, prévia e publicação existentes. */
export type CustomPageBridge = {
  pages: ProductPages | undefined;
  setPages: (next: ProductPages) => void;
  draftStore: StoreSettings;
  dirty: boolean;
  savedAt: string | null;
  publishing: boolean;
  onPublish: () => void;
  onPreviewInEditor: (slug: string) => void;
};
type Upload = (file: File, apply: (url: string) => void) => Promise<void>;
/** Loja e produto em edição — usados só para conferir pedidos do selo "Comprador verificado". */
const ReviewScope = createContext<{ storeId: string; productId: string } | null>(null);

const TYPE_ICONS: Record<CustomSectionType, typeof ImageIcon> = { highlight: ImageIcon, benefits: LayoutGrid, image_text: PanelLeft, gallery: Images, videos: PlaySquare, comparison: BarChart3, faq: CircleHelp, before_after: ArrowLeftRight, value_cards: Gem, steps: ListOrdered, reviews: Star, service_locator: MapPin };
const HEX = /^#[0-9a-f]{6}$/i;

function Group({ title, children }: { title: string; children: ReactNode }) {
  return <section className="space-y-3 border-t border-border pt-4 first:border-t-0 first:pt-0"><h4 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{title}</h4>{children}</section>;
}
function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block space-y-1.5 text-xs font-medium"><span>{label}</span>{children}</label>;
}
function Num({ label, value, min, max, unit = 'px', step = 1, display, onChange }: { label: string; value: number; min: number; max: number; unit?: string; step?: number; display?: string | undefined; onChange: (v: number) => void }) {
  return <div className="space-y-2 text-xs font-medium"><span>{`${label} · ${display ?? `${value}${unit}`}`}</span><Slider aria-label={label} value={[value]} min={min} max={max} step={step} onValueChange={v => onChange(v[0] ?? value)} /></div>;
}
function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return <label className="flex min-h-6 cursor-pointer items-center justify-between gap-3 text-xs font-medium"><span className="min-w-0">{label}</span><EditorSwitch label={label} checked={value} onCheckedChange={onChange} /></label>;
}
function Color({ label, value, onChange, allowNone = false }: { label: string; value: string; onChange: (v: string) => void; allowNone?: boolean }) {
  return <div className="space-y-1.5 text-xs font-medium"><span>{label}</span>
    <div className="flex items-center gap-2">
      <input type="color" aria-label={label} value={value || '#ffffff'} onChange={e => onChange(e.target.value)} className="size-8 shrink-0 cursor-pointer rounded border border-input bg-background" />
      <HexColorInput label={label} value={value} onChange={onChange} allowEmpty={allowNone} placeholder={allowNone ? 'Sem cor' : undefined} className="flex-1" />
      {allowNone && value && <Button type="button" variant="ghost" size="icon" className="size-8 shrink-0" aria-label={`Remover ${label}`} title="Sem cor" onClick={() => onChange('')}><X size={14} /></Button>}
    </div>
  </div>;
}
function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: Array<{ id: T; label: string }>; onChange: (v: T) => void }) {
  return <Field label={label}><Select value={value} onValueChange={v => onChange(v as T)}><SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger><SelectContent>{options.map(o => <SelectItem key={o.id} value={o.id} className="text-xs">{o.label}</SelectItem>)}</SelectContent></Select></Field>;
}
function IconPicker({ value, onChange, optional = false }: { value: string; onChange: (v: string) => void; optional?: boolean }) {
  const [open, setOpen] = useState(false), [q, setQ] = useState('');
  const Current = infoIcon(value);
  const list = infoIconChoices().filter(i => i.label.toLocaleLowerCase('pt-BR').includes(q.toLocaleLowerCase('pt-BR')));
  return <div className="space-y-2 text-xs font-medium"><span>{optional ? 'Ícone (opcional)' : 'Ícone'}</span>
    <div className="flex gap-1.5">
      <Button type="button" variant="outline" className="min-w-0 flex-1 justify-start gap-2" onClick={() => setOpen(!open)}>{optional && !value ? <Plus size={16} /> : <Current size={18} strokeWidth={INFO_ICON_STROKE} />}{open ? 'Fechar ícones' : optional && !value ? 'Escolher ícone' : 'Trocar ícone'}</Button>
      {optional && value && <Button type="button" variant="ghost" size="icon" className="shrink-0" aria-label="Remover ícone" title="Sem ícone" onClick={() => onChange('')}><X size={14} /></Button>}
    </div>
    {open && <>
      <Input aria-label="Pesquisar ícones" placeholder="Pesquisar ícones" value={q} onChange={e => setQ(e.target.value)} />
      <div className="grid max-h-56 grid-cols-4 gap-1.5 overflow-y-auto">{list.map(({ id, label, Icon }) => <Button key={id} type="button" variant={value === id ? 'default' : 'outline'} aria-label={label} title={label} className="h-auto min-w-0 flex-col gap-1 px-1 py-2" onClick={() => { onChange(id); setOpen(false); }}><Icon size={20} strokeWidth={INFO_ICON_STROKE} /><span className="w-full truncate text-[10px]">{label}</span></Button>)}</div>
    </>}
  </div>;
}

/** Imagem ou vídeo: envio pelo mesmo armazenamento dos produtos ou link https. */
function MediaField({ label, kind, value, onChange, upload, hidePreview = false }: { label: string; kind: 'image' | 'video'; value: string; onChange: (v: string) => void; upload: Upload; hidePreview?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState('');
  const pick = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    try { await upload(file, onChange); } finally { setBusy(false); }
  };
  return <div className="space-y-2 text-xs font-medium"><div className="flex items-center justify-between gap-2"><span>{label}</span>
    {hidePreview && value && <Button type="button" variant="ghost" size="icon" className="size-7" aria-label={`Remover ${label}`} onClick={() => onChange('')}><Trash2 size={13} /></Button>}
  </div>
    {value && !hidePreview ? <div className="relative overflow-hidden rounded-lg border border-border bg-muted">
      {kind === 'image' ? <img src={value} alt="" className="max-h-40 w-full object-contain" /> : <video src={value} preload="metadata" muted playsInline className="max-h-40 w-full object-contain" />}
      <Button type="button" variant="secondary" size="icon" className="absolute right-1.5 top-1.5 size-7" aria-label={`Remover ${label}`} onClick={() => onChange('')}><Trash2 size={13} /></Button>
    </div> : null}
    <label className={`flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-border px-3 py-3 text-[12px] ${busy ? 'opacity-60' : ''}`}>
      {busy ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}{value ? 'Substituir arquivo' : kind === 'image' ? 'Enviar imagem' : 'Enviar vídeo (MP4, WebM ou MOV)'}
      <input type="file" hidden accept={kind === 'image' ? IMAGE_ACCEPT : VIDEO_ACCEPT} disabled={busy} onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; void pick(f); }} />
    </label>
    <div className="flex gap-1.5">
      <Input value={link} onChange={e => setLink(e.target.value)} placeholder={kind === 'image' ? 'ou cole o link da imagem (https://…)' : 'ou cole o link do vídeo (MP4 ou .m3u8)'} className="h-8 text-xs" />
      <Button type="button" variant="outline" size="sm" className="h-8" onClick={() => { const v = link.trim(); if (!SAFE_MEDIA.test(v)) { toast.error('Link inválido. Use um endereço https://'); return; } onChange(v); setLink(''); }}>Usar</Button>
    </div>
  </div>;
}

function SortableRow({ id, children }: { id: string; children: (handle: ReactNode) => ReactNode }) {
  const s = useSortable({ id });
  const handle = <Button type="button" variant="ghost" size="icon" className="size-7 shrink-0 touch-none" aria-label="Arrastar para reordenar" title="Arraste para reordenar" {...s.attributes} {...s.listeners}><GripVertical size={14} /></Button>;
  return <div ref={s.setNodeRef} style={{ transform: CSS.Transform.toString(s.transform), transition: s.transition }} className={s.isDragging ? 'relative z-10 shadow-md' : ''}>{children(handle)}</div>;
}

export type InlineProductDetailsEditor = {
  selectedId: string | null;
  select: (id: string | null) => void;
  pickerOpen: boolean;
  setPickerOpen: (open: boolean) => void;
};

export function ProductCustomPagePanel({ bridge, productId, productSlug, productName, productMedia = [], upload, embedded = false, onNavigate, onEditDescription, inlineEditor }: { embedded?: boolean; onNavigate?: () => void; onEditDescription?: () => void; inlineEditor?: InlineProductDetailsEditor; bridge: CustomPageBridge; productId: string; productSlug: string; productName: string; productMedia?: Media[]; upload: Upload }) {
  const page: ProductCustomPage = normalizeProductDetailsPage(resolveProductDetailsStarter(bridge.pages, bridge.draftStore.id, { id: productId, slug: productSlug, media: productMedia })) ?? { mode: 'default', sections: [] };
  // A entrega precisa integrar o rascunho real, não apenas a prévia de uma página sem configurações.
  useEffect(() => {
    const prepared = prepareProductDetailsStarter(bridge.pages, bridge.draftStore.id, { id: productId, slug: productSlug, media: productMedia });
    const existing = bridge.pages?.[productId];
    const normalized = normalizeProductDetailsPage(prepared ?? existing);
    if (normalized && (prepared || normalized !== existing)) bridge.setPages(setProductPage(bridge.pages, productId, normalized));
  }, [bridge.pages, bridge.setPages, bridge.draftStore.id, productId, productSlug, productMedia]);
  const [localEditing, setLocalEditing] = useState<string | null>(null);
  const [localAdding, setLocalAdding] = useState(false);
  const editing = inlineEditor ? inlineEditor.selectedId : localEditing;
  const setEditing = inlineEditor ? inlineEditor.select : setLocalEditing;
  const adding = inlineEditor ? inlineEditor.pickerOpen : localAdding;
  const setAdding = inlineEditor ? inlineEditor.setPickerOpen : setLocalAdding;
  const [detailsOpen, setDetailsOpen] = useState(true);
  const [descriptionSelected, setDescriptionSelected] = useState(false);
  const [sectionSearch, setSectionSearch] = useState('');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [sidebarTarget, setSidebarTarget] = useState<HTMLElement | null>(null);
  useEffect(() => { if (embedded) setSidebarTarget(document.getElementById('catalog-product-sections-slot')); }, [embedded, productId]);
  const navigateToSections = () => {
    onNavigate?.();
    requestAnimationFrame(() => document.getElementById(inlineEditor ? 'cpe-product-description' : 'cpe-additional-sections')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };
  const editSection = (id: string) => {
    setDescriptionSelected(false); setEditing(id); onNavigate?.();
    requestAnimationFrame(() => document.getElementById(inlineEditor ? `cpe-details-${id}` : 'cpe-additional-sections')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };
  const editDescription = () => { setEditing(null); setDescriptionSelected(true); onNavigate?.(); onEditDescription?.(); };

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const save = (next: ProductCustomPage) => bridge.setPages(setProductPage(bridge.pages, productId, next));
  const setSections = (sections: CustomSection[]) => save({ ...page, sections });
  const patchSection = (id: string, patch: Partial<CustomSection>) => setSections(page.sections.map(s => (s.id === id ? { ...s, ...patch } : s)));
  const current = page.sections.find(s => s.id === editing) ?? null;
  const custom = page.mode === 'custom';

  const add = (type: CustomSectionType) => {
    if (page.sections.length >= MAX_SECTIONS) { toast.error(`Máximo de ${MAX_SECTIONS} seções por produto.`); return; }
    if (type === 'service_locator' && hasLocatorSection(page)) { toast.error('Este produto já tem a seção Localizar Assistência Técnica.'); return; }
    const s = createCustomSection(type, 'description_start');
    if (type === 'service_locator') {
      const home = bridge.draftStore.home;
      const source = home?.sections?.find(section => section.type === 'service-locator' && section.enabled && homeSectionVisible(home, section.id));
      if (source) s.locator = createLocatorBlock(s.id, source);
    }
    save({ ...page, mode: 'custom', sections: [...page.sections, s] });
    setAdding(false);
    setDetailsOpen(true);
    editSection(s.id);
  };
  const onDragEnd = (e: DragEndEvent) => { if (e.over && e.active.id !== e.over.id) setSections(reorderById(page.sections, String(e.active.id), String(e.over.id))); };
  const detailsSections = page.sections.filter(s => s.anchor === 'description_start');
  const replaceGroupOrder = (anchor: CustomAnchor, reordered: CustomSection[]) => {
    let index = 0;
    setSections(page.sections.map(s => s.anchor === anchor ? reordered[index++]! : s));
  };
  const moveSidebarSection = (section: CustomSection, delta: -1 | 1) => {
    const group = page.sections.filter(s => s.anchor === section.anchor);
    replaceGroupOrder(section.anchor, moveById(group, section.id, delta));
  };
  const onSidebarDragEnd = (e: DragEndEvent) => {
    const from = page.sections.find(s => s.id === String(e.active.id));
    const to = page.sections.find(s => s.id === String(e.over?.id));
    if (!from || !to || from.anchor !== to.anchor || from.id === to.id) return;
    replaceGroupOrder(from.anchor, reorderById(page.sections.filter(s => s.anchor === from.anchor), from.id, to.id));
  };
  const sidebarRows = (sections: CustomSection[]) => <SortableContext items={sections.map(s => s.id)} strategy={verticalListSortingStrategy}>
    <div className="space-y-2">{sections.map((s, i) => {
      const Icon = TYPE_ICONS[s.type];
      return <SortableRow key={s.id} id={s.id}>{handle => <div data-product-section={s.id} className={`rounded-md border bg-card p-1.5 ${editing === s.id ? 'border-primary bg-primary/5' : 'border-border'} ${s.hidden ? 'opacity-60' : ''}`}>
        <div className="flex items-center gap-1">
          {handle}<Icon size={13} className="shrink-0"/>
          <button type="button" onClick={() => editSection(s.id)} className="min-w-0 flex-1 truncate text-left text-[11px] font-semibold">{s.title || TYPE_INFO[s.type].label}</button>
          <Button type="button" variant="ghost" size="icon" className="size-6 shrink-0" aria-label={`Editar ${TYPE_INFO[s.type].label}`} onClick={() => editSection(s.id)}><Pencil size={12}/></Button>
        </div>
        <div className="mt-1 flex justify-end gap-1">
          <Button type="button" variant="ghost" size="icon" className="size-6" aria-label={s.hidden ? 'Mostrar seção' : 'Ocultar seção'} onClick={() => patchSection(s.id, { hidden: !s.hidden })}>{s.hidden ? <EyeOff size={12}/> : <Eye size={12}/>}</Button>
          <Button type="button" variant="ghost" size="icon" className="size-6" aria-label="Subir seção" disabled={i === 0} onClick={() => moveSidebarSection(s,-1)}><ArrowUp size={12}/></Button>
          <Button type="button" variant="ghost" size="icon" className="size-6" aria-label="Descer seção" disabled={i === sections.length-1} onClick={() => moveSidebarSection(s,1)}><ArrowDown size={12}/></Button>
        </div>
      </div>}</SortableRow>;
    })}</div>
  </SortableContext>;


  return (
    <div className={embedded ? "min-w-0 space-y-4" : "mx-auto grid w-full max-w-[1180px] grid-cols-1 items-start gap-4 p-3 sm:p-5 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_400px]"}>
      {embedded && sidebarTarget && createPortal(<div className="space-y-3 border-t border-border pt-4">
        <h3 className="text-[11px] font-semibold uppercase text-foreground">Seções deste produto</h3>
        <p className="truncate text-xs" title={productName}>{productName}</p>
        {page.mode !== 'custom' && page.sections.length > 0 && <p className="text-[11px]">Seções guardadas e desativadas. Ative-as em Informações.</p>}
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onSidebarDragEnd}>
          <section aria-label="Seções de Detalhes do produto" className="rounded-lg border border-border bg-card">
            <button type="button" aria-label="Detalhes do produto" aria-expanded={detailsOpen} onClick={() => setDetailsOpen(v => !v)} className="flex w-full items-center gap-2 p-2.5 text-left text-[11px] font-semibold">
              <Rows3 size={14} className="shrink-0"/><span className="min-w-0 flex-1">Detalhes do produto</span><span aria-hidden className="text-muted-foreground">{detailsSections.length + 1}</span><ChevronDown size={14} className={`shrink-0 transition-transform ${detailsOpen ? 'rotate-180' : ''}`}/>
            </button>
            {detailsOpen && <div className="space-y-2 border-t border-border px-2 pb-2 pt-2">
              {detailsSections.length > 0 ? sidebarRows(detailsSections) : <p className="px-1 text-[11px] text-muted-foreground">Adicione seções para montar a descrição deste produto.</p>}
              <div className={`rounded-md border p-2 ${descriptionSelected ? 'border-primary bg-primary/5' : 'border-border'}`}>
                <div className="flex items-center gap-1.5"><Info size={14} className="shrink-0"/><button type="button" onClick={editDescription} className="min-w-0 flex-1 text-left text-[11px] font-semibold">Texto existente</button><Button type="button" variant="ghost" size="icon" className="size-6 shrink-0" aria-label="Editar texto existente de Detalhes do produto" onClick={editDescription}><Pencil size={12}/></Button></div>
                <p className="mt-1 text-[10px] text-muted-foreground">O texto cadastrado fica abaixo das seções.</p>
              </div>
              <Button type="button" variant="outline" className="w-full text-xs" disabled={page.sections.length >= MAX_SECTIONS} onClick={() => { navigateToSections(); setAdding(true); }}><Plus size={14}/>Adicionar seção</Button>
            </div>}
          </section>
          {CUSTOM_ANCHORS.filter(anchor => anchor !== 'description_start').map(anchor => {
            const group = page.sections.filter(s => s.anchor === anchor);
            return group.length > 0 ? <section key={anchor} className="mt-3 space-y-2" aria-label={ANCHOR_LABELS[anchor]}><h4 className="text-[10px] font-semibold text-muted-foreground">{ANCHOR_LABELS[anchor]}</h4>{sidebarRows(group)}</section> : null;
          })}
        </DndContext>
        <p className="text-[11px] text-muted-foreground">Edite, arraste para reorganizar ou oculte cada seção. O conteúdo é exclusivo deste produto.</p>
      </div>, sidebarTarget)}
      {!inlineEditor && <div className="space-y-4">
        {embedded ? <section className="rounded-xl border border-border bg-card p-4 space-y-3">
          <h3 className="text-sm font-bold">Seções adicionais deste produto</h3>
          <p className="text-xs text-muted-foreground">As seções aparecem na lateral e entram em Detalhes do produto, antes da descrição cadastrada. Galeria, preços e compra continuam na página padrão.</p>
          <Toggle label="Ativar seções adicionais" value={custom} onChange={active => save({ ...page, mode: active ? 'custom' : 'default' })}/>
          <p className="text-[11px] text-muted-foreground">As seções ficam no rascunho do editor. Publique para exibir aos clientes.</p>
        </section> : <section className="rounded-xl border border-border bg-card p-4">
          <h3 className="text-[14px] font-extrabold">Modelo da página deste produto</h3>
          <div className="mt-3 space-y-2" role="radiogroup" aria-label="Modelo da página deste produto">
            {([['default', 'Usar modelo padrão da loja', 'Página simples e padronizada, igual aos demais produtos.'], ['custom', 'Página personalizada', 'Adicionar conteúdos exclusivos a este produto.']] as const).map(([mode, label, hint]) => (
              <button key={mode} type="button" role="radio" aria-checked={page.mode === mode} onClick={() => save({ ...page, mode })} className={`flex w-full items-start gap-3 rounded-lg border px-3 py-3 text-left transition-colors ${page.mode === mode ? 'border-primary bg-primary/10' : 'border-border hover:bg-muted/50'}`}>
                <span className={`mt-0.5 grid size-4.5 shrink-0 place-items-center rounded-full border-2 ${page.mode === mode ? 'border-primary' : 'border-muted-foreground/50'}`}>{page.mode === mode && <span className="size-2 rounded-full bg-primary" />}</span>
                <span><span className="block text-[13px] font-bold">{label}</span><span className="block text-[11.5px] text-muted-foreground">{hint}</span></span>
              </button>
            ))}
          </div>
          {!custom && page.sections.length > 0 && <p className="mt-3 rounded-md bg-muted px-3 py-2 text-[11.5px] text-muted-foreground">{page.sections.length} seção(ões) guardada(s) e inativa(s). Selecione "Página personalizada" para usá-las de novo.</p>}
        </section>}

        {(custom || embedded) && (current ? (
          <ReviewScope.Provider value={{ storeId: bridge.draftStore.id, productId }}>
            {current.type === 'service_locator'
              ? <LocatorSectionEditor key={current.id} section={current} onBack={() => setEditing(null)} patch={p => patchSection(current.id, p)} />
              : <SectionEditor key={current.id} section={current} onBack={() => setEditing(null)} patch={p => patchSection(current.id, p)} upload={upload} />}
          </ReviewScope.Provider>
        ) : (
          <section className="rounded-xl border border-border bg-card p-4">
            <h3 className="text-[14px] font-extrabold">Seções personalizadas deste produto</h3>
            <p className="mt-0.5 text-[11.5px] text-muted-foreground">Aparecem só em “{productName}”. Cabeçalho, galeria, preços, compra, Informações e Garantias e rodapé continuam no modelo padrão.</p>
            {page.sections.length > 0 && (
              <div className="mt-3 rounded-lg border border-border bg-muted/40 p-3">
                <p className="text-[12px] font-bold">Padrão visual premium</p>
                <p className="mt-0.5 text-[11.5px] text-muted-foreground">Aplica as cores vinho/roxo, a fonte Poppins e os cartões com divisórias às seções deste produto. Textos, fotos, vídeos e ícones não mudam. Fica só no rascunho.</p>
                <Button type="button" variant="outline" size="sm" className="mt-2 h-8" onClick={() => { if (confirm(`Aplicar o padrão visual premium às ${page.sections.length} seção(ões) de "${productName}"? Textos, fotos, vídeos e ícones serão mantidos.`)) { setSections(page.sections.map(applyPremiumLook)); toast.success('Padrão premium aplicado no rascunho.'); } }}>Aplicar padrão premium</Button>
              </div>
            )}
            {page.sections.length > 0 && (
              <div className="mt-3 space-y-3 rounded-lg border border-border p-3">
                <div><p className="text-[12px] font-bold">Aparência da área personalizada</p><p className="mt-0.5 text-[11.5px] text-muted-foreground">Vale só para as seções deste produto. O fundo geral da loja não muda.</p></div>
                <Color label="Cor do fundo da área personalizada" value={page.bg ?? ''} allowNone onChange={v => save({ ...page, bg: v })} />
                <Num label="Distância entre os blocos" value={page.block_gap ?? 0} min={0} max={80} onChange={v => save({ ...page, block_gap: v })} />
                <Toggle label="Acabamento luminoso" value={page.finish === 'luminous'} onChange={v => save({ ...page, finish: v ? 'luminous' : 'standard' })} />
              </div>
            )}
            {page.sections.length === 0 ? (
              <p className="mt-4 rounded-lg border border-dashed border-border px-3 py-6 text-center text-[12px] text-muted-foreground">Nenhuma seção ainda. Clique em “Adicionar seção personalizada”.</p>
            ) : (
              <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
                <SortableContext items={page.sections.map(s => s.id)} strategy={verticalListSortingStrategy}>
                  <div className="mt-3 space-y-2">
                    {page.sections.map((s, i) => {
                      const Icon = TYPE_ICONS[s.type];
                      return (
                        <SortableRow key={s.id} id={s.id}>{handle => (
                          <div className={`rounded-lg border border-border bg-card p-1.5 ${s.hidden ? 'opacity-60' : ''}`}>
                            <div className="flex items-center gap-1.5">
                              {handle}
                              <Icon size={17} className="shrink-0 text-primary" />
                              <button type="button" onClick={() => setEditing(s.id)} className="min-w-0 flex-1 text-left">
                                <span className="block truncate text-[13px] font-semibold">{TYPE_INFO[s.type].label}</span>
                                {s.title && <span className="block truncate text-[11px] text-muted-foreground">{s.title}</span>}
                              </button>
                              <EditorSwitch label={s.hidden ? `Exibir ${TYPE_INFO[s.type].label}` : `Ocultar ${TYPE_INFO[s.type].label}`} checked={!s.hidden} onCheckedChange={v => patchSection(s.id, { hidden: !v })} className="mr-1" />
                            </div>
                            <div className="mt-1 flex flex-wrap items-center justify-end gap-0.5 pl-8">
                              <span className="mr-auto min-w-0 max-w-full truncate rounded bg-muted px-1.5 py-0.5 text-[10.5px] text-muted-foreground">{ANCHOR_LABELS[s.anchor]}</span>
                              <span className="flex shrink-0 items-center gap-0.5">
                              <Button type="button" variant="ghost" size="icon" className="size-7" aria-label="Mover para cima" disabled={i === 0} onClick={() => setSections(moveById(page.sections, s.id, -1))}><ArrowUp size={13} /></Button>
                              <Button type="button" variant="ghost" size="icon" className="size-7" aria-label="Mover para baixo" disabled={i === page.sections.length - 1} onClick={() => setSections(moveById(page.sections, s.id, 1))}><ArrowDown size={13} /></Button>
                              <Button type="button" variant="ghost" size="icon" className="size-7" aria-label="Editar seção" title="Editar" onClick={() => setEditing(s.id)}><Pencil size={13} /></Button>
                              <Button type="button" variant="ghost" size="icon" className="size-7" aria-label="Duplicar seção" title="Duplicar" disabled={page.sections.length >= MAX_SECTIONS || s.type === 'service_locator'} onClick={() => setSections(duplicateSection(page.sections, s.id))}><Copy size={13} /></Button>
                              <Button type="button" variant="ghost" size="icon" className="size-7 text-destructive" aria-label="Excluir seção" title="Excluir" onClick={() => { if (confirm(`Excluir "${TYPE_INFO[s.type].label}" deste produto?`)) setSections(page.sections.filter(x => x.id !== s.id)); }}><Trash2 size={13} /></Button>
                              </span>
                            </div>
                          </div>
                        )}</SortableRow>
                      );
                    })}
                  </div>
                </SortableContext>
              </DndContext>
            )}
            <Button type="button" variant="outline" className="mt-3 h-11 w-full border-2 border-primary/60 font-bold text-primary hover:bg-primary/10" onClick={() => setAdding(true)} disabled={page.sections.length >= MAX_SECTIONS}><Plus size={16} />Adicionar seção personalizada</Button>
          </section>
        ))}
      </div>}

      {!inlineEditor && embedded && <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" onClick={() => setPreviewOpen(v => !v)}><Eye size={14}/>{previewOpen ? 'Fechar prévia' : 'Ver prévia das seções'}</Button>
        <Button type="button" disabled={!bridge.dirty || bridge.publishing} onClick={bridge.onPublish}>{bridge.publishing ? 'Publicando…' : 'Publicar alterações'}</Button>
      </div>}
      {!inlineEditor && (!embedded || previewOpen) && <PreviewColumn bridge={bridge} productSlug={productSlug} />}

      <Dialog open={adding} onOpenChange={open => { setAdding(open); if (!open) setSectionSearch(''); }}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Adicionar seção</DialogTitle><DialogDescription>Escolha o tipo. Ela entra só neste produto e você pode adicionar várias do mesmo tipo.</DialogDescription></DialogHeader>
          <Input aria-label="Buscar seção" placeholder="Buscar seção" value={sectionSearch} onChange={e => setSectionSearch(e.target.value)} />
          <div className="grid max-h-[60vh] gap-2 overflow-y-auto">
            {CUSTOM_TYPES.filter(t => `${TYPE_INFO[t].label} ${TYPE_INFO[t].hint}`.toLocaleLowerCase('pt-BR').includes(sectionSearch.toLocaleLowerCase('pt-BR'))).map(t => { const Icon = TYPE_ICONS[t]; const taken = t === 'service_locator' && hasLocatorSection(page); return (
              <button key={t} type="button" disabled={taken} onClick={() => add(t)} className="flex items-center gap-3 rounded-lg border border-border px-3 py-2.5 text-left hover:border-primary hover:bg-primary/5 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-border disabled:hover:bg-transparent">
                <span className="grid size-9 shrink-0 place-items-center rounded-md bg-primary/10 text-primary"><Icon size={18} /></span>
                <span><span className="block text-[13px] font-bold">{TYPE_INFO[t].label}</span><span className="block text-[11.5px] text-muted-foreground">{taken ? 'Já está nesta página.' : TYPE_INFO[t].hint}</span></span>
              </button>
            ); })}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function ProductSectionFields({ section, productId, storeId, onBack, patch, upload }: {
  section: CustomSection; productId: string; storeId: string; onBack: () => void;
  patch: (change: Partial<CustomSection>) => void; upload: Upload;
}) {
  return <ReviewScope.Provider value={{ storeId, productId }}>
    {section.type === 'service_locator'
      ? <LocatorSectionEditor section={section} onBack={onBack} patch={patch} />
      : <SectionEditor section={section} onBack={onBack} patch={patch} upload={upload} />}
  </ReviewScope.Provider>;
}

/** Localizar Assistência Técnica deste produto: mesmos controles da Página inicial + posição entre os blocos padrão. */
function LocatorSectionEditor({ section: s, onBack, patch }: { section: CustomSection; onBack: () => void; patch: (p: Partial<CustomSection>) => void }) {
  const block = s.locator ?? createCustomSection('service_locator').locator!;
  return (
    <section className="rounded-xl border border-border bg-card p-4">
      <div className="mb-3 flex items-center gap-2">
        <Button type="button" variant="ghost" size="icon" className="size-8" aria-label="Voltar para a lista de seções" onClick={onBack}><ChevronLeft size={18} /></Button>
        <h3 className="min-w-0 flex-1 truncate text-[14px] font-extrabold">{TYPE_INFO[s.type].label}</h3>
        <Toggle label="Visível" value={!s.hidden} onChange={v => patch({ hidden: !v })} />
      </div>
      <p className="mb-4 rounded-md bg-muted px-3 py-2 text-[11.5px] text-muted-foreground">Aparece só neste produto. Se a página padrão também tiver esta seção, ela não se repete aqui: fica só esta versão.</p>
      <ProductLocatorProperties
        block={block}
        showToggle={false}
        onChange={next => patch({ locator: { ...next, section: { ...next.section, enabled: true } } })}
        position={<p className="text-xs text-muted-foreground">Dentro de Detalhes do produto, na ordem da lista.</p>}
      />
    </section>
  );
}

const WEIGHTS: Array<{ id: string; label: string }> = [{ id: '300', label: 'Leve (300)' }, { id: '400', label: 'Normal (400)' }, { id: '500', label: 'Médio (500)' }, { id: '600', label: 'Seminegrito (600)' }, { id: '700', label: 'Negrito (700)' }, { id: '800', label: 'Extra negrito (800)' }];
const ALIGN2: Array<{ id: 'left' | 'center'; label: string }> = [{ id: 'left', label: 'À esquerda' }, { id: 'center', label: 'Centralizado' }];

/** Aparência dos cards individuais da Grade 2 colunas (não afeta a Lista vertical). */
function GridCardsEditor({ section: s, patch }: { section: CustomSection; patch: (p: Partial<CustomSection>) => void }) {
  const g = resolveGridCards(s);
  const set = (p: Partial<GridCards>) => patch({ grid_cards: { ...g, ...p }, ...((p.title_size !== undefined || p.text_size !== undefined) ? { style: { ...resolveStyle(s), font_size_mode: 'custom' as const } } : {}) });
  const sub = (t: string) => <p className="pt-2 text-[11px] font-bold text-foreground">{t}</p>;
  return (
    <div data-grid-cards-editor="" className="space-y-3 rounded-lg border border-border bg-muted/30 p-3">
      <p className="text-[12px] font-bold">Cards da Grade 2 colunas</p>
      <p className="text-[11px] text-muted-foreground">Cada benefício aparece num card próprio. Estas opções valem só para a Grade 2 colunas e ficam guardadas se você trocar para a Lista vertical.</p>
      <Button type="button" variant="outline" size="sm" className="h-auto w-full whitespace-normal py-2 text-xs" onClick={() => set(GRID_CARDS_CENTERED)}>Aplicar visual centralizado (ícone em cima)</Button>
      {sub('Card')}
      <Color label="Cor de fundo dos cards" value={g.bg} onChange={v => set({ bg: v })} />
      <Color label="Cor da borda" value={g.border_color} allowNone onChange={v => set({ border_color: v })} />
      <Num label="Espessura da borda" value={g.border_width} min={0} max={4} display={g.border_width === 0 ? 'sem borda' : undefined} onChange={v => set({ border_width: v })} />
      <Num label="Arredondamento dos cantos" value={g.radius} min={0} max={32} onChange={v => set({ radius: v })} />
      <Choice label="Alinhamento do conteúdo" value={g.align} options={ALIGN2} onChange={v => set({ align: v, title_align: v, text_align: v })} />
      {sub('Ícone')}
      <Toggle label="Fundo do ícone" value={g.icon_bg_on} onChange={v => set({ icon_bg_on: v })} />
      {g.icon_bg_on && <Color label="Cor de fundo do ícone" value={g.icon_bg} onChange={v => set({ icon_bg: v })} />}
      <Color label="Cor do ícone" value={g.icon_color} onChange={v => set({ icon_color: v })} />
      <Num label="Tamanho do ícone" value={g.icon_size} min={14} max={48} onChange={v => set({ icon_size: v })} />
      <Num label="Espessura do traço do ícone" value={g.icon_stroke} min={1.2} max={2.6} step={0.1} display={g.icon_stroke.toFixed(1)} onChange={v => set({ icon_stroke: Math.round(v * 10) / 10 })} />
      {g.icon_bg_on && <>
        <Num label="Tamanho do círculo de fundo" value={g.icon_box} min={24} max={80} onChange={v => set({ icon_box: v })} />
        <Num label="Arredondamento do fundo do ícone" value={g.icon_radius} min={0} max={50} unit="%" display={g.icon_radius >= 50 ? 'círculo' : undefined} onChange={v => set({ icon_radius: v })} />
      </>}
      {sub('Título')}
      <Color label="Cor do título" value={g.title_color} onChange={v => set({ title_color: v })} />
      <Num label="Tamanho do título" value={g.title_size} min={12} max={24} onChange={v => set({ title_size: v })} />
      <Choice label="Peso do título" value={String(g.title_weight)} options={WEIGHTS} onChange={v => set({ title_weight: Number(v) as GridCards['title_weight'] })} />
      <Choice label="Alinhamento do título" value={g.title_align} options={ALIGN2} onChange={v => set({ title_align: v })} />
      {sub('Descrição')}
      <Color label="Cor da descrição" value={g.text_color} onChange={v => set({ text_color: v })} />
      <Num label="Tamanho da descrição" value={g.text_size} min={10} max={18} onChange={v => set({ text_size: v })} />
      <Choice label="Peso da descrição" value={String(g.text_weight)} options={WEIGHTS} onChange={v => set({ text_weight: Number(v) as GridCards['text_weight'] })} />
      <Choice label="Alinhamento da descrição" value={g.text_align} options={ALIGN2} onChange={v => set({ text_align: v })} />
      {sub('Espaçamentos')}
      <Num label="Espaço entre os cards" value={g.gap} min={0} max={24} onChange={v => set({ gap: v })} />
      <Num label="Espaço interno dos cards" value={g.padding} min={8} max={32} onChange={v => set({ padding: v })} />
      <Num label="Distância entre ícone e título" value={g.icon_gap} min={0} max={24} onChange={v => set({ icon_gap: v })} />
      <Num label="Distância entre título e descrição" value={g.text_gap} min={0} max={16} onChange={v => set({ text_gap: v })} />
      <Num label="Altura mínima dos cards" value={g.min_height} min={0} max={320} step={4} display={g.min_height === 0 ? 'automática' : undefined} onChange={v => set({ min_height: v })} />
    </div>
  );
}

/** Fotos, destaques e medidas da composição editorial usam o mesmo rascunho do produto. */
function EditorialFields({ section: s, patch, upload }: { section: CustomSection; patch: (p: Partial<CustomSection>) => void; upload: Upload }) {
  const e = s.editorial!;
  const set = (next: Partial<EditorialContent>) => patch({ editorial: { ...e, ...next } });
  const media = e.media ?? [];
  const facts = e.facts ?? [];
  const setMedia = (next: CustomItem[]) => set({ media: next });
  const setFacts = (next: CustomItem[]) => set({ facts: next });
  const editMedia = (id: string, next: Partial<CustomItem>) => setMedia(media.map(item => item.id === id ? { ...item, ...next } : item));
  const editFact = (id: string, next: Partial<CustomItem>) => setFacts(facts.map(item => item.id === id ? { ...item, ...next } : item));
  return <div data-editorial-fields="" className="space-y-4">
    <Group title="Destaque abaixo do texto">
      <Field label="Frase de destaque"><Textarea aria-label="Frase de destaque" value={e.note ?? ''} maxLength={400} rows={2} onChange={event => set({ note: event.target.value })} /></Field>
      <IconPicker value={e.note_icon ?? ''} optional onChange={value => set({ note_icon: value })} />
    </Group>
    <Group title="Composição das fotos">
      {e.media === undefined ? <>
        <Field label="Descrição da imagem para acessibilidade"><Input aria-label="Descrição da imagem para acessibilidade" value={e.image_alt ?? ''} maxLength={300} onChange={event => set({ image_alt: event.target.value })} /></Field>
        <Button type="button" variant="outline" size="sm" onClick={() => setMedia([
          { id: uid(), url: s.image ?? '', text: e.image_alt ?? '' },
          { id: uid(), url: '', title: '', text: '' },
        ])}><Images size={14} />Usar duas fotos neste bloco</Button>
      </> : <>
        {media.map((item, index) => <details key={item.id} className="rounded-lg border border-border p-3" open={media.length <= 2}>
          <summary className="cursor-pointer text-xs font-semibold">{item.title || `Foto ${index + 1}`}</summary>
          <div className="mt-3 space-y-3">
            <MediaField label={`Foto ${index + 1}`} kind="image" value={item.url ?? ''} upload={upload} onChange={value => editMedia(item.id, { url: value })} />
            <Field label={`Legenda da foto ${index + 1}`}><Textarea aria-label={`Legenda da foto ${index + 1}`} rows={2} maxLength={200} value={item.title ?? ''} onChange={event => editMedia(item.id, { title: event.target.value })} /></Field>
            <Field label={`Descrição acessível da foto ${index + 1}`}><Textarea aria-label={`Descrição acessível da foto ${index + 1}`} rows={2} maxLength={2000} value={item.text ?? ''} onChange={event => editMedia(item.id, { text: event.target.value })} /></Field>
            <Toggle label={`Mostrar foto ${index + 1}`} value={!item.hidden} onChange={value => editMedia(item.id, { hidden: !value })} />
            <div className="flex gap-1">
              <Button type="button" variant="ghost" size="icon" className="size-8" aria-label={`Subir foto ${index + 1}`} disabled={index === 0} onClick={() => setMedia(moveById(media, item.id, -1))}><ArrowUp size={13} /></Button>
              <Button type="button" variant="ghost" size="icon" className="size-8" aria-label={`Descer foto ${index + 1}`} disabled={index === media.length - 1} onClick={() => setMedia(moveById(media, item.id, 1))}><ArrowDown size={13} /></Button>
              <Button type="button" variant="ghost" size="icon" className="size-8 text-destructive" aria-label={`Excluir foto ${index + 1}`} onClick={() => setMedia(media.filter(other => other.id !== item.id))}><Trash2 size={13} /></Button>
            </div>
          </div>
        </details>)}
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" disabled={media.length >= 4} onClick={() => setMedia([...media, { id: uid(), url: '', title: '', text: '' }])}><Plus size={14} />Adicionar foto</Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => patch({ image: media.find(item => !item.hidden && item.url)?.url ?? '', editorial: { ...e, media: undefined } })}>Usar foto única</Button>
        </div>
      </>}
    </Group>
    <Group title="Ficha de informações">
      <Choice label="Posição da ficha" value={e.facts_position ?? 'below'} options={[{ id: 'text', label: 'Junto do texto' }, { id: 'below', label: 'Abaixo das fotos e do texto' }]} onChange={value => set({ facts_position: value })} />
      {facts.map((item, index) => <details key={item.id} className="rounded-lg border border-border p-3">
        <summary className="cursor-pointer text-xs font-semibold">{item.title || `Informação ${index + 1}`}{item.text ? ` · ${item.text}` : ''}</summary>
        <div className="mt-3 space-y-3">
          <Field label={`Rótulo da informação ${index + 1}`}><Input aria-label={`Rótulo da informação ${index + 1}`} maxLength={200} value={item.title ?? ''} onChange={event => editFact(item.id, { title: event.target.value })} /></Field>
          <Field label={`Valor da informação ${index + 1}`}><Input aria-label={`Valor da informação ${index + 1}`} maxLength={2000} value={item.text ?? ''} onChange={event => editFact(item.id, { text: event.target.value })} /></Field>
          <Field label={`Grupo da informação ${index + 1} (opcional)`}><Input aria-label={`Grupo da informação ${index + 1} (opcional)`} maxLength={200} placeholder="Ex.: Mesa (tampo fechado)" value={item.kicker ?? ''} onChange={event => editFact(item.id, { kicker: event.target.value })} /></Field>
          <Toggle label={`Mostrar informação ${index + 1}`} value={!item.hidden} onChange={value => editFact(item.id, { hidden: !value })} />
          <div className="flex gap-1">
            <Button type="button" variant="ghost" size="icon" className="size-8" aria-label={`Subir informação ${index + 1}`} disabled={index === 0} onClick={() => setFacts(moveById(facts, item.id, -1))}><ArrowUp size={13} /></Button>
            <Button type="button" variant="ghost" size="icon" className="size-8" aria-label={`Descer informação ${index + 1}`} disabled={index === facts.length - 1} onClick={() => setFacts(moveById(facts, item.id, 1))}><ArrowDown size={13} /></Button>
            <Button type="button" variant="ghost" size="icon" className="size-8 text-destructive" aria-label={`Excluir informação ${index + 1}`} onClick={() => setFacts(facts.filter(other => other.id !== item.id))}><Trash2 size={13} /></Button>
          </div>
        </div>
      </details>)}
      <Button type="button" variant="outline" size="sm" disabled={facts.length >= 12} onClick={() => setFacts([...facts, { id: uid(), title: '', text: '' }])}><Plus size={14} />Adicionar informação</Button>
    </Group>
  </div>;
}

function SectionEditor({ section: s, onBack, patch, upload }: { section: CustomSection; onBack: () => void; patch: (p: Partial<CustomSection>) => void; upload: Upload }) {
  const st = resolveStyle(s);
  const editorial = isEditorialSection(s);
  const setStyle = (p: Partial<CustomStyle>) => patch({ style: { ...st, ...p } });
  const layouts = TYPE_LAYOUTS[s.type];
  const hasItems = s.type !== 'highlight' && s.type !== 'image_text' && s.type !== 'before_after';
  const hasIcons = s.type === 'benefits' || s.type === 'comparison' || s.type === 'value_cards' || s.type === 'steps';
  const hasCards = s.type === 'benefits' || s.type === 'comparison' || s.type === 'value_cards' || s.type === 'steps' || s.type === 'faq' || (editorial && (!!s.editorial?.facts?.length || !!s.editorial?.media?.length));
  const layout = s.layout ?? layouts[0]?.id;
  const hasColumns = (s.type === 'benefits' && (layout === 'grid' || layout === 'cards')) || (s.type === 'gallery' && layout === 'grid') || (s.type === 'comparison' && layout !== 'columns') || ((s.type === 'value_cards' || s.type === 'steps') && layout === 'grid');
  return (
    <section className="rounded-xl border border-border bg-card p-4">
      <div className="mb-3 flex items-center gap-2">
        <Button type="button" variant="ghost" size="icon" className="size-8" aria-label="Voltar para a lista de seções" onClick={onBack}><ChevronLeft size={18} /></Button>
        <h3 className="min-w-0 flex-1 truncate text-[14px] font-extrabold">{TYPE_INFO[s.type].label}</h3>
        <Toggle label="Visível" value={!s.hidden} onChange={v => patch({ hidden: !v })} />
      </div>
      <Tabs defaultValue="content">
        <TabsList className="grid w-full grid-cols-3"><TabsTrigger value="content">Conteúdo</TabsTrigger><TabsTrigger value="style">Estilo</TabsTrigger><TabsTrigger value="advanced">Avançado</TabsTrigger></TabsList>

        <TabsContent value="content" className="space-y-4 pt-3">
          {(s.type === 'image_text' || s.type === 'faq') && <Group title="Apresentação do conteúdo">
            <Toggle label={s.type === 'faq' ? 'Respostas visíveis, sem botões' : 'Usar composição editorial'} value={editorial} onChange={value => patch({ editorial: { ...s.editorial, enabled: value } })} />
          </Group>}
          <Group title="Textos">
            <Field label={s.type === 'videos' || s.type === 'reviews' ? 'Selo acima do título (opcional)' : 'Linha acima do título (opcional)'}><Input value={s.eyebrow ?? ''} maxLength={80} placeholder={s.type === 'videos' ? 'Ex.: CONHEÇA EM VÍDEO' : 'Ex.: POR QUE ESCOLHER'} onChange={e => patch({ eyebrow: e.target.value })} /></Field>
            <Field label="Título"><Input value={s.title ?? ''} maxLength={200} placeholder="Ex.: título desta seção" onChange={e => patch({ title: e.target.value })} /></Field>
            <Field label="Continuação do título na cor de destaque (opcional)"><Input value={s.title_highlight ?? ''} maxLength={200} placeholder="Ex.: Gigante na praticidade (aparece logo após o título)" onChange={e => patch({ title_highlight: e.target.value })} /></Field>
            <Field label={s.type === 'videos' ? 'Descrição (opcional)' : 'Subtítulo'}><Input value={s.subtitle ?? ''} maxLength={400} onChange={e => patch({ subtitle: e.target.value })} /></Field>
            {!hasItems && <Field label={s.type === 'before_after' ? 'Texto abaixo da comparação (opcional)' : 'Descrição'}><Textarea value={s.text ?? ''} maxLength={3000} rows={s.type === 'before_after' ? 3 : 5} placeholder="Texto explicativo sobre o produto" onChange={e => patch({ text: e.target.value })} /></Field>}
          </Group>
          {s.type === 'benefits' && layout !== 'row' && (() => {
            const mc = benefitMobileColumns(s);
            const count = visibleItems(s).length;
            return (
              <Group title="Formato dos benefícios no celular">
                <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Formato dos benefícios no celular">
                  {([[1, 'Lista vertical', Rows3, 'Um por linha'], [2, 'Grade 2 colunas', LayoutGrid, 'Dois lado a lado']] as const).map(([v, label, Icon, hint]) => (
                    <button key={v} type="button" role="radio" aria-checked={mc === v} onClick={() => patch({ mobile_columns: v })} className={`flex min-w-0 flex-col items-center gap-1 rounded-lg border px-2 py-2.5 text-center transition-colors ${mc === v ? 'border-primary bg-primary/10 text-foreground' : 'border-border hover:bg-muted/50'}`}>
                      <Icon size={18} className={mc === v ? 'text-primary' : 'text-muted-foreground'} />
                      <span className="text-[12px] font-bold">{label}</span>
                      <span className="text-[10.5px] text-muted-foreground">{hint}</span>
                    </button>
                  ))}
                </div>
                {count > 0 && <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground"><Info size={12} className="shrink-0" />{count} benefício(s) = {mobileRows(count, mc)} linha(s) no celular. Os benefícios cadastrados não mudam.</p>}
                {mc === 2 && <GridCardsEditor section={s} patch={patch} />}
              </Group>
            );
          })()}
          {(s.type === 'highlight' || (s.type === 'image_text' && (!editorial || s.editorial?.media === undefined))) && <Group title="Imagem"><MediaField label="Imagem" kind="image" value={s.image ?? ''} onChange={v => patch({ image: v })} upload={upload} /></Group>}
          {s.type === 'image_text' && editorial && <EditorialFields section={s} patch={patch} upload={upload} />}
          {s.type === 'before_after' && (
            <Group title="Fotos reais do produto">
              <p className="text-[11.5px] text-muted-foreground">A seção só aparece na loja com as duas fotos enviadas. Use fotos reais, de preferência com o mesmo enquadramento.</p>
              <MediaField label="Foto ANTES" kind="image" value={s.image ?? ''} onChange={v => patch({ image: v })} upload={upload} />
              <MediaField label="Foto DEPOIS" kind="image" value={s.image_after ?? ''} onChange={v => patch({ image_after: v })} upload={upload} />
              <div className="grid grid-cols-2 gap-2">
                <Field label="Indicador da esquerda"><Input value={s.label_before ?? ''} maxLength={30} placeholder="Antes" onChange={e => patch({ label_before: e.target.value })} /></Field>
                <Field label="Indicador da direita"><Input value={s.label_after ?? ''} maxLength={30} placeholder="Depois" onChange={e => patch({ label_after: e.target.value })} /></Field>
              </div>
            </Group>
          )}
          {s.type === 'steps' && (
            <Group title="Numeração">
              <Field label="Texto antes do número"><Input value={s.step_label ?? ''} maxLength={30} placeholder="Etapa" onChange={e => patch({ step_label: e.target.value })} /></Field>
              <p className="text-[11.5px] text-muted-foreground">Os números são automáticos e seguem a ordem das etapas.</p>
            </Group>
          )}
          {s.type === 'value_cards' && <p className="rounded-md bg-muted px-3 py-2 text-[11.5px] text-muted-foreground">Digite apenas números e informações reais do produto (ex.: capacidade, programas, tempo de ciclo). Nada é calculado automaticamente.</p>}
          {s.type === 'comparison' && s.layout === 'columns' && (
            <Group title="Cabeçalho das colunas">
              <div className="grid grid-cols-2 gap-2">
                <Field label="Coluna 1"><Input value={s.col_label_1 ?? ''} maxLength={60} onChange={e => patch({ col_label_1: e.target.value })} /></Field>
                <Field label="Coluna 2"><Input value={s.col_label_2 ?? ''} maxLength={60} onChange={e => patch({ col_label_2: e.target.value })} /></Field>
              </div>
            </Group>
          )}
          {s.type === 'videos' && <VideoHighlightsEditor section={s} patch={patch} />}
          {hasItems && <ItemsEditor section={s} patch={patch} upload={upload} />}
        </TabsContent>

        <TabsContent value="style" className="space-y-4 pt-3">
          {s.type === 'videos' && <VideoLookEditor section={s} patch={patch} layout={layout} />}
          {s.type === 'reviews' && <ReviewsLookEditor section={s} patch={patch} />}
          <Group title="Aparência do bloco">
            <p className="text-[11.5px] text-muted-foreground">Cada bloco tem as próprias cores; mudar aqui não altera os outros blocos.</p>
            <Color label="Cor de fundo do bloco" value={st.bg} allowNone onChange={v => setStyle({ bg: v })} />
            <Color label="Cor da borda do bloco" value={st.border_color ?? ''} allowNone onChange={v => setStyle({ border_color: v })} />
            <Num label="Espessura da borda do bloco" value={st.border_width ?? 0} min={0} max={6} display={(st.border_width ?? 0) === 0 ? 'sem borda' : undefined} onChange={v => setStyle({ border_width: v })} />
            <Num label="Arredondamento do bloco" value={st.block_radius ?? st.radius + 6} min={0} max={48} onChange={v => setStyle({ block_radius: v })} />
          </Group>
          <Group title="Cores do conteúdo">
            <Color label="Cor dos títulos" value={st.title_color} onChange={v => setStyle({ title_color: v })} />
            <Color label="Cor das descrições" value={st.text_color} onChange={v => setStyle({ text_color: v })} />
            <Color label="Cor dos destaques" value={st.accent_color} onChange={v => setStyle({ accent_color: v })} />
            {hasIcons && <><Color label={s.type === 'steps' ? 'Cor dos números' : 'Cor dos ícones'} value={s.icon_color ?? st.accent_color} onChange={v => patch({ icon_color: v })} />{(s.type === 'benefits' || s.type === 'comparison') && <Color label="Fundo dos ícones" value={s.icon_bg ?? ''} allowNone onChange={v => patch({ icon_bg: v })} />}</>}
            {hasCards && <><Color label="Fundo dos cartões" value={s.card_bg ?? ''} allowNone onChange={v => patch({ card_bg: v })} /><Color label="Borda dos cartões" value={s.card_border ?? ''} allowNone onChange={v => patch({ card_border: v })} /></>}
          </Group>
          <Group title="Tipografia">
            <Button type="button" variant="outline" size="sm" onClick={() => patch({ style: { ...st, font_size_mode: 'compact', title_size: 20, text_size: 14 }, ...(editorial ? { editorial: { ...s.editorial, title_mobile: 20 } } : {}) })}>Usar tamanhos da loja</Button>
            <Choice label="Fonte da seção" value={st.font} options={[{ id: 'outfit', label: 'Outfit' }, { id: 'poppins', label: 'Poppins' }, { id: 'display', label: 'Fonte de títulos da loja' }, { id: 'body', label: 'Fonte de textos da loja' }]} onChange={v => setStyle({ font: v })} />
            <Num label={editorial ? 'Tamanho do título no computador' : 'Tamanho do título'} value={st.title_size} min={14} max={48} onChange={v => setStyle({ title_size: v, font_size_mode: 'custom' })} />
            {editorial && <Num label="Tamanho do título no celular" value={s.editorial?.title_mobile ?? st.title_size} min={14} max={48} onChange={value => patch({ editorial: { ...s.editorial, title_mobile: value }, style: { ...st, font_size_mode: 'custom' } })} />}
            <Num label="Tamanho dos textos" value={st.text_size} min={11} max={24} onChange={v => setStyle({ text_size: v, font_size_mode: 'custom' })} />
            {(s.type === 'benefits' || (s.type === 'comparison' && s.layout !== 'columns' && s.layout !== 'plans') || s.type === 'steps') && (
              <Num label={s.type === 'steps' ? 'Tamanho do título das etapas' : 'Tamanho do título dos cartões'} value={resolveItemTitleSize(s, isIntegratedBenefits(s) ? 20 : s.type === 'comparison' ? 16 : 17)} min={14} max={28} onChange={v => patch({ item_title_size: v, style: { ...st, font_size_mode: 'custom' } })} />
            )}
          </Group>
          {s.type === 'gallery' && (() => {
            const cap = resolveCaption(s, st);
            const setCap = (p: Partial<typeof cap>) => patch({ caption: { ...cap, ...p } });
            return (
              <Group title="Legendas das imagens">
                <Toggle label="Exibir títulos" value={cap.show_title} onChange={v => setCap({ show_title: v })} />
                <Toggle label="Exibir descrições" value={cap.show_text} onChange={v => setCap({ show_text: v })} />
                <Color label="Cor dos títulos" value={cap.title_color} onChange={v => setCap({ title_color: v })} />
                <Color label="Cor das descrições" value={cap.text_color} onChange={v => setCap({ text_color: v })} />
                <Choice label="Fonte dos títulos" value={cap.font} options={[{ id: 'body', label: 'Fonte de textos da loja' }, { id: 'display', label: 'Fonte de títulos da loja' }]} onChange={v => setCap({ font: v })} />
                <Num label="Tamanho dos títulos" value={cap.title_size} min={10} max={32} onChange={v => setCap({ title_size: v })} />
                <Num label="Tamanho das descrições" value={cap.text_size} min={10} max={24} onChange={v => setCap({ text_size: v })} />
                <Num label="Espaço entre imagem e legenda" value={cap.gap} min={0} max={40} onChange={v => setCap({ gap: v })} />
                <Choice label="Alinhamento das legendas" value={cap.align} options={[{ id: 'left', label: 'Esquerda' }, { id: 'center', label: 'Centro' }, { id: 'right', label: 'Direita' }]} onChange={v => setCap({ align: v })} />
              </Group>
            );
          })()}
          <Group title="Cartões e mídias">
            <Num label="Arredondamento dos cartões, fotos e vídeos" value={st.radius} min={0} max={40} onChange={v => setStyle({ radius: v })} />
          </Group>
        </TabsContent>

        <TabsContent value="advanced" className="space-y-4 pt-3">
          <Group title="Posição na página">
            <p className="text-xs text-muted-foreground">Dentro de Detalhes do produto, na ordem da lista.</p>
          </Group>
          {layouts.length > 0 && (
            <Group title="Organização">
              <Choice<CustomLayout> label="Layout" value={s.layout ?? layouts[0]!.id} options={layouts} onChange={v => patch({ layout: v })} />
              {s.type === 'videos' && <Toggle label="Textos ao lado do vídeo no computador" value={!!s.desktop_side} onChange={v => patch({ desktop_side: v })} />}
              {s.type === 'highlight' && s.layout !== 'overlay' && <Toggle label="Lado a lado no computador" value={!!s.desktop_side} onChange={v => patch({ desktop_side: v })} />}
              {hasColumns && <Num label={s.type === 'gallery' ? 'Colunas' : 'Colunas no computador (no celular, 1 por linha)'} value={s.columns ?? (s.type === 'value_cards' || s.type === 'steps' ? 3 : s.type === 'comparison' ? 1 : 2)} min={1} max={4} unit="" onChange={v => patch({ columns: v })} />}
              {(s.type === 'value_cards' || (s.type === 'steps' && layout === 'list')) && <Num label={s.type === 'steps' ? 'Tamanho dos números (01, 02…)' : 'Tamanho do número em destaque'} value={s.value_size ?? 34} min={18} max={64} onChange={v => patch({ value_size: v })} />}
              {(s.type === 'highlight' || s.type === 'image_text' || s.type === 'gallery' || s.type === 'steps') && <Choice<CustomRatio> label="Proporção das imagens" value={s.ratio ?? 'auto'} options={RATIOS.map(r => ({ id: r, label: r === 'auto' ? 'Original' : r }))} onChange={v => patch({ ratio: v })} />}
              {hasItems && s.type !== 'faq' && !isIntegratedBenefits(s) && !(s.type === 'steps' && layout === 'list') && <Num label="Espaço entre itens" value={s.gap ?? 12} min={0} max={40} onChange={v => patch({ gap: v })} />}
              {s.type === 'image_text' && editorial && <Num label="Espaço entre fotos e informações" value={s.gap ?? 12} min={0} max={40} onChange={v => patch({ gap: v })} />}
              {hasIcons && <Num label="Tamanho dos ícones" value={s.icon_size ?? 24} min={16} max={64} onChange={v => patch({ icon_size: v })} />}
            </Group>
          )}
          {s.type === 'before_after' && (
            <Group title="Comparador">
              <Choice<CustomRatio> label="Proporção das fotos" value={s.ratio ?? 'auto'} options={RATIOS.map(r => ({ id: r, label: r === 'auto' ? 'Original (foto DEPOIS)' : r }))} onChange={v => patch({ ratio: v })} />
              <Num label="Posição inicial da barra" value={s.start ?? 50} min={5} max={95} unit="%" onChange={v => patch({ start: v })} />
            </Group>
          )}
          {s.type === 'videos' && (
            <Group title="Reprodução">
              <Toggle label="Reprodução automática (sem áudio)" value={s.autoplay === true} onChange={v => patch({ autoplay: v })} />
              <Toggle label="Repetir em loop" value={s.loop !== false} onChange={v => patch({ loop: v })} />
              <Toggle label="Exibir barra de controles (progresso e volume)" value={s.controls !== false} onChange={v => patch({ controls: v })} />
              <p className="text-[11px] text-muted-foreground">Desligado: aparece só o botão de play, sem barra de progresso. Tocar no vídeo pausa e retoma.</p>
            </Group>
          )}
          <Group title="Alinhamento e espaçamento">
            <Choice label="Alinhamento" value={st.align} options={[{ id: 'left', label: 'Esquerda' }, { id: 'center', label: 'Centro' }, { id: 'right', label: 'Direita' }]} onChange={v => setStyle({ align: v })} />
            <Num label="Espaço entre o título e o conteúdo" value={s.heading_gap ?? 24} min={0} max={64} onChange={v => patch({ heading_gap: v })} />
            <Num label="Espaçamento interno do bloco" value={st.padding} min={0} max={64} onChange={v => setStyle({ padding: v })} />
            <Num label="Espaçamento externo superior" value={st.spacing_top} min={0} max={120} onChange={v => setStyle({ spacing_top: v })} />
            <Num label="Espaçamento externo inferior" value={st.spacing_bottom} min={0} max={120} onChange={v => setStyle({ spacing_bottom: v })} />
            <Num label="Largura máxima do conteúdo" value={st.max_width ?? 0} min={0} max={1200} step={20} display={st.max_width ? `${st.max_width}px` : 'toda a largura'} onChange={v => setStyle({ max_width: v === 0 ? 0 : Math.max(320, v) })} />
          </Group>
        </TabsContent>
      </Tabs>
    </section>
  );
}

/** Selo, destaques curtos e acabamento do vídeo (só "Vídeos demonstrativos"). */
function useVideoCard(s: CustomSection, patch: (p: Partial<CustomSection>) => void) {
  const v = resolveVideoCard(s);
  const set = (p: Partial<VideoCard>) => patch({ video_card: { ...(s.video_card ?? {}), ...p } });
  return { v, set };
}

function VideoHighlightsEditor({ section: s, patch }: { section: CustomSection; patch: (p: Partial<CustomSection>) => void }) {
  const { v, set } = useVideoCard(s, patch);
  const list = v.highlights;
  const setList = (highlights: VideoHighlight[]) => set({ highlights });
  const upd = (id: string, p: Partial<VideoHighlight>) => setList(list.map(h => (h.id === id ? { ...h, ...p } : h)));
  return (
    <Group title={`Destaques (${list.length}/${MAX_VIDEO_HIGHLIGHTS})`}>
      <p className="text-[11.5px] text-muted-foreground">Frases curtas com check, entre os textos e o vídeo. Opcional: sem destaques, a seção mostra só os textos e o vídeo.</p>
      {list.map((h, i) => (
        <div key={h.id} className={`flex items-center gap-1 ${h.hidden ? 'opacity-60' : ''}`}>
          <Input aria-label={`Destaque ${i + 1}`} value={h.text} maxLength={80} placeholder="Ex.: 5 modos de lavagem" className="h-8 min-w-0 flex-1 text-xs" onChange={e => upd(h.id, { text: e.target.value })} />
          <Button type="button" variant="ghost" size="icon" className="size-7 shrink-0" aria-label="Mover para cima" disabled={i === 0} onClick={() => setList(moveById(list, h.id, -1))}><ArrowUp size={12} /></Button>
          <Button type="button" variant="ghost" size="icon" className="size-7 shrink-0" aria-label="Mover para baixo" disabled={i === list.length - 1} onClick={() => setList(moveById(list, h.id, 1))}><ArrowDown size={12} /></Button>
          <Button type="button" variant="ghost" size="icon" className="size-7 shrink-0" aria-label={h.hidden ? 'Exibir destaque' : 'Ocultar destaque'} onClick={() => upd(h.id, { hidden: !h.hidden })}>{h.hidden ? <EyeOff size={12} /> : <Eye size={12} />}</Button>
          <Button type="button" variant="ghost" size="icon" className="size-7 shrink-0 text-destructive" aria-label="Excluir destaque" onClick={() => setList(list.filter(x => x.id !== h.id))}><Trash2 size={12} /></Button>
        </div>
      ))}
      <Button type="button" variant="outline" size="sm" className="w-full" disabled={list.length >= MAX_VIDEO_HIGHLIGHTS} onClick={() => setList([...list, { id: uid(), text: '' }])}><Plus size={14} />Adicionar destaque</Button>
    </Group>
  );
}

function VideoLookEditor({ section: s, patch, layout }: { section: CustomSection; patch: (p: Partial<CustomSection>) => void; layout: CustomLayout | undefined }) {
  const { v, set } = useVideoCard(s, patch);
  const st = resolveStyle(s);
  const hasBg = !!st.bg || (st.border_width ?? 0) > 0;
  return (
    <>
      <Group title="Visual da seção de vídeo">
        <p className="text-[11.5px] text-muted-foreground">Aplica fundo vinho, selo rosa, destaques com check e vídeo com borda branca. Textos, vídeos e destaques não mudam. Fica só no rascunho.</p>
        <Button type="button" variant="outline" size="sm" className="h-auto w-full whitespace-normal py-2 text-xs" onClick={() => patch(applyVideoPremiumLook(s))}>Aplicar visual premium de vídeo</Button>
        <Toggle label="Fundo em largura total" value={v.full_bleed} onChange={x => set({ full_bleed: x })} />
        <p className="text-[11px] text-muted-foreground">{v.full_bleed ? 'Ligado: no celular, o fundo vai até as bordas da tela, sem faixas brancas. Textos e vídeo mantêm o espaço interno. No computador, o bloco ocupa a largura da coluna.' : 'Desligado: fundo dentro de um card, com margens laterais e cantos arredondados.'}</p>
        {v.full_bleed && !hasBg && <p className="rounded-md bg-muted px-2.5 py-1.5 text-[11px] text-muted-foreground">Escolha uma cor de fundo do bloco para ver o efeito.</p>}
      </Group>
      <Group title="Tamanho do vídeo">
        {(layout ?? 'stack') === 'stack' ? <>
          <Toggle label="Ajustar tamanho manualmente" value={v.size != null} onChange={x => patch({ video_card: { ...(s.video_card ?? {}), size: x ? VIDEO_SIZE_DEFAULT : undefined } })} />
          {v.size != null
            ? <Num label="Largura do vídeo" value={v.size} min={30} max={100} unit="%" onChange={x => set({ size: x })} />
            : <p className="text-[11px] text-muted-foreground">Automático: vídeo vertical com até 360 px de largura, horizontal em toda a largura.</p>}
        </> : <p className="text-[11px] text-muted-foreground">O ajuste de tamanho vale para o layout “Um abaixo do outro” (Avançado › Organização).</p>}
      </Group>
      <Group title="Vídeo">
        <Color label="Cor do botão de play" value={v.play_color} allowNone onChange={x => set({ play_color: x })} />
        <Color label="Cor da borda do vídeo" value={v.video_border_color} allowNone onChange={x => set({ video_border_color: x })} />
        <Num label="Espessura da borda do vídeo" value={v.video_border_width} min={0} max={6} display={v.video_border_width === 0 ? 'sem borda' : undefined} onChange={x => set({ video_border_width: x })} />
      </Group>
      <Group title="Selo e destaques">
        <Color label="Fundo do selo" value={v.badge_bg} allowNone onChange={x => set({ badge_bg: x })} />
        {v.badge_bg ? <Color label="Cor do texto do selo" value={v.badge_color} onChange={x => set({ badge_color: x })} /> : <p className="text-[11px] text-muted-foreground">Sem fundo, o selo aparece como uma linha de texto na cor dos destaques.</p>}
        <Color label="Fundo dos destaques" value={v.hl_bg} allowNone onChange={x => set({ hl_bg: x })} />
        <Color label="Borda dos destaques" value={v.hl_border} allowNone onChange={x => set({ hl_border: x })} />
        <Color label="Cor do check" value={v.hl_icon} onChange={x => set({ hl_icon: x })} />
        <Color label="Cor do texto dos destaques" value={v.hl_text} onChange={x => set({ hl_text: x })} />
      </Group>
    </>
  );
}

const ITEM_NAMES: Record<CustomSectionType, string> = { highlight: '', image_text: '', before_after: '', benefits: 'Benefício', comparison: 'Diferencial', gallery: 'Imagem', videos: 'Vídeo', faq: 'Pergunta', value_cards: 'Argumento', steps: 'Etapa', reviews: 'Avaliação', service_locator: '' };

function VideoPlaybackFields({ item, autoplay, loop, onChange }: { item: CustomItem; autoplay: boolean; loop: boolean; onChange: (value: VideoPlayback) => void }) {
  const value = item.video_playback;
  const [duration, setDuration] = useState<number>();
  useEffect(() => setDuration(undefined), [item.url]);
  const update = (changes: Partial<VideoPlayback>) => onChange({ ...value, ...changes });
  const parsed = videoPlaybackSchema.safeParse(value ?? {});
  const startOutside = duration !== undefined && (value?.start ?? 0) >= duration;
  const error = !parsed.success ? parsed.error.issues[0]?.message : startOutside ? 'O início precisa ser menor que a duração do vídeo.' : '';
  const range = videoClipBounds(value, duration);
  const speed = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 }).format(range.rate);
  return <div className="min-w-0 space-y-3 border-t border-border pt-3" role="group" aria-label="Ajustes de reprodução do vídeo">
    <p className="text-xs font-semibold">Trecho e reprodução</p>
    <Toggle label="Manter vídeo sem áudio" value={value?.muted ?? autoplay} onChange={muted => update({ muted })} />
    <Choice label="Velocidade de reprodução" value={String(value?.rate ?? 1)} options={[
      { id: '0.5', label: '0,5×' }, { id: '0.75', label: '0,75×' }, { id: '1', label: 'Normal (1×)' },
      { id: '1.25', label: '1,25×' }, { id: '1.5', label: '1,5×' }, { id: '2', label: '2×' },
      { id: '3', label: '3×' }, { id: '4', label: '4×' },
    ]} onChange={rate => update({ rate: Number(rate) })} />
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <Field label="Começar em (segundos)"><Input type="number" inputMode="decimal" min={0} max={duration ?? MAX_VIDEO_SECONDS} step="0.1" placeholder="0" value={value?.start ?? ''} onChange={event => update({ start: event.target.value === '' ? undefined : Number(event.target.value) })} /></Field>
      <Field label="Terminar em (segundos)"><Input type="number" inputMode="decimal" min={0} max={duration ?? MAX_VIDEO_SECONDS} step="0.1" placeholder="Final do vídeo" value={value?.end ?? ''} onChange={event => update({ end: event.target.value === '' ? undefined : Number(event.target.value) })} /></Field>
    </div>
    <p className="text-[11px] leading-relaxed text-muted-foreground">Informe os tempos do vídeo original. Deixe o fim vazio para reproduzir até o final. O arquivo enviado permanece intacto.</p>
    {error ? <p role="alert" className="text-xs text-destructive">{error}</p> : <p aria-live="polite" className="rounded-md bg-muted px-3 py-2 text-xs leading-relaxed">
      {range.end === undefined ? `A partir de ${formatVideoSeconds(range.start)}, até o final, em ${speed}×.` : `De ${formatVideoSeconds(range.start)} a ${formatVideoSeconds(range.end)}, em ${speed}×: ${formatVideoSeconds(range.seconds ?? 0)} de demonstração.`}
    </p>}
    {autoplay && value?.muted === false && <p className="text-[11px] text-muted-foreground">A reprodução automática começa sem áudio; o som pode ser ativado no player.</p>}
    {item.url && <div className="space-y-1.5">
      <p className="text-xs font-medium">Prévia do trecho</p>
      <ProductDemoVideo key={item.url} src={item.url} playback={parsed.success ? parsed.data : { muted: true }} poster={item.thumb || undefined} controls playsInline loop={loop} muted={value?.muted ?? autoplay} preload="metadata" className="max-h-56 w-full rounded-lg bg-black object-contain"
        onLoadedMetadata={event => { const seconds = event.currentTarget.duration; if (Number.isFinite(seconds) && seconds > 0) setDuration(seconds); }} />
      {duration !== undefined && <p className="text-[11px] text-muted-foreground">Duração original: {formatVideoSeconds(duration)}.</p>}
    </div>}
  </div>;
}

function ItemsEditor({ section: s, patch, upload }: { section: CustomSection; patch: (p: Partial<CustomSection>) => void; upload: Upload }) {
  const items = s.items ?? [];
  const [open, setOpen] = useState<string | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const setItems = (next: CustomItem[]) => patch({ items: next });
  const upd = (id: string, p: Partial<CustomItem>) => setItems(items.map(i => (i.id === id ? { ...i, ...p } : i)));
  const name = ITEM_NAMES[s.type];
  const cap = s.type === 'reviews' ? MAX_REVIEWS : MAX_ITEMS;
  const addOne = () => { if (items.length >= cap) { toast.error(`Máximo de ${cap} itens.`); return; } const it = newItem(s.type); setItems([...items, it]); setOpen(it.id); };
  const onDragEnd = (e: DragEndEvent) => { if (e.over && e.active.id !== e.over.id) setItems(reorderById(items, String(e.active.id), String(e.over.id))); };
  const label = (it: CustomItem, i: number) => s.type === 'reviews' ? `${it.name?.trim() || `Avaliação ${i + 1}`} · ${it.media_type === 'video' ? 'Vídeo' : 'Imagem'}` : s.type === 'steps' ? `${i + 1}. ${it.title?.trim() || 'Etapa sem título'}` : it.title?.trim() || (s.type === 'gallery' || s.type === 'videos' ? `${name} ${i + 1}` : `${name} sem título`);

  const addImages = async (files: FileList | null) => {
    if (!files?.length) return;
    let acc = [...items];
    for (const f of Array.from(files).slice(0, MAX_ITEMS - items.length)) {
      await upload(f, url => { acc = [...acc, { id: uid(), url, title: '' }]; });
    }
    setItems(acc);
  };

  return (
    <Group title={s.type === 'reviews' ? `Avaliações (${items.length}/${MAX_REVIEWS})` : `${name === 'Pergunta' ? 'Perguntas' : name === 'Imagem' ? 'Imagens' : name === 'Diferencial' ? 'Diferenciais' : `${name}s`} (${items.length})`}>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={items.map(i => i.id)} strategy={verticalListSortingStrategy}>
          <div className="space-y-1.5">
            {items.map((it, i) => {
              const ItIcon = s.type === 'benefits' || s.type === 'comparison' || (s.type === 'value_cards' && it.icon) ? infoIcon(it.icon ?? '') : null;
              return (
                <SortableRow key={it.id} id={it.id}>{handle => (
                  <div className={`rounded-md border border-border bg-card ${it.hidden ? 'opacity-60' : ''}`}>
                    <div className="flex items-center gap-1 py-1 pr-1">
                      {handle}
                      <button type="button" className="flex min-w-0 flex-1 items-center gap-1.5 text-left text-xs" onClick={() => setOpen(open === it.id ? null : it.id)}>
                        {ItIcon && <ItIcon size={15} strokeWidth={INFO_ICON_STROKE} className="shrink-0" />}
                        {(s.type === 'gallery' || (s.type === 'reviews' && it.media_type !== 'video')) && it.url && <img src={it.url} alt="" className="size-7 shrink-0 rounded object-cover" />}
                        <span className="truncate">{label(it, i)}</span>
                        <ChevronDown size={13} className={`ml-auto shrink-0 transition-transform ${open === it.id ? 'rotate-180' : ''}`} />
                      </button>
                      <Button type="button" variant="ghost" size="icon" className="size-7 shrink-0" aria-label="Mover para cima" disabled={i === 0} onClick={() => setItems(moveById(items, it.id, -1))}><ArrowUp size={12} /></Button>
                      <Button type="button" variant="ghost" size="icon" className="size-7 shrink-0" aria-label="Mover para baixo" disabled={i === items.length - 1} onClick={() => setItems(moveById(items, it.id, 1))}><ArrowDown size={12} /></Button>
                      <Button type="button" variant="ghost" size="icon" className="size-7 shrink-0" aria-label={it.hidden ? 'Exibir item' : 'Ocultar item'} onClick={() => upd(it.id, { hidden: !it.hidden })}>{it.hidden ? <EyeOff size={12} /> : <Eye size={12} />}</Button>
                      <Button type="button" variant="ghost" size="icon" className="size-7 shrink-0 text-destructive" aria-label="Excluir item" onClick={() => setItems(items.filter(x => x.id !== it.id))}><Trash2 size={12} /></Button>
                    </div>
                    {open === it.id && (
                      <div className="space-y-3 border-t border-border p-3">
                        {s.type === 'benefits' && <>
                          <IconPicker value={it.icon ?? ''} onChange={v => upd(it.id, { icon: v })} />
                          <Field label="Título"><Input value={it.title ?? ''} maxLength={200} onChange={e => upd(it.id, { title: e.target.value })} /></Field>
                          <Field label="Descrição curta (opcional)"><Textarea rows={2} value={it.text ?? ''} maxLength={2000} onChange={e => upd(it.id, { text: e.target.value })} /></Field>
                        </>}
                        {s.type === 'comparison' && s.layout === 'plans' && <>
                          <Field label="Rótulo pequeno (opcional)"><Input value={it.kicker ?? ''} maxLength={200} placeholder="Ex.: COMPACTA" onChange={e => upd(it.id, { kicker: e.target.value })} /></Field>
                          <Field label="Destaque do cartão"><Input value={it.title ?? ''} maxLength={200} placeholder="Ex.: 1,2 kg" onChange={e => upd(it.id, { title: e.target.value })} /></Field>
                          <Field label="Características (uma por linha)"><Textarea rows={4} value={it.text ?? ''} maxLength={2000} placeholder={'Ex.:\n5 programas de lavagem\nCiclo de até 15 minutos'} onChange={e => upd(it.id, { text: e.target.value })} /></Field>
                        </>}
                        {s.type === 'comparison' && s.layout !== 'plans' && <>
                          <IconPicker value={it.icon ?? ''} onChange={v => upd(it.id, { icon: v })} />
                          <Field label={s.layout === 'columns' ? 'Coluna 1' : 'Título'}><Input value={it.title ?? ''} maxLength={200} onChange={e => upd(it.id, { title: e.target.value })} /></Field>
                          <Field label={s.layout === 'columns' ? 'Coluna 2' : 'Descrição (opcional)'}><Textarea rows={2} value={it.text ?? ''} maxLength={2000} onChange={e => upd(it.id, { text: e.target.value })} /></Field>
                        </>}
                        {s.type === 'value_cards' && <>
                          <Field label="Texto introdutório (opcional)"><Input value={it.kicker ?? ''} maxLength={200} placeholder="Ex.: Capacidade" onChange={e => upd(it.id, { kicker: e.target.value })} /></Field>
                          <Field label="Número ou informação em destaque"><Input value={it.title ?? ''} maxLength={200} placeholder="Ex.: 1,2 kg" onChange={e => upd(it.id, { title: e.target.value })} /></Field>
                          <Field label="Descrição complementar (opcional)"><Textarea rows={2} value={it.text ?? ''} maxLength={2000} placeholder="Ex.: Para pequenas cargas." onChange={e => upd(it.id, { text: e.target.value })} /></Field>
                          <IconPicker optional value={it.icon ?? ''} onChange={v => upd(it.id, { icon: v })} />
                          <Color label="Cor de fundo do cartão" value={it.bg ?? ''} allowNone onChange={v => upd(it.id, { bg: v })} />
                          <Color label="Cor do texto do cartão" value={it.color ?? ''} allowNone onChange={v => upd(it.id, { color: v })} />
                        </>}
                        {s.type === 'steps' && <>
                          <Field label="Título da etapa"><Input value={it.title ?? ''} maxLength={200} placeholder="Ex.: Prepare as peças" onChange={e => upd(it.id, { title: e.target.value })} /></Field>
                          <Field label="Descrição (opcional)"><Textarea rows={3} value={it.text ?? ''} maxLength={2000} placeholder="Siga o manual do produto" onChange={e => upd(it.id, { text: e.target.value })} /></Field>
                          <IconPicker optional value={it.icon ?? ''} onChange={v => upd(it.id, { icon: v })} />
                          <p className="text-[11px] text-muted-foreground">Com ícone, ele aparece no lugar do número no círculo.</p>
                          <MediaField label="Imagem (opcional)" kind="image" value={it.url ?? ''} onChange={v => upd(it.id, { url: v })} upload={upload} />
                          <MediaField label="Vídeo (opcional)" kind="video" value={it.video ?? ''} onChange={v => upd(it.id, { video: v })} upload={upload} />
                          {it.video && <Choice label="Formato do vídeo" value={it.orientation ?? 'horizontal'} options={[{ id: 'horizontal', label: 'Horizontal (16:9)' }, { id: 'vertical', label: 'Vertical (9:16)' }]} onChange={v => upd(it.id, { orientation: v })} />}
                        </>}
                        {s.type === 'reviews' && <>
                          <Field label="Nome do cliente"><Input value={it.name ?? ''} maxLength={80} placeholder="Nome real do cliente" onChange={e => upd(it.id, it.purchase_verified ? { name: e.target.value, purchase_verified: false } : { name: e.target.value })} /></Field>
                          <Field label="Título da avaliação (opcional)"><Input value={it.title ?? ''} maxLength={200} onChange={e => upd(it.id, { title: e.target.value })} /></Field>
                          <Field label="Depoimento"><Textarea rows={4} value={it.text ?? ''} maxLength={2000} onChange={e => upd(it.id, { text: e.target.value })} /></Field>
                          <Field label="Nota">
                            <div className="flex gap-1">{[1, 2, 3, 4, 5].map(n => <button key={n} type="button" aria-label={`${n} estrela${n > 1 ? 's' : ''}`} onClick={() => upd(it.id, { rating: n })}><Star size={22} className="text-amber-500" fill={n <= (it.rating ?? 5) ? 'currentColor' : 'none'} /></button>)}</div>
                          </Field>
                          <Field label="Data (opcional)"><Input value={it.date ?? ''} maxLength={40} placeholder="Ex.: 10/11/2026" onChange={e => upd(it.id, { date: e.target.value })} /></Field>
                          <Choice label="Mídia" value={it.media_type ?? 'image'} options={[{ id: 'image', label: 'Imagem' }, { id: 'video', label: 'Vídeo' }]} onChange={v => upd(it.id, { media_type: v, url: '', thumb: '' })} />
                          {(it.media_type ?? 'image') === 'image'
                            ? <MediaField label="Foto (JPG, PNG ou WebP)" kind="image" value={it.url ?? ''} onChange={v => upd(it.id, { url: v })} upload={upload} />
                            : <>
                              <MediaField label="Vídeo" kind="video" value={it.url ?? ''} onChange={v => upd(it.id, { url: v })} upload={upload} />
                              <MediaField label="Miniatura do vídeo (opcional)" kind="image" value={it.thumb ?? ''} onChange={v => upd(it.id, { thumb: v })} upload={upload} />
                              <Choice label="Formato do vídeo" value={it.orientation ?? 'vertical'} options={[{ id: 'vertical', label: 'Vertical (Stories)' }, { id: 'horizontal', label: 'Horizontal (16:9)' }]} onChange={v => upd(it.id, { orientation: v })} />
                            </>}
                          <ReviewPurchaseBox item={it} others={items.filter(o => o.id !== it.id)} onChange={p => upd(it.id, p)} />
                        </>}
                        {s.type === 'faq' && <>
                          <Field label="Pergunta"><Input placeholder="Escreva a pergunta" value={it.title ?? ''} maxLength={200} onChange={e => upd(it.id, { title: e.target.value })} /></Field>
                          <Field label="Resposta"><Textarea placeholder="Escreva a resposta" rows={4} value={it.text ?? ''} maxLength={2000} onChange={e => upd(it.id, { text: e.target.value })} /></Field>
                        </>}
                        {s.type === 'gallery' && <>
                          <MediaField label="Imagem" kind="image" value={it.url ?? ''} onChange={v => upd(it.id, { url: v })} upload={upload} />
                          <Field label="Título da imagem (opcional)"><Input value={it.title ?? ''} maxLength={200} placeholder="Ex.: Design compacto" onChange={e => upd(it.id, { title: e.target.value })} /></Field>
                          <Field label="Descrição da imagem (opcional)"><Textarea rows={2} value={it.text ?? ''} maxLength={2000} placeholder="Ex.: Praticidade em pequenos espaços." onChange={e => upd(it.id, { text: e.target.value })} /></Field>
                        </>}
                        {s.type === 'videos' && <>
                          <MediaField label="Vídeo" kind="video" value={it.url ?? ''} onChange={v => upd(it.id, { url: v })} upload={upload} hidePreview />
                          <MediaField label="Miniatura (opcional)" kind="image" value={it.thumb ?? ''} onChange={v => upd(it.id, { thumb: v })} upload={upload} />
                          <Choice label="Formato" value={it.orientation ?? 'vertical'} options={[{ id: 'vertical', label: 'Vertical (9:16)' }, { id: 'horizontal', label: 'Horizontal (16:9)' }]} onChange={v => upd(it.id, { orientation: v })} />
                          <Field label="Legenda (opcional)"><Input value={it.title ?? ''} maxLength={200} onChange={e => upd(it.id, { title: e.target.value })} /></Field>
                          <VideoPlaybackFields item={it} autoplay={s.autoplay === true} loop={s.loop !== false} onChange={video_playback => upd(it.id, { video_playback })} />
                        </>}
                      </div>
                    )}
                  </div>
                )}</SortableRow>
              );
            })}
          </div>
        </SortableContext>
      </DndContext>
      <div className="flex gap-2">
        <Button type="button" variant="outline" size="sm" className="flex-1" onClick={addOne} disabled={items.length >= MAX_ITEMS}><Plus size={14} />Adicionar {name.toLowerCase()}</Button>
        {s.type === 'gallery' && <label className="inline-flex h-9 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md border border-input px-3 text-xs font-medium hover:bg-accent"><Upload size={14} />Enviar várias<input type="file" hidden multiple accept={IMAGE_ACCEPT} onChange={e => { const f = e.target.files; void addImages(f).finally(() => { e.target.value = ''; }); }} /></label>}
      </div>
    </Group>
  );
}

/** Prévia ao vivo: a mesma prévia autenticada do Editor Visual, com o produto real e o rascunho atual. */
function PreviewColumn({ bridge, productSlug }: { bridge: CustomPageBridge; productSlug: string }) {
  const [device, setDevice] = useState<'mobile' | 'desktop'>('mobile');
  const frame = useRef<HTMLIFrameElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [width, setWidth] = useState(360);
  const send = () => frame.current?.contentWindow?.postMessage({ type: 'theme-editor:update', state: { store: bridge.draftStore, pageId: 'product', productSlug, device, selected: '' } }, window.location.origin);
  useEffect(() => {
    const onMsg = (e: MessageEvent) => { if (e.origin === window.location.origin && e.source === frame.current?.contentWindow && e.data?.type === 'theme-editor:ready') { setReady(true); send(); } };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  });
  useEffect(() => { if (ready) send(); }, [ready, bridge.draftStore, productSlug, device]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => e && setWidth(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const frameW = device === 'mobile' ? 390 : 1280;
  const scale = Math.min(1, width / frameW);
  const viewH = 680;
  return (
    <aside className="space-y-3 lg:sticky lg:top-16">
      <section className="rounded-xl border border-border bg-card p-3">
        <div className="mb-2 flex items-center gap-2">
          <h3 className="flex-1 text-[13px] font-extrabold">Pré-visualização</h3>
          <div className="flex rounded-md border border-border p-0.5">
            <Button type="button" variant={device === 'mobile' ? 'secondary' : 'ghost'} size="icon" className="size-7" aria-label="Prévia no celular" onClick={() => setDevice('mobile')}><Smartphone size={14} /></Button>
            <Button type="button" variant={device === 'desktop' ? 'secondary' : 'ghost'} size="icon" className="size-7" aria-label="Prévia no computador" onClick={() => setDevice('desktop')}><Monitor size={14} /></Button>
          </div>
        </div>
        <div ref={box} className="relative w-full overflow-hidden rounded-lg border border-border bg-muted" style={{ height: viewH }}>
          <iframe ref={frame} title="Prévia da página do produto" src="/theme-preview" className="absolute left-0 top-0 origin-top-left border-0 bg-card" style={{ width: frameW, height: viewH / scale, transform: `scale(${scale})` }} />
          {!ready && <div className="absolute inset-0 grid place-items-center"><Loader2 className="animate-spin text-muted-foreground" /></div>}
        </div>
        <Button type="button" variant="outline" className="mt-3 w-full" onClick={() => bridge.onPreviewInEditor(productSlug)}><Eye size={15} />Pré-visualizar página</Button>
      </section>
      <section className="rounded-xl border border-border bg-card p-3 text-[11.5px] text-muted-foreground">
        <p><b className="text-foreground">{bridge.dirty ? 'Rascunho' : 'Tudo publicado'}</b>{bridge.dirty && bridge.savedAt ? ` · salvo neste navegador às ${new Date(bridge.savedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : ''}</p>
        <p className="mt-1">As seções desta aba ficam no rascunho do Editor Visual e só aparecem na loja depois de publicar. O botão “Salvar” do topo grava apenas o cadastro do produto.</p>
        <Button type="button" className="mt-3 w-full" disabled={!bridge.dirty || bridge.publishing} onClick={bridge.onPublish}>{bridge.publishing && <Loader2 size={14} className="animate-spin" />}Publicar</Button>
        <p className="mt-1.5 text-[11px]">Publica todas as alterações pendentes do Editor Visual, como o botão Publicar do editor.</p>
      </section>
    </aside>
  );
}

function CustomerBadgeText({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const problem = value.trim() ? customerBadgeTextProblem(value) : null;
  return (
    <Field label="Texto do selo">
      <Input value={value} maxLength={40} placeholder={CUSTOMER_BADGE_TEXT} onChange={e => onChange(e.target.value)} className="h-9 text-xs" />
      {problem ? <p className="mt-1 text-[11px] text-destructive">{problem} Enquanto isso, a loja mostra "{CUSTOMER_BADGE_TEXT}".</p> : <p className="mt-1 text-[11px] text-muted-foreground">Até 40 letras. Vazio = "{CUSTOMER_BADGE_TEXT}".</p>}
    </Field>
  );
}

function ReviewsLookEditor({ section: s, patch }: { section: CustomSection; patch: (p: Partial<CustomSection>) => void }) {
  const r = resolveReviewsLook(s);
  const set = (p: Partial<typeof r>) => patch({ reviews_look: { ...(s.reviews_look ?? {}), ...p } });
  const layout = s.layout ?? 'carousel';
  return (
    <>
      <Group title="Layout de exibição">
        <Choice label="Formato" value={layout === 'list' ? 'list' : 'carousel'} options={[{ id: 'carousel', label: 'Carrossel (rolagem lateral)' }, { id: 'list', label: 'Lista vertical (uma abaixo da outra)' }]} onChange={v => patch({ layout: v })} />
        {layout !== 'list' && <Toggle label="Indicadores de posição (bolinhas)" value={r.dots} onChange={v => set({ dots: v })} />}
        <Toggle label="Fundo em largura total" value={r.full_bleed} onChange={v => set({ full_bleed: v })} />
        <p className="text-[11px] text-muted-foreground">Funciona com uma cor de fundo no bloco: no celular o fundo vai até as bordas da tela.</p>
      </Group>
      <Group title="Exibição compacta das avaliações">
        <Toggle label="Exibição compacta" value={r.compact} onChange={v => set({ compact: v })} />
        <p className="text-[11px] text-muted-foreground">Cards na altura do próprio conteúdo, fotos e vídeos no mesmo tamanho e nome logo abaixo do depoimento. Desligada, volta ao formato anterior com o texto completo.</p>
        {r.compact && <>
          <Choice label="Proporção das fotos e vídeos" value={r.media_ratio} options={[{ id: '1/1', label: 'Quadrada (1:1)' }, { id: '4/5', label: 'Vertical (4:5)' }, { id: '3/4', label: 'Vertical alta (3:4)' }, { id: '4/3', label: 'Horizontal (4:3)' }]} onChange={v => set({ media_ratio: v })} />
          <Toggle label='Resumir depoimentos longos ("Ler mais")' value={r.read_more} onChange={v => set({ read_more: v })} />
          {r.read_more && <Num label="Linhas visíveis do depoimento" value={r.text_lines} min={2} max={10} onChange={v => set({ text_lines: v })} />}
          <Num label="Distância entre os elementos" value={r.item_gap} min={2} max={16} onChange={v => set({ item_gap: v })} />
        </>}
      </Group>
      <Group title="Cards das avaliações">
        <Color label="Cor do card" value={r.card_bg} onChange={v => set({ card_bg: v })} />
        <Color label="Cor da borda" value={r.border_color} allowNone onChange={v => set({ border_color: v })} />
        <Num label="Espessura da borda" value={r.border_width} min={0} max={4} display={r.border_width === 0 ? 'sem borda' : undefined} onChange={v => set({ border_width: v })} />
        <Num label="Arredondamento dos cantos" value={r.radius} min={0} max={32} onChange={v => set({ radius: v })} />
        <Num label="Espaço entre os cards" value={r.gap} min={0} max={32} onChange={v => set({ gap: v })} />
        <Num label="Espaço interno" value={r.padding} min={8} max={32} onChange={v => set({ padding: v })} />
      </Group>
      <Group title="Cores das avaliações">
        <Color label="Cor do nome do cliente" value={r.name_color} onChange={v => set({ name_color: v })} />
        <Color label="Cor das estrelas" value={r.star_color} onChange={v => set({ star_color: v })} />
        <Color label="Cor das setas e bolinhas" value={r.arrow_color} onChange={v => set({ arrow_color: v })} />
        <Color label="Fundo do selo superior" value={r.badge_bg} allowNone onChange={v => set({ badge_bg: v })} />
        <Color label="Texto do selo superior" value={r.badge_color} onChange={v => set({ badge_color: v })} />
      </Group>
      <Group title={`Selo "${VERIFIED_BADGE_TEXT}"`}>
        <Toggle label='Selo "Avaliação de cliente" visível na loja' value={r.customer_badge} onChange={v => set({ customer_badge: v })} />
        {r.customer_badge && <CustomerBadgeText value={r.customer_badge_text} onChange={v => set({ customer_badge_text: v })} />}
        <p className="text-[11px] text-muted-foreground">Mostra para os clientes, em todas as avaliações, o selo lilás com o seu texto. Avaliações com compra confirmada continuam mostrando "Comprador verificado".</p>
        <Toggle label="Mostrar selo na prévia" value={r.preview_badge} onChange={v => set({ preview_badge: v })} />
        <p className="text-[11px] text-muted-foreground">Liga o selo em todas as avaliações só aqui no editor, para você ver como fica. Na loja, ele aparece apenas nas avaliações com compra confirmada.</p>
        <Color label="Cor de fundo do selo" value={r.verified_bg} allowNone onChange={v => set({ verified_bg: v })} />
        <Color label="Cor do ícone" value={r.verified_icon_color} onChange={v => set({ verified_icon_color: v })} />
        <Color label="Cor do texto" value={r.verified_color} onChange={v => set({ verified_color: v })} />
        <Num label="Tamanho da fonte" value={r.verified_size} min={10} max={16} onChange={v => set({ verified_size: v })} />
        <Num label="Tamanho do ícone" value={r.verified_icon_size} min={10} max={22} onChange={v => set({ verified_icon_size: v })} />
        <Num label="Arredondamento" value={r.verified_radius} min={0} max={30} onChange={v => set({ verified_radius: v })} />
        <Num label="Espaçamento interno" value={r.verified_padding} min={4} max={16} onChange={v => set({ verified_padding: v })} />
        <Button type="button" variant="outline" size="sm" className="w-full" onClick={() => set({ verified_bg: VERIFIED_BADGE_DEFAULTS.bg, verified_icon_color: VERIFIED_BADGE_DEFAULTS.icon, verified_color: VERIFIED_BADGE_DEFAULTS.text, verified_size: 13, verified_icon_size: 15, verified_radius: 30, verified_padding: 10 })}>Restaurar visual lilás padrão</Button>
      </Group>
    </>
  );
}

const PURCHASE_REASONS: Record<Exclude<ReviewPurchaseResult, 'ok'>, string> = {
  not_found: 'Pedido não encontrado nesta loja.',
  other_store: 'Este pedido não pertence a esta loja.',
  other_product: 'Este pedido é de outro produto.',
  not_paid: 'Este pedido ainda não tem pagamento confirmado.',
  name_mismatch: 'O primeiro nome do cliente do pedido é diferente do nome desta avaliação.',
};

/** "Selo de compra verificada": o selo depende de um pedido pago real conferido pelo sistema. */
function ReviewPurchaseBox({ item: it, others, onChange }: { item: CustomItem; others: CustomItem[]; onChange: (p: Partial<CustomItem>) => void }) {
  const scope = useContext(ReviewScope);
  const verify = useServerFn(verifyReviewPurchase);
  const [order, setOrder] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const source = it.source ?? 'store';
  const verified = reviewVerified(it);

  const run = async () => {
    if (!scope || busy) return;
    if (!order.trim()) { setError('Digite o número do pedido.'); return; }
    if (!it.name?.trim()) { setError('Preencha o nome do cliente antes de verificar.'); return; }
    setBusy(true); setError(null);
    try {
      const r = await verify({ data: { store_id: scope.storeId, product_id: scope.productId, order_number: order, name: it.name } });
      if (!r.ok) { setError(r.reason === 'ok' ? 'Não foi possível verificar o pedido.' : PURCHASE_REASONS[r.reason]); return; }
      if (others.some(o => o.purchase_verified && o.purchase_order_id === r.order_id)) { setError('Este pedido já comprova outra avaliação desta seção.'); return; }
      onChange({ purchase_order_id: r.order_id, purchase_verified: true });
      setOrder('');
      toast.success('Compra confirmada. O selo já aparece na prévia.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível verificar o pedido.');
    } finally { setBusy(false); }
  };

  return (
    <div className="space-y-2.5 rounded-lg border border-primary/25 bg-primary/5 p-3">
      <div className="flex items-start gap-2">
        <ShieldCheck size={18} className="mt-0.5 shrink-0 text-primary" />
        <div>
          <p className="text-[12.5px] font-bold">Selo de compra verificada</p>
          <p className="text-[11px] text-muted-foreground">O selo "{VERIFIED_BADGE_TEXT}" só aparece quando esta avaliação estiver ligada a um pedido pago deste produto, nesta loja.</p>
        </div>
      </div>
      <Choice label="Origem da avaliação" value={source} options={[{ id: 'store', label: 'Cliente desta loja' }, { id: 'shopee', label: 'Shopee' }]} onChange={v => onChange(v === 'shopee' ? { source: v, purchase_verified: false } : { source: v })} />
      {source === 'shopee' ? (
        <p className="rounded-md bg-muted px-3 py-2 text-[11px] text-muted-foreground">A avaliação mostra "Avaliação publicada na Shopee" e fica sem o selo: a compra na Shopee não pode ser confirmada por esta loja.</p>
      ) : verified ? (
        <div className="flex items-center justify-between gap-2 rounded-md border border-border bg-background px-3 py-2">
          <span className="flex min-w-0 items-center gap-1.5 text-[12px] font-semibold text-primary"><ShieldCheck size={15} className="shrink-0" />Compra confirmada por pedido pago</span>
          <Button type="button" variant="ghost" size="sm" className="h-7 shrink-0 px-2 text-[11.5px]" onClick={() => onChange({ purchase_verified: false })}>Remover selo</Button>
        </div>
      ) : (
        <>
          <p className="text-[11.5px] font-semibold text-muted-foreground">Situação: sem compra confirmada (selo oculto)</p>
          <Field label="Número do pedido do cliente">
            <div className="flex gap-2">
              <Input value={order} maxLength={40} placeholder="Ex.: 104523" onChange={e => { setOrder(e.target.value); setError(null); }} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); void run(); } }} />
              <Button type="button" size="sm" className="h-9 shrink-0" disabled={busy || !scope} onClick={() => void run()}>{busy ? <Loader2 size={14} className="animate-spin" /> : 'Verificar'}</Button>
            </div>
          </Field>
          {error && <p role="alert" className="text-[11.5px] font-medium text-destructive">{error}</p>}
          <p className="text-[11px] text-muted-foreground">O sistema confere se o pedido está pago, é deste produto e se o primeiro nome do cliente é o mesmo da avaliação. Ao publicar, tudo é conferido de novo.</p>
        </>
      )}
    </div>
  );
}
