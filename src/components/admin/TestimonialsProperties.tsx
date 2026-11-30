import { HexColorInput } from '@/components/admin/HexColorInput';
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ChevronDown, ChevronLeft, Eye, EyeOff, GripVertical, ImagePlus, Info, List, Loader2, MessageCircleMore, Palette, Pencil, Plus, Search, SlidersHorizontal, Star, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { reorderIds, type HomeSection } from '@/lib/home-sections';
import { DEFAULT_TESTIMONIALS, MAX_TESTIMONIALS, TESTIMONIAL_INTERVALS, customerInitials, reviewKey, type TestimonialItem, type Testimonials } from '@/lib/testimonials';
import type { PickerProduct } from './FeaturedProductsProperties';

export type ReviewProduct = { id: string; title: string; active?: boolean | null; reviews: { name: string; rating: number; date?: string; text: string; hidden?: boolean; avatar?: string | null }[] };
type Upload = (apply: (url: string) => void, file?: File) => Promise<void>;

function Field({ label, children }: { label: string; children: ReactNode }) { return <label className="block space-y-2 text-xs font-medium"><span>{label}</span>{children}</label>; }
function NumberField({ label, value, min = 0, max = 80, step = 1, change }: { label: string; value: number; min?: number; max?: number; step?: number; change: (v: number) => void }) { return <Field label={`${label} · ${value}`}><Slider aria-label={label} value={[value]} min={min} max={max} step={step} onValueChange={v => change(v[0] ?? value)} /></Field>; }
function ColorField({ label, value, change }: { label: string; value: string; change: (v: string) => void }) { return <Field label={label}><div className="flex gap-2"><input type="color" aria-label={label} value={value} onChange={e => change(e.target.value)} className="size-9 shrink-0 cursor-pointer rounded border border-input bg-background" /><HexColorInput label={label} value={value} onChange={change} className="h-9 flex-1" /></div></Field>; }
function Toggle({ label, hint, value, change }: { label: string; hint?: string | undefined; value: boolean; change: (v: boolean) => void }) { return <div className="flex items-center justify-between gap-3 text-xs"><span><span className="block font-medium">{label}</span>{hint && <span className="block text-[11px] text-muted-foreground">{hint}</span>}</span><Switch aria-label={label} checked={value} onCheckedChange={change} /></div>; }
function Choice({ label, value, options, change }: { label: string; value: string; options: [string, string][]; change: (v: string) => void }) { return <Field label={label}><Select value={value} onValueChange={change}><SelectTrigger aria-label={label}><SelectValue /></SelectTrigger><SelectContent>{options.map(([id, text]) => <SelectItem key={id} value={id}>{text}</SelectItem>)}</SelectContent></Select></Field>; }
function Group({ title, open: initial = false, children }: { title: string; open?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(initial);
  return <div className="rounded-md border border-border"><button type="button" className="flex w-full items-center justify-between px-3 py-3 text-left text-xs font-semibold" aria-expanded={open} onClick={() => setOpen(!open)}>{title}<ChevronDown size={14} className={`transition-transform ${open ? 'rotate-180' : ''}`} /></button>{open && <div className="space-y-4 border-t border-border p-3">{children}</div>}</div>;
}
function Stars({ value, size = 12 }: { value: number; size?: number }) { return <span className="inline-flex gap-0.5 text-sn-star" aria-label={`Nota ${value} de 5`}>{[1, 2, 3, 4, 5].map(n => <Star key={n} size={size} className={n <= value ? 'fill-current' : 'opacity-30'} />)}</span>; }

function SortableItem({ id, children }: { id: string; children: ReactNode }) {
  const s = useSortable({ id });
  return <div ref={s.setNodeRef} style={{ transform: CSS.Transform.toString(s.transform), transition: s.transition }} className={`flex min-w-0 items-center gap-1 rounded-md border border-border bg-background pr-1 ${s.isDragging ? 'relative z-10 shadow-md' : ''}`}>
    <Button variant="ghost" size="icon" className="size-8 shrink-0 touch-none" aria-label="Mover depoimento" title="Arrastar para reorganizar" {...s.attributes} {...s.listeners}><GripVertical size={13} /></Button>{children}
  </div>;
}

/** Propriedades da seção "Depoimentos (Avaliações)"; tudo vale apenas para esta instância. */
export function TestimonialsProperties({ section, patch, onDelete, products, reviewProducts, upload }: { section: HomeSection; patch: (values: Partial<HomeSection>) => void; onDelete: () => void; products: PickerProduct[]; reviewProducts: ReviewProduct[]; upload?: Upload | undefined }) {
  const t: Testimonials = { ...DEFAULT_TESTIMONIALS, ...section.testimonials };
  const [editing, setEditing] = useState(''), [picking, setPicking] = useState(false);
  function set(values: Partial<Testimonials>) { patch({ testimonials: { ...t, ...values } }); }
  function setItem(id: string, values: Partial<TestimonialItem>) { set({ items: t.items.map(i => (i.id === id ? { ...i, ...values } : i)) }); }
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  function onDragEnd(e: DragEndEvent) { if (!e.over || e.active.id === e.over.id) return; const order = reorderIds(t.items.map(i => i.id), String(e.active.id), String(e.over.id)); set({ items: order.flatMap(id => t.items.filter(i => i.id === id)) }); }
  const sourceReview = (item: TestimonialItem) => item.source === 'review' ? reviewProducts.find(p => p.id === item.product_id)?.reviews.find(r => !r.hidden && reviewKey(r) === item.review_key) : undefined;
  const full = t.items.length >= MAX_TESTIMONIALS;
  const current = t.items.find(i => i.id === editing);

  if (current) return <TestimonialEditor key={current.id} item={current} review={sourceReview(current)} productTitle={(current.product_id && (products.find(p => p.id === current.product_id)?.title ?? reviewProducts.find(p => p.id === current.product_id)?.title)) || ''} products={products} upload={upload} change={v => setItem(current.id, v)} remove={() => { set({ items: t.items.filter(i => i.id !== current.id) }); setEditing(''); }} back={() => setEditing('')} globalInitials={t.show_initials} />;
  if (picking) return <ReviewPicker reviewProducts={reviewProducts} items={t.items} full={full} add={item => set({ items: [...t.items, item] })} back={() => setPicking(false)} />;

  return <div className="space-y-4">
    <div className="flex items-start justify-between gap-2">
      <div className="flex items-center gap-2"><span className="grid size-8 place-items-center rounded-md bg-secondary"><MessageCircleMore size={15} /></span><div><p className="text-[11px] text-muted-foreground">Configurações da seção</p><h3 className="text-sm font-semibold leading-tight">Depoimentos (Avaliações)</h3></div></div>
      <Button variant="ghost" size="icon" className="size-7 text-destructive" aria-label="Excluir seção" title="Excluir seção" onClick={onDelete}><Trash2 size={14} /></Button>
    </div>
    <Tabs defaultValue="content">
      <TabsList className="grid h-auto w-full grid-cols-3">
        <TabsTrigger value="content" className="gap-1 px-1 text-xs"><Pencil size={13} />Conteúdo</TabsTrigger>
        <TabsTrigger value="style" className="gap-1 px-1 text-xs"><Palette size={13} />Estilo</TabsTrigger>
        <TabsTrigger value="advanced" className="gap-1 px-1 text-xs"><SlidersHorizontal size={13} />Avançado</TabsTrigger>
      </TabsList>

      <TabsContent value="content" className="mt-4 space-y-5">
        <Toggle label="Exibir seção" value={section.enabled} change={enabled => patch({ enabled })} />
        <div className="space-y-4">
          <h4 className="text-xs font-semibold">Conteúdo da seção</h4>
          <Field label="Título"><Input aria-label="Título" maxLength={160} value={section.title} onChange={e => patch({ title: e.target.value })} /></Field>
          <Field label="Subtítulo (opcional)"><Input aria-label="Subtítulo (opcional)" maxLength={1000} placeholder="Ex.: Avaliações reais de quem já comprou" value={section.subtitle} onChange={e => patch({ subtitle: e.target.value })} /></Field>
          <Toggle label="Exibir título" value={section.show_title} change={show_title => patch({ show_title })} />
          <Toggle label="Exibir subtítulo" value={section.show_subtitle} change={show_subtitle => patch({ show_subtitle })} />
        </div>

        <div className="space-y-3 border-t border-border pt-4">
          <div className="flex items-center justify-between"><h4 className="text-xs font-semibold">Depoimentos cadastrados</h4><span className="text-[11px] text-muted-foreground">{t.items.length}/{MAX_TESTIMONIALS}</span></div>
          {!t.items.length && <div className="flex gap-2 rounded-md border border-dashed border-border bg-secondary/40 p-3 text-[11px] leading-relaxed text-muted-foreground"><Info size={14} className="mt-0.5 shrink-0" /><p>Nenhum depoimento ainda. Adicione um depoimento real ou selecione avaliações já cadastradas nos produtos. Sem depoimentos, a seção não aparece para os clientes.</p></div>}
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
            <SortableContext items={t.items.map(i => i.id)} strategy={verticalListSortingStrategy}>
              <div className="space-y-1.5">{t.items.map(item => {
                const review = sourceReview(item);
                const name = item.source === 'manual' ? item.name?.trim() || 'Sem nome' : review?.name || 'Avaliação removida do produto';
                const rating = item.source === 'manual' ? item.rating : Math.round(Number(review?.rating));
                const incomplete = item.source === 'manual' ? !item.name?.trim() || !item.text?.trim() || !item.rating : !review;
                return <SortableItem key={item.id} id={item.id}>
                  <button type="button" className="flex min-w-0 flex-1 items-center gap-2 py-2 text-left" onClick={() => setEditing(item.id)} aria-label={`Editar depoimento de ${name}`}>
                    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">{customerInitials(name) || '?'}</span>
                    <span className="min-w-0"><span className={`block truncate text-xs font-medium ${item.hidden ? 'text-muted-foreground line-through' : ''}`}>{name}</span><span className="flex items-center gap-1 text-[10px] text-muted-foreground">{rating ? <Stars value={rating} size={10} /> : null}{item.source === 'review' ? 'Avaliação do produto' : 'Manual'}{incomplete && <span className="text-destructive">· incompleto</span>}</span></span>
                  </button>
                  <Button variant="ghost" size="icon" className="size-7 shrink-0" aria-label={item.hidden ? `Exibir depoimento de ${name}` : `Ocultar depoimento de ${name}`} title={item.hidden ? 'Exibir' : 'Ocultar'} onClick={() => setItem(item.id, { hidden: !item.hidden })}>{item.hidden ? <EyeOff size={13} /> : <Eye size={13} />}</Button>
                  <Button variant="ghost" size="icon" className="size-7 shrink-0 text-destructive" aria-label={`Remover depoimento de ${name} da seção`} title="Remover da seção" onClick={() => set({ items: t.items.filter(i => i.id !== item.id) })}><Trash2 size={13} /></Button>
                </SortableItem>;
              })}</div>
            </SortableContext>
          </DndContext>
          <Button className="w-full" disabled={full} onClick={() => { const id = crypto.randomUUID(); set({ items: [...t.items, { id, source: 'manual', hidden: false, name: '', text: '', show_initials: true }] }); setEditing(id); }}><Plus size={14} />Adicionar depoimento</Button>
          <Button variant="outline" className="w-full" disabled={full} onClick={() => setPicking(true)}><Search size={14} />Selecionar avaliações existentes</Button>
        </div>

        <div className="space-y-4 border-t border-border pt-4">
          <h4 className="text-xs font-semibold">Exibição dos depoimentos</h4>
          <div className="grid grid-cols-2 gap-2">
            {([['carousel', 'Carrossel'], ['list', 'Lista vertical']] as const).map(([id, label]) => <Button key={id} type="button" variant={t.display === id ? 'secondary' : 'outline'} aria-pressed={t.display === id} className={`h-auto flex-col gap-1 py-3 text-xs ${t.display === id ? 'ring-2 ring-primary' : ''}`} onClick={() => set({ display: id })}>{id === 'carousel' ? <span className="flex gap-1"><span className="size-1.5 rounded-full bg-primary" /><span className="size-1.5 rounded-full bg-primary" /><span className="size-1.5 rounded-full bg-primary/40" /></span> : <List size={16} />}{label}</Button>)}
          </div>
          <Toggle label="Mostrar estrelas" hint="Usa a nota real de cada depoimento." value={t.show_stars} change={show_stars => set({ show_stars })} />
          <Toggle label="Mostrar iniciais do cliente (ex.: M.S)" value={t.show_initials} change={show_initials => set({ show_initials })} />
          <Toggle label="Mostrar produto relacionado" value={t.show_product} change={show_product => set({ show_product })} />
          <Choice label="Quantidade por exibição (mobile)" value={String(t.per_view_mobile)} options={[['1', '1 depoimento'], ['2', '2 depoimentos']]} change={v => set({ per_view_mobile: Number(v) })} />
          {t.display === 'carousel' && <>
            <Toggle label="Navegação (bolinhas)" value={t.dots} change={dots => set({ dots })} />
            <Toggle label="Autoplay (troca automática)" hint="Pausa quando o cliente toca ou passa o mouse." value={t.autoplay} change={autoplay => set({ autoplay })} />
            {t.autoplay && <Choice label="Intervalo do autoplay" value={String(t.interval)} options={TESTIMONIAL_INTERVALS.map(ms => [String(ms), `${ms / 1000} segundos`] as [string, string])} change={v => set({ interval: Number(v) })} />}
          </>}
        </div>
      </TabsContent>

      <TabsContent value="style" className="mt-4 space-y-3">
        <Group title="Cores" open>
          <ColorField label="Fundo da seção" value={section.section_bg || '#f6f0fc'} change={section_bg => patch({ section_bg })} />
          <ColorField label="Fundo dos cartões" value={t.card_bg ?? '#ffffff'} change={card_bg => set({ card_bg })} />
          <ColorField label="Título principal" value={section.title_color || '#1d1530'} change={title_color => patch({ title_color })} />
          <ColorField label="Destaque e detalhes decorativos" value={t.accent ?? '#6a2bb8'} change={accent => set({ accent })} />
          <ColorField label="Subtítulo" value={section.subtitle_color || '#5b5368'} change={subtitle_color => patch({ subtitle_color })} />
          <ColorField label="Texto dos depoimentos" value={t.text_color ?? '#4a4458'} change={text_color => set({ text_color })} />
          <ColorField label="Nomes dos clientes" value={t.name_color ?? '#1d1530'} change={name_color => set({ name_color })} />
          <ColorField label="Iniciais" value={t.initials_color ?? '#ffffff'} change={initials_color => set({ initials_color })} />
          <ColorField label="Círculos" value={t.circle_color ?? '#7b4bb3'} change={circle_color => set({ circle_color })} />
          <ColorField label="Estrelas" value={t.star_color ?? '#f5b301'} change={star_color => set({ star_color })} />
          <ColorField label="Bolinha ativa" value={t.dot_active ?? '#6a2bb8'} change={dot_active => set({ dot_active })} />
          <ColorField label="Bolinhas inativas" value={t.dot_inactive ?? '#d9c8f0'} change={dot_inactive => set({ dot_inactive })} />
        </Group>
        <Group title="Tipografia">
          <Choice label="Fonte do título" value={t.title_font} options={[['heading', 'Fonte dos títulos da loja'], ['body', 'Fonte dos textos da loja']]} change={v => set({ title_font: v as Testimonials['title_font'] })} />
          <NumberField label="Tamanho do título" value={section.title_size} min={12} max={64} change={title_size => patch({ title_size })} />
          <Choice label="Peso do título" value={String(t.title_weight)} options={[['400', 'Normal'], ['600', 'Seminegrito'], ['700', 'Negrito'], ['800', 'Extra negrito'], ['900', 'Black']]} change={v => set({ title_weight: Number(v) })} />
          <Toggle label="Destacar a última palavra" hint="Ex.: “clientes” em roxo com sublinhado." value={t.highlight_last_word} change={highlight_last_word => set({ highlight_last_word })} />
          <Toggle label="Ícone decorativo acima do título" value={t.show_icon} change={show_icon => set({ show_icon })} />
          <NumberField label="Tamanho do subtítulo" value={section.subtitle_size} min={10} max={32} change={subtitle_size => patch({ subtitle_size })} />
          <Choice label="Alinhamento" value={section.align} options={[['left', 'Esquerda'], ['center', 'Centro'], ['right', 'Direita']]} change={v => patch({ align: v as HomeSection['align'] })} />
          <NumberField label="Tamanho do texto dos depoimentos" value={t.text_size} min={12} max={22} change={text_size => set({ text_size })} />
        </Group>
        <Group title="Cartões, bordas e sombras">
          <NumberField label="Arredondamento dos cartões" value={t.card_radius} max={40} change={card_radius => set({ card_radius })} />
          <NumberField label="Espessura da borda" value={t.border_width} max={4} change={border_width => set({ border_width })} />
          {t.border_width > 0 && <ColorField label="Cor da borda" value={t.border_color ?? '#efe8f7'} change={border_color => set({ border_color })} />}
          <Choice label="Sombra" value={t.shadow} options={[['none', 'Nenhuma'], ['small', 'Suave'], ['medium', 'Média']]} change={v => set({ shadow: v as Testimonials['shadow'] })} />
        </Group>
        <Group title="Estrelas">
          <NumberField label="Tamanho das estrelas" value={t.star_size} min={10} max={32} change={star_size => set({ star_size })} />
          <NumberField label="Espaço entre estrelas" value={t.star_gap} max={12} change={star_gap => set({ star_gap })} />
        </Group>
        <Group title="Indicadores (bolinhas)">
          <NumberField label="Tamanho das bolinhas" value={t.dot_size} min={6} max={16} change={dot_size => set({ dot_size })} />
          <NumberField label="Espaço entre bolinhas" value={t.dot_gap} min={4} max={20} change={dot_gap => set({ dot_gap })} />
        </Group>
      </TabsContent>

      <TabsContent value="advanced" className="mt-4 space-y-3">
        <Group title="Espaçamento" open>
          <NumberField label="Espaçamento superior" value={t.padding_top} max={120} change={padding_top => set({ padding_top })} />
          <NumberField label="Espaçamento inferior" value={t.padding_bottom} max={120} change={padding_bottom => set({ padding_bottom })} />
          <NumberField label="Entre título e subtítulo" value={section.heading_gap} max={80} change={heading_gap => patch({ heading_gap })} />
          <NumberField label="Entre título e cartões" value={section.content_gap} max={100} change={content_gap => patch({ content_gap })} />
          <NumberField label="Entre depoimentos" value={t.card_gap} max={48} change={card_gap => set({ card_gap })} />
          <NumberField label="Espaçamento interno dos cartões" value={t.card_padding} min={8} max={48} change={card_padding => set({ card_padding })} />
          <NumberField label="Largura máxima da seção" value={t.max_width} min={320} max={1400} step={10} change={max_width => set({ max_width })} />
          <NumberField label="Altura mínima dos cartões" value={t.card_min_height} max={480} step={4} change={card_min_height => set({ card_min_height })} />
        </Group>
        <Group title="Responsividade" open>
          <Choice label="Cartões por linha no computador" value={String(t.per_view_desktop)} options={[['1', '1 cartão'], ['2', '2 cartões'], ['3', '3 cartões'], ['4', '4 cartões']]} change={v => set({ per_view_desktop: Number(v) })} />
          <p className="text-[11px] text-muted-foreground">No celular, use “Quantidade por exibição” na aba Conteúdo. Os cartões nunca passam da largura da tela.</p>
        </Group>
      </TabsContent>
    </Tabs>
  </div>;
}

function TestimonialEditor({ item, review, productTitle, products, upload, change, remove, back, globalInitials }: { item: TestimonialItem; review?: ReviewProduct['reviews'][number] | undefined; productTitle: string; products: PickerProduct[]; upload?: Upload | undefined; change: (v: Partial<TestimonialItem>) => void; remove: () => void; back: () => void; globalInitials: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const manual = item.source === 'manual';
  return <div className="space-y-4">
    <Button variant="ghost" className="px-0 text-xs" onClick={back}><ChevronLeft size={14} />Voltar aos depoimentos</Button>
    <div className="flex items-center justify-between gap-2"><h3 className="text-sm font-semibold">{manual ? 'Depoimento' : 'Avaliação do produto'}</h3><Button variant="ghost" size="sm" className="text-destructive" onClick={remove}><Trash2 size={14} />Remover da seção</Button></div>
    <Toggle label="Exibir este depoimento" value={!item.hidden} change={v => change({ hidden: !v })} />
    {manual ? <>
      <Field label="Nome do cliente"><Input aria-label="Nome do cliente" maxLength={80} value={item.name ?? ''} onChange={e => change({ name: e.target.value })} /></Field>
      <Field label="Texto do depoimento"><Textarea aria-label="Texto do depoimento" maxLength={1200} rows={5} value={item.text ?? ''} onChange={e => change({ text: e.target.value })} /></Field>
      <Field label="Nota"><div className="flex gap-1" role="radiogroup" aria-label="Nota">{[1, 2, 3, 4, 5].map(n => <button key={n} type="button" role="radio" aria-checked={item.rating === n} aria-label={`${n} estrela${n > 1 ? 's' : ''}`} onClick={() => change({ rating: n })} className="rounded p-0.5 text-sn-star"><Star size={24} className={item.rating && n <= item.rating ? 'fill-current' : 'opacity-30'} /></button>)}</div>{!item.rating && <span className="block text-[11px] text-muted-foreground">Escolha a nota real do cliente.</span>}</Field>
      <Field label="Imagem do cliente (opcional)">
        <div className="flex items-center gap-2">
          {item.image ? <img src={item.image} alt="" className="size-12 rounded-full object-cover" /> : <span className="grid size-12 place-items-center rounded-full bg-secondary text-muted-foreground"><ImagePlus size={18} /></span>}
          {upload && <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => input.current?.click()}>{busy ? <Loader2 size={14} className="animate-spin" /> : null}{item.image ? 'Trocar' : 'Enviar foto'}</Button>}
          {item.image && <Button type="button" variant="ghost" size="sm" className="text-destructive" onClick={() => change({ image: undefined })}>Remover</Button>}
          <input ref={input} type="file" hidden accept="image/jpeg,image/png,image/webp,image/gif" aria-label="Imagem do cliente" onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; if (!file || !upload) return; setBusy(true); void upload(url => change({ image: url }), file).finally(() => setBusy(false)); }} />
        </div>
        <span className="block text-[11px] text-muted-foreground">Use somente fotos autorizadas pelo cliente. A foto substitui as iniciais.</span>
      </Field>
      <Toggle label="Exibir iniciais" hint={globalInitials ? undefined : 'As iniciais estão desligadas para toda a seção.'} value={item.show_initials} change={show_initials => change({ show_initials })} />
      <Choice label="Produto relacionado (opcional)" value={item.product_id || 'none'} options={[['none', 'Nenhum'], ...products.map(p => [p.id, p.title] as [string, string])]} change={v => change({ product_id: v === 'none' ? undefined : v })} />
      {(!item.name?.trim() || !item.text?.trim() || !item.rating) && <p className="text-[11px] text-destructive">Preencha nome, texto e nota para o depoimento aparecer.</p>}
    </> : <>
      {review ? <div className="space-y-2 rounded-md border border-border bg-secondary/40 p-3 text-xs">
        <div className="flex items-center justify-between gap-2"><span className="font-semibold">{review.name}</span><Stars value={Math.round(Number(review.rating))} /></div>
        <p className="whitespace-pre-line text-muted-foreground">{review.text}</p>
        {productTitle && <p className="text-[11px] text-muted-foreground">Produto: {productTitle}</p>}
      </div> : <p className="rounded-md border border-dashed border-border p-3 text-[11px] text-destructive">A avaliação original foi alterada ou removida do produto. Ela não aparece na loja; remova-a da seção ou selecione outra.</p>}
      <p className="text-[11px] text-muted-foreground">O texto, o nome e a nota vêm da avaliação do produto e não são alterados aqui. Para corrigir, edite a avaliação na página do produto.</p>
      <Toggle label="Exibir iniciais" value={item.show_initials} change={show_initials => change({ show_initials })} />
      {review?.avatar && <Toggle label="Usar a foto da avaliação" hint="Use somente se o cliente autorizou." value={!!item.use_review_photo} change={use_review_photo => change({ use_review_photo })} />}
    </>}
  </div>;
}

function ReviewPicker({ reviewProducts, items, full, add, back }: { reviewProducts: ReviewProduct[]; items: TestimonialItem[]; full: boolean; add: (item: TestimonialItem) => void; back: () => void }) {
  const withReviews = useMemo(() => reviewProducts.map(p => ({ ...p, reviews: p.reviews.filter(r => !r.hidden && r.name?.trim() && r.text?.trim()) })).filter(p => p.reviews.length), [reviewProducts]);
  const [productId, setProductId] = useState(withReviews[0]?.id ?? ''), [query, setQuery] = useState(''), [limit, setLimit] = useState(30);
  const product = withReviews.find(p => p.id === productId);
  const q = query.trim().toLocaleLowerCase('pt-BR');
  const list = (product?.reviews ?? []).filter(r => !q || `${r.name} ${r.text}`.toLocaleLowerCase('pt-BR').includes(q));
  const added = new Set(items.filter(i => i.source === 'review').map(i => `${i.product_id}:${i.review_key}`));
  return <div className="space-y-4">
    <Button variant="ghost" className="px-0 text-xs" onClick={back}><ChevronLeft size={14} />Voltar aos depoimentos</Button>
    <h3 className="text-sm font-semibold">Selecionar avaliações existentes</h3>
    <p className="text-[11px] text-muted-foreground">As avaliações continuam guardadas no produto. Aqui você só escolhe quais aparecem na Página inicial — nada é copiado nem alterado.</p>
    {!withReviews.length ? <div className="rounded-md border border-dashed border-border bg-secondary/40 p-3 text-[11px] leading-relaxed text-muted-foreground">Esta loja ainda não tem avaliações visíveis nos produtos. Cadastre ou importe avaliações (CSV) na página de cada produto, ou volte e use “Adicionar depoimento”.</div> : <>
      <Choice label="Produto" value={productId} options={withReviews.map(p => [p.id, `${p.title} (${p.reviews.length})${p.active === false ? ' · inativo' : ''}`] as [string, string])} change={v => { setProductId(v); setLimit(30); }} />
      {product?.active === false && <p className="text-[11px] text-muted-foreground">Produto inativo: as avaliações dele só aparecem na loja quando o produto estiver ativo.</p>}
      <Input aria-label="Pesquisar avaliações" placeholder="Pesquisar por nome ou texto" value={query} onChange={e => setQuery(e.target.value)} />
      <div className="space-y-2">{list.slice(0, limit).map((r, i) => {
        const key = reviewKey(r), isAdded = added.has(`${productId}:${key}`), rating = Math.round(Number(r.rating));
        return <div key={`${key}-${i}`} className="space-y-1.5 rounded-md border border-border p-2.5 text-xs">
          <div className="flex items-center justify-between gap-2"><span className="truncate font-semibold">{r.name}</span>{rating >= 1 && <Stars value={rating} size={11} />}</div>
          <p className="line-clamp-3 text-[11px] text-muted-foreground">{r.text}</p>
          <Button size="sm" variant={isAdded ? 'secondary' : 'outline'} className="h-7 w-full text-[11px]" disabled={isAdded || full || !(rating >= 1 && rating <= 5)} onClick={() => add({ id: crypto.randomUUID(), source: 'review', hidden: false, product_id: productId, review_key: key, show_initials: true })}>{isAdded ? 'Já está na seção' : !(rating >= 1 && rating <= 5) ? 'Sem nota válida' : <><Plus size={12} />Adicionar à seção</>}</Button>
        </div>;
      })}</div>
      {list.length > limit && <Button variant="ghost" className="w-full text-xs" onClick={() => setLimit(limit + 30)}>Mostrar mais ({list.length - limit})</Button>}
      {!list.length && <p className="text-[11px] text-muted-foreground">Nenhuma avaliação encontrada.</p>}
    </>}
  </div>;
}
