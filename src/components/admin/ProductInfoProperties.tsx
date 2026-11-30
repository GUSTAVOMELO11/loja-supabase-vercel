import { HexColorInput } from '@/components/admin/HexColorInput';
import { useState, type ReactNode } from 'react';
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ArrowDown, ArrowUp, ChevronLeft, Copy, Eye, EyeOff, GripVertical, Info, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { HomeSettings, StoreSettings } from '@/lib/product-types';
import { BenefitIcon } from '@/components/sn/BenefitIcon';
import {
  applyInfoCardModel, INFO_PREMIUM_DEFAULTS, purchaseIconStyle, resolveInfoCardLook, resolveInfoTabCardLook, type InfoIconStyle,
  INFO_ICON_STROKE, INFO_SOURCES, INFO_SOURCE_LABELS, INFO_SWATCHES, createProductInfo, duplicateById, infoIcon, infoIconChoices, moveById,
  newInfoCard, newInfoItem, reorderById, resolveInfoStyles, type InfoAccordionStyle, type InfoCard, type InfoCardStyle, type InfoItem, type InfoLayout, type InfoSource, type ProductInfoConfig,
} from '@/lib/product-info';

const MAX_CARDS = 12, MAX_ITEMS = 20;
const HEX = /^#[0-9a-f]{6}$/i;

function Group({ title, children }: { title: string; children: ReactNode }) {
  return <section className="space-y-4 border-t border-border pt-4 first:border-t-0 first:pt-0"><h3 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{title}</h3>{children}</section>;
}
function Num({ label, value, min, max, unit = 'px', onChange }: { label: string; value: number; min: number; max: number; unit?: string; onChange: (v: number) => void }) {
  return <label className="block space-y-2 text-xs font-medium"><span>{`${label} · ${value}${unit}`}</span><Slider aria-label={label} value={[value]} min={min} max={max} step={1} onValueChange={v => onChange(v[0] ?? value)} /></label>;
}
function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return <div className="flex items-center justify-between gap-2 text-xs"><span>{label}</span><Switch aria-label={label} checked={value} onCheckedChange={onChange} /></div>;
}
function Color({ label, value, onChange, swatches = false }: { label: string; value: string; onChange: (v: string) => void; swatches?: boolean }) {
  return <div className="space-y-2 text-xs font-medium"><span>{label}</span>
    <div className="flex gap-2">
      <input type="color" aria-label={label} value={value} onChange={e => onChange(e.target.value)} className="size-8 shrink-0 cursor-pointer rounded border border-input bg-background" />
      <HexColorInput label={label} value={value} onChange={onChange} className="flex-1" />
    </div>
    {swatches && <div className="flex flex-wrap gap-1.5">{INFO_SWATCHES.map(c => <button key={c} type="button" aria-label={`Usar cor ${c}`} title={c} onClick={() => onChange(c)} className={`size-6 rounded-full border ${value.toLowerCase() === c ? 'ring-2 ring-ring ring-offset-1' : 'border-border'}`} style={{ background: c }} />)}</div>}
  </div>;
}
function IconPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false), [q, setQ] = useState('');
  const Current = infoIcon(value);
  const list = infoIconChoices().filter(i => i.label.toLocaleLowerCase('pt-BR').includes(q.toLocaleLowerCase('pt-BR')));
  return <div className="space-y-2 text-xs font-medium"><span>Ícone</span>
    <Button type="button" variant="outline" className="w-full justify-start gap-2" onClick={() => setOpen(!open)}><Current size={18} strokeWidth={INFO_ICON_STROKE} />{open ? 'Fechar ícones' : 'Trocar ícone'}</Button>
    {open && <>
      <Input aria-label="Pesquisar ícones" placeholder="Pesquisar ícones" value={q} onChange={e => setQ(e.target.value)} />
      <div className="grid max-h-64 grid-cols-4 gap-1.5 overflow-y-auto">{list.map(({ id, label, Icon }) => <Button key={id} type="button" variant={value === id ? 'default' : 'outline'} aria-label={label} title={label} aria-pressed={value === id} className="h-auto min-w-0 flex-col gap-1 px-1 py-2" onClick={() => { onChange(id); setOpen(false); }}><Icon size={20} strokeWidth={INFO_ICON_STROKE} /><span className="w-full truncate text-[10px]">{label}</span></Button>)}</div>
    </>}
  </div>;
}

const ICON_STYLE_OPTIONS: Array<{ id: InfoIconStyle; label: string }> = [
  { id: 'match', label: 'Igual a Compra e pagamento' }, { id: 'line', label: 'Simples' }, { id: 'minimal', label: 'Minimalista' }, { id: '3d', label: '3D realista' },
];
const ICON_STYLE_NAMES = { line: 'Simples', minimal: 'Minimalista', '3d': '3D realista' } as const;

type Entry = { id: string; title: string; enabled: boolean; icon: string };
function SortableEntry({ entry, index, total, onEdit, onToggle, onDuplicate, onMove, onDelete, canDuplicate }: { entry: Entry; index: number; total: number; onEdit: () => void; onToggle: () => void; onDuplicate: () => void; onMove: (o: number) => void; onDelete: () => void; canDuplicate: boolean }) {
  const s = useSortable({ id: entry.id });
  const Icon = infoIcon(entry.icon);
  return <div ref={s.setNodeRef} style={{ transform: CSS.Transform.toString(s.transform), transition: s.transition }} className={`flex min-w-0 items-center gap-0.5 rounded-md border border-border bg-card py-1 pr-1 ${s.isDragging ? 'relative z-10 shadow-md' : ''}`}>
    <Button variant="ghost" size="icon" className="size-7 shrink-0 touch-none" aria-label={`Arrastar ${entry.title}`} title="Arraste para reordenar" {...s.attributes} {...s.listeners}><GripVertical size={13} /></Button>
    <button type="button" onClick={onEdit} className={`flex min-w-0 flex-1 items-center gap-1.5 text-left text-xs ${entry.enabled ? '' : 'opacity-50'}`}><Icon size={15} strokeWidth={INFO_ICON_STROKE} className="shrink-0" /><span className="truncate">{entry.title || 'Sem título'}</span></button>
    <Button variant="ghost" size="icon" className="size-6 shrink-0" aria-label={`Editar ${entry.title}`} title="Editar" onClick={onEdit}><Pencil size={12} /></Button>
    <Button variant="ghost" size="icon" className="size-6 shrink-0" aria-label={entry.enabled ? `Ocultar ${entry.title}` : `Exibir ${entry.title}`} title={entry.enabled ? 'Ocultar' : 'Exibir'} onClick={onToggle}>{entry.enabled ? <Eye size={12} /> : <EyeOff size={12} />}</Button>
    <Button variant="ghost" size="icon" className="size-6 shrink-0" aria-label={`Duplicar ${entry.title}`} title="Duplicar" disabled={!canDuplicate} onClick={onDuplicate}><Copy size={12} /></Button>
    <div className="flex shrink-0 flex-col"><Button variant="ghost" size="icon" className="size-4" aria-label={`Mover ${entry.title} para cima`} title="Mover para cima" disabled={index === 0} onClick={() => onMove(-1)}><ArrowUp size={10} /></Button><Button variant="ghost" size="icon" className="size-4" aria-label={`Mover ${entry.title} para baixo`} title="Mover para baixo" disabled={index === total - 1} onClick={() => onMove(1)}><ArrowDown size={10} /></Button></div>
    <Button variant="ghost" size="icon" className="size-6 shrink-0 text-destructive" aria-label={`Excluir ${entry.title}`} title="Excluir" onClick={onDelete}><Trash2 size={12} /></Button>
  </div>;
}
function EntryList<T extends Entry>({ list, max, onChange, onEdit, noun }: { list: T[]; max: number; onChange: (next: T[]) => void; onEdit: (id: string) => void; noun: string }) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const end = (e: DragEndEvent) => { if (e.over && e.active.id !== e.over.id) onChange(reorderById(list, String(e.active.id), String(e.over.id))); };
  if (!list.length) return <p className="text-xs text-muted-foreground">Nenhum {noun} cadastrado.</p>;
  return <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={end}><SortableContext items={list.map(x => x.id)} strategy={verticalListSortingStrategy}><div className="space-y-1.5">
    {list.map((entry, index) => <SortableEntry key={entry.id} entry={entry} index={index} total={list.length} canDuplicate={list.length < max}
      onEdit={() => onEdit(entry.id)} onToggle={() => onChange(list.map(x => x.id === entry.id ? { ...x, enabled: !x.enabled } : x))}
      onDuplicate={() => onChange(duplicateById(list, entry.id, max))} onMove={o => onChange(moveById(list, entry.id, o))}
      onDelete={() => { if (window.confirm(`Excluir “${entry.title || 'item'}” desta seção?`)) onChange(list.filter(x => x.id !== entry.id)); }} />)}
  </div></SortableContext></DndContext>;
}

/** Painel "Informações e Garantias" (Editor Visual > Página de produto). Tudo fica no rascunho até publicar. */
export function ProductInfoProperties({ home, setHome, policies, onDeleted }: { home: HomeSettings; setHome: (patch: Partial<HomeSettings>) => void; policies?: StoreSettings['policies'] | undefined; onDeleted: () => void }) {
  const cfg = home.product_info ?? createProductInfo();
  const [editCard, setEditCard] = useState(''), [editItem, setEditItem] = useState(''), [tab, setTab] = useState('content');
  const { card: cs, accordion: as, layout } = resolveInfoStyles(cfg);
  const cards = cfg.cards ?? [], items = cfg.items ?? [];
  const patch = (values: Partial<ProductInfoConfig>) => setHome({ product_info: { ...cfg, ...values } });
  const setCards = (next: InfoCard[]) => patch({ cards: next });
  const setItems = (next: InfoItem[]) => patch({ items: next });
  const cardStyle = (v: Partial<InfoCardStyle>) => patch({ card_style: { ...cfg.card_style, ...v } });
  const accStyle = (v: Partial<InfoAccordionStyle>) => patch({ accordion_style: { ...cfg.accordion_style, ...v } });
  const lay = (v: Partial<InfoLayout>) => patch({ layout: { ...cfg.layout, ...v } });
  const rawStyle = cfg.card_style;
  const premium = cs.premium;
  const matched = purchaseIconStyle(home.product_purchase);
  /** Cor geral do "Estilo dos Cards": vale para todos os cartões (remove a cor própria deles para essa propriedade). */
  const setGeneralColor = (key: 'bg' | 'border_color' | 'icon_color', value: string) =>
    patch({ card_style: { ...cfg.card_style, [key]: value }, cards: cards.map(({ [key]: _drop, ...rest }) => rest as InfoCard) });

  const card = cards.find(c => c.id === editCard);
  if (card) {
    const set = (v: Partial<InfoCard>) => setCards(cards.map(c => c.id === card.id ? { ...c, ...v } : c));
    const index = cards.indexOf(card);
    const look = resolveInfoCardLook(card, rawStyle, matched);
    return <div className="space-y-5">
      <Button variant="ghost" className="px-0 text-xs" onClick={() => setEditCard('')}><ChevronLeft size={14} />Voltar à seção</Button>
      <h2 className="text-sm font-semibold">Editar cartão</h2>
      <Group title="Visual do cartão">
        <label className="block space-y-2 text-xs font-medium"><span>Modelo</span>
          <select aria-label="Modelo do cartão informativo" value={card.model ?? 'legacy'} onChange={e => set(applyInfoCardModel(card, e.target.value as 'legacy' | 'minimalist' | 'highlight'))} className="w-full rounded-md border border-border bg-card p-2">
            <option value="legacy">Atual / personalizado</option><option value="minimalist">Minimalista</option><option value="highlight">Destaque</option>
          </select>
        </label>
        {card.model === 'highlight' && <div className="flex gap-2"><Button size="sm" variant="outline" onClick={() => set(applyInfoCardModel(card, 'highlight', 'wine'))}>Destaque vinho</Button><Button size="sm" variant="outline" onClick={() => set(applyInfoCardModel(card, 'highlight', 'green'))}>Destaque verde</Button></div>}
        <p className="text-[11px] text-muted-foreground">O modelo muda somente este cartão. Textos e ícones continuam editáveis abaixo.</p>
      </Group>
      <Group title="Conteúdo">
        <label className="block space-y-2 text-xs font-medium"><span>Título</span><Input aria-label="Título do cartão" maxLength={120} value={card.title} onChange={e => set({ title: e.target.value })} /></label>
        <label className="block space-y-2 text-xs font-medium"><span>Descrição</span><Textarea aria-label="Descrição do cartão" maxLength={400} value={card.description} onChange={e => set({ description: e.target.value })} /></label>
        <IconPicker value={card.icon} onChange={icon => set({ icon })} />
        <Toggle label="Exibir cartão" value={card.enabled} onChange={enabled => set({ enabled })} />
      </Group>
      <Group title="Cores">
        <Color label="Cor de fundo" value={look.background} onChange={bg => set({ bg })} swatches />
        {(premium || card.model === 'minimalist' || card.model === 'highlight' || cs.border_width > 0) && <Color label="Cor da borda" value={look.borderColor} onChange={border_color => set({ border_color })} swatches />}
        <Color label="Cor do título" value={card.title_color ?? '#111111'} onChange={title_color => set({ title_color })} swatches />
        <Color label="Cor da descrição" value={card.desc_color ?? '#222222'} onChange={desc_color => set({ desc_color })} swatches />
        <Color label="Cor do ícone" value={look.iconColor} onChange={icon_color => set({ icon_color })} swatches />
        {premium && <Button variant="outline" size="sm" onClick={() => set({ bg: undefined, border_color: undefined, icon_color: undefined })}><RotateCcw size={13} />Usar cores gerais do Estilo dos Cards</Button>}
      </Group>
      <Group title="Medidas deste cartão">
        <Num label="Arredondamento" value={card.radius ?? cs.radius} min={0} max={40} onChange={radius => set({ radius })} />
        <Num label="Espaçamento interno" value={card.padding ?? cs.padding} min={8} max={40} onChange={padding => set({ padding })} />
        <Num label="Altura mínima" value={card.min_height ?? cs.min_height} min={0} max={240} onChange={min_height => set({ min_height })} />
        <Num label="Largura" value={card.width ?? cs.width} min={50} max={100} unit="%" onChange={width => set({ width })} />
        <Button variant="outline" size="sm" onClick={() => set({ radius: undefined, padding: undefined, min_height: undefined, width: undefined })}><RotateCcw size={13} />Usar medidas padrão da seção</Button>
      </Group>
      <div className="flex flex-wrap gap-2 border-t border-border pt-4">
        <Button variant="outline" size="icon" aria-label="Mover cartão para cima" title="Mover para cima" disabled={index === 0} onClick={() => setCards(moveById(cards, card.id, -1))}><ArrowUp size={15} /></Button>
        <Button variant="outline" size="icon" aria-label="Mover cartão para baixo" title="Mover para baixo" disabled={index === cards.length - 1} onClick={() => setCards(moveById(cards, card.id, 1))}><ArrowDown size={15} /></Button>
        <Button variant="outline" size="sm" disabled={cards.length >= MAX_CARDS} onClick={() => setCards(duplicateById(cards, card.id, MAX_CARDS))}><Copy size={13} />Duplicar</Button>
        <Button variant="ghost" size="sm" className="text-destructive" onClick={() => { if (window.confirm('Excluir este cartão?')) { setCards(cards.filter(c => c.id !== card.id)); setEditCard(''); } }}><Trash2 size={13} />Excluir</Button>
      </div>
    </div>;
  }

  const item = items.find(i => i.id === editItem);
  if (item) {
    const set = (v: Partial<InfoItem>) => setItems(items.map(i => i.id === item.id ? { ...i, ...v } : i));
    const index = items.indexOf(item);
    const policyKey = item.source === 'policy_refund' ? 'refund' : item.source === 'policy_shipping' ? 'shipping' : item.source === 'policy_terms' ? 'terms' : null;
    const policyEmpty = policyKey ? !policies?.[policyKey]?.trim() : false;
    return <div className="space-y-5">
      <Button variant="ghost" className="px-0 text-xs" onClick={() => setEditItem('')}><ChevronLeft size={14} />Voltar à seção</Button>
      <h2 className="text-sm font-semibold">Editar informação</h2>
      <Group title="Conteúdo">
        <label className="block space-y-2 text-xs font-medium"><span>Título</span><Input aria-label="Título da informação" maxLength={120} value={item.title} onChange={e => set({ title: e.target.value })} /></label>
        <IconPicker value={item.icon} onChange={icon => set({ icon })} />
        <div className="space-y-2 text-xs font-medium"><span>Origem do conteúdo</span>
          <Select value={item.source} onValueChange={v => set({ source: v as InfoSource })}><SelectTrigger aria-label="Origem do conteúdo"><SelectValue /></SelectTrigger><SelectContent>{INFO_SOURCES.map(s => <SelectItem key={s} value={s}>{INFO_SOURCE_LABELS[s]}</SelectItem>)}</SelectContent></Select>
        </div>
        {item.source === 'custom' ? <label className="block space-y-2 text-xs font-medium"><span>Texto</span>
          <Textarea aria-label="Texto da informação" rows={7} maxLength={6000} value={item.content ?? ''} onChange={e => set({ content: e.target.value })} />
          <span className="block font-normal text-muted-foreground">Linha em branco = novo parágrafo · **texto** = negrito · comece a linha com “- ” para lista.</span>
        </label> : <p className="flex gap-2 rounded-md border border-border p-3 text-xs text-muted-foreground"><Info size={14} className="mt-0.5 shrink-0" />{policyEmpty
          ? 'A loja ainda não cadastrou esta política. Enquanto estiver vazia, esta aba fica oculta na loja.'
          : 'O conteúdo é lido do cadastro na hora de exibir, sem cópia e sem alterar os dados originais. Se o produto não tiver esse conteúdo, a aba fica oculta.'}</p>}
        <Toggle label="Exibir informação" value={item.enabled} onChange={enabled => set({ enabled })} />
      </Group>
      <Group title="Cores desta aba">
        <Color label="Cor do título" value={item.title_color ?? as.title_color} onChange={title_color => set({ title_color })} swatches />
        <Color label="Cor do texto" value={item.text_color ?? as.text_color} onChange={text_color => set({ text_color })} swatches />
        <Color label="Cor do ícone" value={as.cards ? resolveInfoTabCardLook(item, cfg, matched).iconColor : item.icon_color ?? as.icon_color} onChange={icon_color => set({ icon_color })} swatches />
        {!as.cards && <Color label="Cor da divisória" value={item.divider_color ?? as.divider_color} onChange={divider_color => set({ divider_color })} />}
        <Button variant="outline" size="sm" onClick={() => set({ title_color: undefined, text_color: undefined, icon_color: undefined, divider_color: undefined })}><RotateCcw size={13} />Usar cores padrão da seção</Button>
      </Group>
      <div className="flex flex-wrap gap-2 border-t border-border pt-4">
        <Button variant="outline" size="icon" aria-label="Mover informação para cima" title="Mover para cima" disabled={index === 0} onClick={() => setItems(moveById(items, item.id, -1))}><ArrowUp size={15} /></Button>
        <Button variant="outline" size="icon" aria-label="Mover informação para baixo" title="Mover para baixo" disabled={index === items.length - 1} onClick={() => setItems(moveById(items, item.id, 1))}><ArrowDown size={15} /></Button>
        <Button variant="outline" size="sm" disabled={items.length >= MAX_ITEMS} onClick={() => setItems(duplicateById(items, item.id, MAX_ITEMS))}><Copy size={13} />Duplicar</Button>
        <Button variant="ghost" size="sm" className="text-destructive" onClick={() => { if (window.confirm('Excluir esta informação?')) { setItems(items.filter(i => i.id !== item.id)); setEditItem(''); } }}><Trash2 size={13} />Excluir</Button>
      </div>
    </div>;
  }

  return <div className="space-y-5">
    <div><h2 className="text-sm font-semibold">Informações e Garantias</h2><p className="mt-1 text-xs text-muted-foreground">Cartões com ícone e abas expansíveis abaixo da compra.</p></div>
    <p className="flex gap-2 rounded-md border border-border bg-surface p-3 text-xs text-muted-foreground"><Info size={14} className="mt-0.5 shrink-0" />Os textos iniciais são exemplos. Antes de publicar, confira se prazos, entrega, segurança e devolução correspondem às condições reais da loja.</p>
    <Toggle label="Exibir seção" value={!cfg.hidden} onChange={v => patch({ hidden: !v })} />
    <Tabs value={tab} onValueChange={setTab}>
      <TabsList className="grid w-full grid-cols-3"><TabsTrigger value="content" className="text-xs">Conteúdo</TabsTrigger><TabsTrigger value="style" className="text-xs">Estilo</TabsTrigger><TabsTrigger value="advanced" className="text-xs">Avançado</TabsTrigger></TabsList>
      <TabsContent value="content" className="mt-4 space-y-5">
        <Group title="Cartões informativos">
          <Toggle label="Exibir cartões informativos" value={cfg.show_cards !== false} onChange={v => patch({ show_cards: v })} />
          <EntryList list={cards} max={MAX_CARDS} onChange={setCards} onEdit={setEditCard} noun="cartão" />
          <Button variant="outline" size="sm" className="w-full" disabled={cards.length >= MAX_CARDS} onClick={() => { const c = newInfoCard(); setCards([...cards, c]); setEditCard(c.id); }}><Plus size={14} />Adicionar cartão</Button>
        </Group>
        <Group title="Informações expansíveis">
          <Toggle label="Exibir informações expansíveis" value={cfg.show_accordion !== false} onChange={v => patch({ show_accordion: v })} />
          <EntryList list={items} max={MAX_ITEMS} onChange={setItems} onEdit={setEditItem} noun="item" />
          <Button variant="outline" size="sm" className="w-full" disabled={items.length >= MAX_ITEMS} onClick={() => { const i = newInfoItem(); setItems([...items, i]); setEditItem(i.id); }}><Plus size={14} />Adicionar informação</Button>
          <p className="text-[11px] text-muted-foreground">Cada aba pode usar texto próprio ou vincular a descrição, especificações, garantia do produto ou as políticas da loja.</p>
        </Group>
      </TabsContent>
      <TabsContent value="style" className="mt-4 space-y-5">
        <Group title="Estilo dos Cards">
          <Toggle label="Ativar estilo de cards" value={premium} onChange={v => cardStyle({ premium: v })} />
          {premium ? <>
            <Color label="Cor de fundo" value={rawStyle?.bg ?? INFO_PREMIUM_DEFAULTS.bg} onChange={v => setGeneralColor('bg', v)} swatches />
            <Color label="Cor da borda" value={rawStyle?.border_color ?? INFO_PREMIUM_DEFAULTS.border_color} onChange={v => setGeneralColor('border_color', v)} swatches />
            <Num label="Espessura da borda" value={rawStyle?.border_width ?? INFO_PREMIUM_DEFAULTS.border_width} min={0} max={4} onChange={border_width => cardStyle({ border_width })} />
            <Num label="Arredondamento dos cantos" value={cs.radius} min={0} max={40} onChange={radius => cardStyle({ radius })} />
            <Num label="Espaçamento interno" value={cs.padding} min={8} max={40} onChange={padding => cardStyle({ padding })} />
            <Num label="Distância entre os cards" value={cs.gap} min={0} max={40} onChange={gap => cardStyle({ gap })} />
            <Color label="Cor dos ícones" value={rawStyle?.icon_color ?? INFO_PREMIUM_DEFAULTS.icon_color} onChange={v => setGeneralColor('icon_color', v)} swatches />
            <div className="space-y-2 text-xs font-medium"><span>Estilo dos ícones</span>
              <div role="radiogroup" aria-label="Estilo dos ícones" className="grid grid-cols-2 gap-1 rounded-md bg-secondary p-1">
                {ICON_STYLE_OPTIONS.map(o => <button key={o.id} type="button" role="radio" aria-checked={cs.icon_style === o.id} onClick={() => cardStyle({ icon_style: o.id })} className={`rounded px-1.5 py-1.5 text-[11px] leading-tight ${o.id === 'match' ? 'col-span-2' : ''} ${cs.icon_style === o.id ? 'bg-background font-semibold shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}>{o.label}</button>)}
              </div>
              {cs.icon_style === 'match' && <span className="flex items-center gap-2 font-normal text-muted-foreground"><BenefitIcon id="truck" style={matched} color={rawStyle?.icon_color ?? INFO_PREMIUM_DEFAULTS.icon_color} size={14} badgeBg={cs.badge_bg} finish="luminous" />Hoje Compra e pagamento usa: {ICON_STYLE_NAMES[matched]}</span>}
              {(cs.icon_style === 'match' ? matched : cs.icon_style) === 'minimal' && <p className="font-normal text-muted-foreground">Minimalista: selo brilhante na cor do ícone, com um reflexo animado suave.</p>}
            </div>
            {(cs.icon_style === 'match' ? matched : cs.icon_style) !== 'line' && <Color label="Fundo do selo dos ícones" value={cs.badge_bg} onChange={badge_bg => cardStyle({ badge_bg })} />}
            <p className="text-[11px] text-muted-foreground">Uma cor alterada aqui vale para todos os cards. Depois, personalize cada card em Conteúdo › editar cartão. Estas opções não alteram a seção Compra e pagamento.</p>
          </> : <p className="text-[11px] text-muted-foreground">Desligado, os cards mantêm o visual atual.</p>}
        </Group>
        <Group title="Cartões">
          {!premium && <Num label="Arredondamento" value={cs.radius} min={0} max={40} onChange={radius => cardStyle({ radius })} />}
          <Num label="Tamanho do ícone" value={cs.icon_size} min={16} max={48} onChange={icon_size => cardStyle({ icon_size })} />
          <Num label="Tamanho do título" value={cs.title_size} min={12} max={28} onChange={title_size => cardStyle({ title_size })} />
          <Num label="Tamanho da descrição" value={cs.desc_size} min={11} max={22} onChange={desc_size => cardStyle({ desc_size })} />
          <div className="space-y-2 text-xs font-medium"><span>Peso do título</span><Select value={cs.title_weight} onValueChange={v => cardStyle({ title_weight: v as InfoCardStyle['title_weight'] })}><SelectTrigger aria-label="Peso do título"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="400">Regular</SelectItem><SelectItem value="500">Médio</SelectItem><SelectItem value="600">Seminegrito</SelectItem><SelectItem value="700">Negrito</SelectItem></SelectContent></Select></div>
          <Num label="Distância entre ícone e título" value={cs.inner_gap} min={4} max={32} onChange={inner_gap => cardStyle({ inner_gap })} />
          <Num label="Distância entre título e descrição" value={cs.text_gap} min={0} max={24} onChange={text_gap => cardStyle({ text_gap })} />
          {!premium && <Num label="Espessura da borda" value={cs.border_width} min={0} max={4} onChange={border_width => cardStyle({ border_width })} />}
          {!premium && cs.border_width > 0 && <Color label="Cor da borda" value={cs.border_color} onChange={border_color => cardStyle({ border_color })} swatches />}
          <p className="text-[11px] text-muted-foreground">Fundo e cores de cada cartão são definidos ao editar o cartão.</p>
        </Group>
        <Group title="Abas em cards">
          <Toggle label="Exibir cada aba em um card" value={as.cards} onChange={cards => accStyle({ cards })} />
          {as.cards ? <>
            <Color label="Cor de fundo dos cards" value={as.card_bg} onChange={card_bg => accStyle({ card_bg })} swatches />
            <Color label="Cor da borda" value={as.card_border_color} onChange={card_border_color => accStyle({ card_border_color })} swatches />
            <Num label="Espessura da borda" value={as.card_border_width} min={0} max={4} onChange={card_border_width => accStyle({ card_border_width })} />
            <Num label="Arredondamento dos cantos" value={as.card_radius} min={0} max={32} onChange={card_radius => accStyle({ card_radius })} />
            <Num label="Espaçamento interno" value={as.card_padding} min={8} max={28} onChange={card_padding => accStyle({ card_padding })} />
            <Num label="Distância entre os cards" value={as.card_gap} min={0} max={32} onChange={card_gap => accStyle({ card_gap })} />
            <Toggle label="Sombra suave" value={as.card_shadow} onChange={card_shadow => accStyle({ card_shadow })} />
            <Color label="Cor dos ícones" value={cfg.accordion_style?.icon_color ?? rawStyle?.icon_color ?? INFO_PREMIUM_DEFAULTS.icon_color} onChange={icon_color => accStyle({ icon_color })} swatches />
            <div className="space-y-2 text-xs font-medium"><span>Estilo dos ícones</span>
              <div role="radiogroup" aria-label="Estilo dos ícones das abas" className="grid grid-cols-2 gap-1 rounded-md bg-secondary p-1">
                {ICON_STYLE_OPTIONS.map(o => <button key={o.id} type="button" role="radio" aria-checked={as.card_icon_style === o.id} onClick={() => accStyle({ card_icon_style: o.id })} className={`rounded px-1.5 py-1.5 text-[11px] leading-tight ${o.id === 'match' ? 'col-span-2' : ''} ${as.card_icon_style === o.id ? 'bg-background font-semibold shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}>{o.label}</button>)}
              </div>
              {as.card_icon_style === 'match' && <span className="block font-normal text-muted-foreground">Hoje Compra e pagamento usa: {ICON_STYLE_NAMES[matched]}</span>}
              {(as.card_icon_style === 'match' ? matched : as.card_icon_style) === 'minimal' && <p className="font-normal text-muted-foreground">Minimalista: selo brilhante na cor do ícone, com um reflexo animado suave.</p>}
            </div>
            {(as.card_icon_style === 'match' ? matched : as.card_icon_style) !== 'line' && <Color label="Fundo do selo dos ícones" value={as.card_badge_bg} onChange={card_badge_bg => accStyle({ card_badge_bg })} swatches />}
            <div className="space-y-2 text-xs font-medium"><span>Peso do título</span><Select value={as.card_title_weight} onValueChange={v => accStyle({ card_title_weight: v as InfoAccordionStyle['card_title_weight'] })}><SelectTrigger aria-label="Peso do título das abas"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="400">Regular</SelectItem><SelectItem value="500">Médio</SelectItem><SelectItem value="600">Seminegrito</SelectItem><SelectItem value="700">Negrito</SelectItem></SelectContent></Select></div>
            <p className="text-[11px] text-muted-foreground">Ao tocar, cada card abre e fecha como antes. Estas opções não alteram a seção Compra e pagamento.</p>
          </> : <p className="text-[11px] text-muted-foreground">Desligado, as abas mantêm o visual de lista atual.</p>}
        </Group>
        <Group title="Abas expansíveis">
          <Color label="Cor do título" value={as.title_color} onChange={title_color => accStyle({ title_color })} swatches />
          <Color label="Cor do texto interno" value={as.text_color} onChange={text_color => accStyle({ text_color })} swatches />
          {!as.cards && <Color label="Cor do ícone" value={as.icon_color} onChange={icon_color => accStyle({ icon_color })} swatches />}
          {!as.cards && <>
          <Color label="Cor das divisórias" value={as.divider_color} onChange={divider_color => accStyle({ divider_color })} />
          <Color label="Fundo das abas" value={as.bg} onChange={bg => accStyle({ bg })} swatches />
          <Num label="Espessura das divisórias" value={as.divider_width} min={0} max={4} onChange={divider_width => accStyle({ divider_width })} />
          </>}
          <Num label="Tamanho do título" value={as.title_size} min={12} max={24} onChange={title_size => accStyle({ title_size })} />
          <Num label="Tamanho do texto" value={as.text_size} min={11} max={20} onChange={text_size => accStyle({ text_size })} />
          <Num label="Tamanho do ícone" value={as.icon_size} min={16} max={36} onChange={icon_size => accStyle({ icon_size })} />
          <Num label="Altura da linha fechada" value={as.row_height} min={40} max={96} onChange={row_height => accStyle({ row_height })} />
          <Num label="Espaçamento do conteúdo aberto" value={as.spacing} min={0} max={32} onChange={spacing => accStyle({ spacing })} />
          {!as.cards && <Num label="Arredondamento" value={as.radius} min={0} max={24} onChange={radius => accStyle({ radius })} />}
          <Toggle label="Manter só uma aba aberta por vez" value={as.single_open} onChange={single_open => accStyle({ single_open })} />
        </Group>
      </TabsContent>
      <TabsContent value="advanced" className="mt-4 space-y-5">
        <Group title="Espaçamentos">
          <Num label="Espaçamento superior" value={layout.section_top} min={0} max={100} onChange={section_top => lay({ section_top })} />
          <Num label="Espaçamento inferior" value={layout.section_bottom} min={0} max={100} onChange={section_bottom => lay({ section_bottom })} />
          <Num label="Espaçamento entre cartões" value={cs.gap} min={0} max={40} onChange={gap => cardStyle({ gap })} />
          <Num label="Espaço entre cartões e abas" value={layout.cards_to_accordion} min={0} max={60} onChange={cards_to_accordion => lay({ cards_to_accordion })} />
          <Num label="Espaçamento interno dos cartões" value={cs.padding} min={8} max={40} onChange={padding => cardStyle({ padding })} />
        </Group>
        <Group title="Tamanho e alinhamento">
          <Num label="Largura da seção" value={layout.width} min={50} max={100} unit="%" onChange={width => lay({ width })} />
          <Num label="Largura dos cartões" value={cs.width} min={50} max={100} unit="%" onChange={width => cardStyle({ width })} />
          <Num label="Altura mínima dos cartões" value={cs.min_height} min={0} max={240} onChange={min_height => cardStyle({ min_height })} />
          <div className="space-y-2 text-xs font-medium"><span>Alinhamento</span><div className="grid grid-cols-3 gap-1.5">{([['left', 'Esquerda'], ['center', 'Centro'], ['right', 'Direita']] as const).map(([v, l]) => <Button key={v} type="button" variant="outline" size="sm" aria-pressed={layout.align === v} className={layout.align === v ? 'border-primary bg-primary-soft' : ''} onClick={() => lay({ align: v })}>{l}</Button>)}</div></div>
        </Group>
        <Group title="Responsivo">
          <p className="text-[11px] text-muted-foreground">No celular os cartões ficam sempre um abaixo do outro.</p>
          <div className="space-y-2 text-xs font-medium"><span>Cartões no computador</span><div className="grid grid-cols-2 gap-1.5">{([[1, 'Um por linha'], [2, 'Dois lado a lado']] as const).map(([v, l]) => <Button key={v} type="button" variant="outline" size="sm" aria-pressed={layout.desktop_columns === v} className={layout.desktop_columns === v ? 'border-primary bg-primary-soft' : ''} onClick={() => lay({ desktop_columns: v })}>{l}</Button>)}</div></div>
        </Group>
        <Button variant="outline" size="sm" onClick={() => patch({ card_style: undefined, accordion_style: undefined, layout: undefined })}><RotateCcw size={13} />Restaurar estilo padrão</Button>
      </TabsContent>
    </Tabs>
    <div className="border-t border-border pt-4"><Button variant="ghost" size="sm" className="text-destructive" onClick={() => { if (window.confirm('Excluir a seção “Informações e Garantias” do rascunho? Descrição, especificações e políticas cadastradas não serão alteradas.')) { setHome({ product_info: undefined }); onDeleted(); } }}><Trash2 size={13} />Excluir seção</Button></div>
  </div>;
}
