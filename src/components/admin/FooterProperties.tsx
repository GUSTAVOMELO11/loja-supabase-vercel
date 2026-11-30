import { HexColorInput } from '@/components/admin/HexColorInput';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AlertTriangle, ArrowDown, ArrowUp, ChevronDown, ChevronLeft, ImagePlus, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { HomeSettings, StoreSettings } from '@/lib/product-types';
import { FONT_OPTIONS } from '@/lib/store-fonts';
import { POLICY_PAGE_DEFAULTS, type PolicyPageConfig } from '@/lib/policy-page';
import { PolicyModel } from '@/components/store/PolicyModel';
import { policyPopupsEnabled } from '@/lib/policy-links';
import {
  COMPANY_FIELDS, FOOTER_PAGES, SOCIAL_LABELS, SOCIAL_NETWORKS, createDefaultFooter, createFooterImage, createFooterLink, createFooterSocial,
  createFooterTab, missingLegalFields, moveItem, normalizeFooter, resolveFooterTracking, safeUrl, socialHref,
  type FooterImage, type FooterLink, type FooterSocial, type FooterTab, type StoreFooterConfig,
} from '@/lib/store-footer';

type PageOption = {id:string;name:string};
type Upload = (apply: (url: string) => void, file?: File) => Promise<void>;
function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string | undefined }) { return <label className="block space-y-1.5 text-xs font-medium"><span>{label}</span>{children}{hint && <span className="block text-[11px] font-normal text-muted-foreground">{hint}</span>}</label>; }
function NumberField({ label, value, min, max, suffix = 'px', change }: { label: string; value: number; min: number; max: number; suffix?: string; change: (v: number) => void }) { return <Field label={`${label} · ${value}${suffix}`}><Slider aria-label={label} value={[value]} min={min} max={max} step={1} onValueChange={v => change(v[0] ?? value)} /></Field>; }
function ColorField({ label, value, change }: { label: string; value: string; change: (v: string) => void }) { return <Field label={label}><div className="flex gap-2"><input type="color" aria-label={label} value={value} onChange={e => change(e.target.value)} className="size-9 shrink-0 cursor-pointer rounded border border-input bg-background" /><HexColorInput label={label} value={value} onChange={change} className="h-9 flex-1" /></div></Field>; }
function Toggle({ label, value, change }: { label: string; value: boolean; change: (v: boolean) => void }) { return <div className="flex items-center justify-between gap-2 text-xs"><span>{label}</span><Switch aria-label={label} checked={value} onCheckedChange={change} /></div>; }
function Choice({ label, value, options, change }: { label: string; value: string; options: readonly (readonly [string, string])[]; change: (v: string) => void }) { return <Field label={label}><Select value={value} onValueChange={change}><SelectTrigger aria-label={label} className="text-xs"><SelectValue /></SelectTrigger><SelectContent>{options.map(([id, text]) => <SelectItem key={id} value={id}>{text}</SelectItem>)}</SelectContent></Select></Field>; }
function MoveButtons({ index, length, label, move }: { index: number; length: number; label: string; move: (offset: number) => void }) {
  return <div className="flex flex-col"><Button variant="ghost" size="icon" className="size-5" aria-label={`Mover ${label} para cima`} title="Mover para cima" disabled={index === 0} onClick={() => move(-1)}><ArrowUp size={11} /></Button><Button variant="ghost" size="icon" className="size-5" aria-label={`Mover ${label} para baixo`} title="Mover para baixo" disabled={index === length - 1} onClick={() => move(1)}><ArrowDown size={11} /></Button></div>;
}
const ALIGN = [['left', 'Esquerda'], ['center', 'Centro'], ['right', 'Direita']] as const;
const DIRECTIONS = [['180deg', 'De cima para baixo'], ['160deg', 'Diagonal suave'], ['135deg', 'Diagonal'], ['90deg', 'Da esquerda para a direita'], ['45deg', 'Diagonal invertida'], ['0deg', 'De baixo para cima']] as const;
const IMAGE_TYPES = 'image/png,image/webp,image/jpeg,image/gif';

function ImagePicker({ url, label, upload, onChange, dark }: { url: string | null; label: string; upload: Upload; onChange: (url: string | null) => void; dark?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  return <div className="space-y-2">
    {url && <img src={url} alt={label} className={`h-16 w-full rounded-md border border-border object-contain p-2 ${dark ? 'bg-footer' : 'bg-surface'}`} />}
    <div className="flex gap-2">
      <input ref={input} type="file" accept={IMAGE_TYPES} className="hidden" aria-label={label} onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; if (!file) return; setBusy(true); void upload(u => onChange(u), file).finally(() => setBusy(false)); }} />
      <Button type="button" variant="outline" size="sm" className="flex-1 text-xs" disabled={busy} onClick={() => input.current?.click()}>{url ? <><RefreshCw size={13} />Substituir</> : <><ImagePlus size={13} />Enviar imagem</>}</Button>
      {url && <Button type="button" variant="ghost" size="sm" className="text-xs text-destructive" onClick={() => onChange(null)}><Trash2 size={13} />Remover</Button>}
    </div>
  </div>;
}

function ImageListEditor({ items, onChange, upload, withLink, kind, addLabel }: { items: FooterImage[]; onChange: (items: FooterImage[]) => void; upload: Upload; withLink?: boolean; kind: string; addLabel: string }) {
  const [open, setOpen] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const patch = (id: string, values: Partial<FooterImage>) => onChange(items.map(i => i.id === id ? { ...i, ...values } : i));
  return <div className="space-y-2">
    {items.map((item, index) => <div key={item.id} className="rounded-md border border-border">
      <div className="flex items-center gap-1 p-1">
        <MoveButtons index={index} length={items.length} label={item.alt || kind} move={o => onChange(moveItem(items, index, o))} />
        {item.url ? <img src={item.url} alt="" className="h-8 w-12 shrink-0 rounded bg-surface object-contain" /> : <span className="h-8 w-12 shrink-0 rounded bg-muted" />}
        <Button variant="ghost" className="min-w-0 flex-1 justify-start px-1 text-xs" aria-expanded={open === item.id} onClick={() => setOpen(open === item.id ? '' : item.id)}><span className="truncate">{item.alt || `${kind} ${index + 1}`}</span><ChevronDown size={13} className="ml-auto shrink-0" /></Button>
        <Switch aria-label={`Exibir ${item.alt || kind}`} checked={item.enabled} onCheckedChange={enabled => patch(item.id, { enabled })} />
      </div>
      {open === item.id && <div className="space-y-3 border-t border-border p-3">
        <ImagePicker url={item.url || null} label={`Imagem de ${kind}`} upload={upload} onChange={url => { if (url) patch(item.id, { url }); else onChange(items.filter(i => i.id !== item.id)); }} />
        <Field label="Texto alternativo" hint="Descreve a imagem para leitores de tela."><Input maxLength={160} value={item.alt} onChange={e => patch(item.id, { alt: e.target.value })} /></Field>
        {withLink && <Field label="Link (opcional)" hint={item.link && !safeUrl.safeParse(item.link).success ? 'Use /pagina ou https://' : undefined}><Input placeholder="https://" maxLength={1000} value={item.link ?? ''} onChange={e => patch(item.id, { link: e.target.value || undefined })} /></Field>}
        <NumberField label="Tamanho" value={item.size ?? 100} min={50} max={200} suffix="%" change={size => patch(item.id, { size })} />
        <Button variant="ghost" size="sm" className="text-xs text-destructive" onClick={() => onChange(items.filter(i => i.id !== item.id))}><Trash2 size={13} />Excluir imagem</Button>
      </div>}
    </div>)}
    <input ref={input} type="file" accept={IMAGE_TYPES} className="hidden" aria-label={addLabel} onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; if (!file) return; void upload(url => { const created = createFooterImage(url); onChange([...items, created]); setOpen(created.id); }, file); }} />
    <Button variant="outline" size="sm" className="w-full text-xs" onClick={() => input.current?.click()}><Plus size={14} />{addLabel}</Button>
  </div>;
}

function LinkEditor({ link, pages, collections, onChange, onDelete }: { link: FooterLink; pages: PageOption[]; collections: NonNullable<HomeSettings['collections']>; onChange: (v: Partial<FooterLink>) => void; onDelete: () => void }) {
  const urlInvalid = link.target === 'url' && !!link.url && !safeUrl.safeParse(link.url).success;
  return <div className="space-y-3 border-t border-border p-3">
    <Field label="Nome do link"><Input maxLength={120} value={link.label} onChange={e => onChange({ label: e.target.value })} /></Field>
    <Choice label="Destino" value={link.target} options={[['page', 'Selecionar página da loja'], ['url', 'Inserir URL']]} change={target => onChange({ target: target as FooterLink['target'] })} />
    {link.target === 'page' ? <Field label="Página"><Select value={link.page ?? ''} onValueChange={page => onChange({ page, ...(link.label ? {} : { label: pages.find(p => p.id === page)?.name ?? FOOTER_PAGES.find(p => p.id === page)?.label ?? collections.find(c => `collection:${c.id}` === page)?.title ?? '' }) })}><SelectTrigger aria-label="Página" className="text-xs"><SelectValue placeholder="Escolha uma página" /></SelectTrigger><SelectContent><SelectGroup><SelectLabel>Páginas da loja</SelectLabel>{[...FOOTER_PAGES.filter(p=>!pages.some(page=>page.id===p.id)).map(p=>({id:p.id,name:p.label})),...pages].map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectGroup>{collections.length > 0 && <SelectGroup><SelectLabel>Coleções</SelectLabel>{collections.map(c => <SelectItem key={c.id} value={`collection:${c.id}`}>{c.title}</SelectItem>)}</SelectGroup>}</SelectContent></Select></Field>
      : <Field label="URL" hint={urlInvalid ? 'Use /pagina ou https://' : 'Ex.: https://wa.me/55... ou /rastrear-pedido'}><Input placeholder="https://" maxLength={1000} value={link.url ?? ''} onChange={e => onChange({ url: e.target.value })} /></Field>}
    <Choice label="Abrir em" value={link.new_tab ? 'new' : 'same'} options={[['same', 'Mesma aba'], ['new', 'Nova aba']]} change={v => onChange({ new_tab: v === 'new' })} />
    <Toggle label="Ativo" value={link.enabled} change={enabled => onChange({ enabled })} />
    <Button variant="ghost" size="sm" className="text-xs text-destructive" onClick={onDelete}><Trash2 size={13} />Excluir link</Button>
  </div>;
}

function TabEditor({ tab, pages, collections, onChange, onBack, onDelete }: { tab: FooterTab; pages: PageOption[]; collections: NonNullable<HomeSettings['collections']>; onChange: (v: Partial<FooterTab>) => void; onBack: () => void; onDelete: () => void }) {
  const [open, setOpen] = useState('');
  const setLink = (id: string, values: Partial<FooterLink>) => onChange({ links: tab.links.map(l => l.id === id ? { ...l, ...values } : l) });
  return <div className="space-y-4">
    <Button variant="ghost" className="px-0 text-xs" onClick={onBack}><ChevronLeft size={14} />Voltar ao rodapé</Button>
    <h3 className="text-sm font-semibold">Editar aba</h3>
    <Field label="Nome da aba"><Input maxLength={120} value={tab.title} onChange={e => onChange({ title: e.target.value })} /></Field>
    <Toggle label="Exibir aba" value={tab.enabled} change={enabled => onChange({ enabled })} />
    <Toggle label="Começar aberta no celular" value={tab.open} change={open => onChange({ open })} />
    <div className="space-y-2"><p className="text-xs font-semibold">Links</p>
      {tab.links.map((link, index) => <div key={link.id} className="rounded-md border border-border">
        <div className="flex items-center gap-1 p-1">
          <MoveButtons index={index} length={tab.links.length} label={link.label || 'link'} move={o => onChange({ links: moveItem(tab.links, index, o) })} />
          <Button variant="ghost" className="min-w-0 flex-1 justify-start px-1 text-xs" aria-expanded={open === link.id} onClick={() => setOpen(open === link.id ? '' : link.id)}><span className="truncate">{link.label || 'Link sem nome'}</span><ChevronDown size={13} className="ml-auto shrink-0" /></Button>
          <Switch aria-label={`Ativar ${link.label || 'link'}`} checked={link.enabled} onCheckedChange={enabled => setLink(link.id, { enabled })} />
        </div>
        {open === link.id && <LinkEditor link={link} pages={pages} collections={collections} onChange={v => setLink(link.id, v)} onDelete={() => onChange({ links: tab.links.filter(l => l.id !== link.id) })} />}
      </div>)}
      <Button variant="outline" size="sm" className="w-full text-xs" onClick={() => { const created = createFooterLink(); onChange({ links: [...tab.links, created] }); setOpen(created.id); }}><Plus size={14} />Adicionar link</Button>
    </div>
    <Button variant="ghost" size="sm" className="text-xs text-destructive" onClick={onDelete}><Trash2 size={13} />Excluir aba</Button>
  </div>;
}

function PolicyPageEditor({ draft, value, change }: { draft: StoreSettings; value: PolicyPageConfig | undefined; change: (v: PolicyPageConfig) => void }) {
  const c = { ...POLICY_PAGE_DEFAULTS, enabled: false, ...value };
  const set = (v: Partial<PolicyPageConfig>) => change({ ...c, ...v });
  const fonts = FONT_OPTIONS.map(o => [o.id, o.label] as const);
  return <>
    <Toggle label="Abrir políticas em pop-up no cabeçalho e rodapé" value={policyPopupsEnabled(draft)} change={open_in_popup => set({ open_in_popup })} />
    <Toggle label="Abrir políticas no modelo de card" value={c.enabled} change={enabled => set({ enabled })} />
    {c.enabled && <>
      <div className="overflow-hidden rounded-md border border-border"><div className="origin-top-left scale-[0.6]" style={{ width: '166%' }}><PolicyModel store={draft} config={{ ...c, margin_top: 16, footer_gap: 16 }} title="Política de Privacidade" preview><p>Exemplo de parágrafo da política para conferir cores, fontes e espaçamentos.</p></PolicyModel></div></div>
      <Field label="Texto do link de voltar"><Input maxLength={60} value={c.back_label} onChange={e => set({ back_label: e.target.value })} /></Field>
      <Toggle label="Exibir nome da loja" value={c.show_store_name} change={show_store_name => set({ show_store_name })} />
      <ColorField label="Fundo da página" value={c.page_bg} change={page_bg => set({ page_bg })} />
      <ColorField label="Fundo do card" value={c.card_bg} change={card_bg => set({ card_bg })} />
      <ColorField label="Borda do card" value={c.border_color} change={border_color => set({ border_color })} />
      <ColorField label="Cor do título" value={c.title_color} change={title_color => set({ title_color })} />
      <ColorField label="Cor do texto" value={c.text_color} change={text_color => set({ text_color })} />
      <ColorField label="Cor do nome da loja" value={c.store_color} change={store_color => set({ store_color })} />
      <ColorField label='Cor do "Voltar para a loja"' value={c.back_color} change={back_color => set({ back_color })} />
      <NumberField label="Largura do card (computador)" value={c.card_width} min={480} max={1100} change={card_width => set({ card_width })} />
      <NumberField label="Espessura da borda" value={c.border_width} min={0} max={4} change={border_width => set({ border_width })} />
      <NumberField label="Arredondamento" value={c.radius} min={0} max={32} change={radius => set({ radius })} />
      <Choice label="Sombra" value={c.shadow} options={[['none', 'Sem sombra'], ['soft', 'Leve'], ['medium', 'Média']]} change={shadow => set({ shadow: shadow as PolicyPageConfig['shadow'] })} />
      <NumberField label="Espaço interno no celular" value={c.padding_mobile} min={12} max={64} change={padding_mobile => set({ padding_mobile })} />
      <NumberField label="Espaço interno no computador" value={c.padding_desktop} min={16} max={80} change={padding_desktop => set({ padding_desktop })} />
      <NumberField label="Distância do topo" value={c.margin_top} min={0} max={120} change={margin_top => set({ margin_top })} />
      <NumberField label="Distância até o rodapé" value={c.footer_gap} min={0} max={200} change={footer_gap => set({ footer_gap })} />
      <Choice label="Fonte do título" value={c.title_font} options={fonts} change={title_font => set({ title_font })} />
      <NumberField label="Tamanho do título no celular" value={c.title_size_mobile} min={18} max={48} change={title_size_mobile => set({ title_size_mobile })} />
      <NumberField label="Tamanho do título no computador" value={c.title_size_desktop} min={20} max={60} change={title_size_desktop => set({ title_size_desktop })} />
      <Choice label="Fonte dos parágrafos" value={c.body_font} options={fonts} change={body_font => set({ body_font })} />
      <NumberField label="Tamanho dos parágrafos" value={c.body_size} min={12} max={22} change={body_size => set({ body_size })} />
    </>}
  </>;
}

/** Painel do Rodapé no Editor Visual. Tudo vai para o rascunho; a loja só muda ao publicar. */
export function FooterProperties({ draft, setHome, upload }: { draft: StoreSettings; setHome: (patch: Partial<HomeSettings>) => void; upload: Upload }) {
  const footer = normalizeFooter(draft.home?.footer);
  const [editingTab, setEditingTab] = useState('');
  useEffect(() => { if (!draft.home?.footer) setHome({ footer: createDefaultFooter(draft) }); }, [draft.home?.footer === undefined]);
  if (!footer) return <p className="text-xs text-muted-foreground">Preparando o rodapé…</p>;
  const save = (next: StoreFooterConfig) => setHome({ footer: next });
  function group<K extends keyof StoreFooterConfig>(key: K) { return (values: Partial<StoreFooterConfig[K]>) => save({ ...footer!, [key]: { ...(footer![key] as object), ...values } }); }
  const contact = group('contact'), legal = group('legal'), text = group('text'), tracking = group('tracking');
  const tracker = resolveFooterTracking(footer, draft.id, draft.checkout?.primary_color || '#e32636');
  const appearance = group('appearance'), logo = group('logo'), slogan = group('slogan'), tabs = group('tabs'), payments = group('payments'), trust = group('trust'), company = group('company'), dividers = group('dividers');
  const collections = draft.home?.collections ?? [];
  const tab = footer.tabs.items.find(t => t.id === editingTab);
  if (tab) return <TabEditor tab={tab} pages={draft.pages??[]} collections={collections} onBack={() => setEditingTab('')} onChange={v => tabs({ items: footer.tabs.items.map(t => t.id === tab.id ? { ...t, ...v } : t) })} onDelete={() => { tabs({ items: footer.tabs.items.filter(t => t.id !== tab.id) }); setEditingTab(''); }} />;
  const a = footer.appearance, missing = missingLegalFields(footer.company.fields);
  const section = (value: string, title: string, children: ReactNode) => <AccordionItem value={value} className="border-border"><AccordionTrigger className="py-3 text-xs font-semibold uppercase tracking-wide hover:no-underline">{title}</AccordionTrigger><AccordionContent className="space-y-4 pt-1">{children}</AccordionContent></AccordionItem>;
  return <div className="space-y-3">
    <div><h3 className="text-sm font-semibold">Rodapé</h3><p className="mt-1 text-[11px] text-muted-foreground">Seção fixa da loja, exibida em todas as páginas. As mudanças ficam no rascunho até você publicar.</p></div>
    <Accordion type="multiple" defaultValue={['contact']} className="w-full">
        {section('contact', 'Contato (abaixo da logo)', <>
          <Toggle label="Exibir contato" value={footer.contact!.enabled} change={enabled => contact({ enabled })} />
          <Toggle label="Exibir e-mail" value={footer.contact!.show_email} change={show_email => contact({ show_email })} />
          <Toggle label="Exibir telefone" value={footer.contact!.show_phone !== false} change={show_phone => contact({ show_phone })} />
          <Toggle label="Exibir WhatsApp" value={footer.contact!.show_whatsapp !== false} change={show_whatsapp => contact({ show_whatsapp })} />
          <Toggle label="Exibir endereço" value={footer.contact!.show_address} change={show_address => contact({ show_address })} />
          <ColorField label="Cor dos ícones" value={footer.contact!.icon_color} change={icon_color => contact({ icon_color })} />
          <p className="text-[11px] text-muted-foreground">E-mail, telefone, WhatsApp e endereço vêm de "Dados da empresa".</p>
        </>)}
        {section('tracking', 'Rastreamento de pedidos', <>
          <Choice label="Exibição do rastreamento" value={tracker.mode} options={[["card", "Cartão com botão"], ["link", "Link simples (como antes)"]]} change={mode => tracking({ mode: mode as 'card' | 'link' })} />
          <p className="text-[11px] text-muted-foreground">O cartão aparece abaixo dos contatos. Ao voltar para o link simples, o link das abas do rodapé reaparece.</p>
          {tracker.mode === 'card' && <>
            <Field label="Título do cartão"><Input aria-label="Título do cartão de rastreamento" maxLength={80} value={tracker.title} onChange={e => tracking({ title: e.target.value })} /></Field>
            <Field label="Descrição"><Textarea aria-label="Descrição do rastreamento" maxLength={200} rows={2} value={tracker.description} onChange={e => tracking({ description: e.target.value })} /></Field>
            <Field label="Texto do botão"><Input aria-label="Texto do botão de rastreamento" maxLength={60} value={tracker.button_label} onChange={e => tracking({ button_label: e.target.value })} /></Field>
            <ColorField label="Fundo do cartão" value={tracker.background} change={background => tracking({ background })} />
            <ColorField label="Borda do cartão" value={tracker.border_color} change={border_color => tracking({ border_color })} />
            <ColorField label="Ícone do rastreamento" value={tracker.icon_color} change={icon_color => tracking({ icon_color })} />
            <ColorField label="Cor do botão de rastreamento" value={tracker.button_bg} change={button_bg => tracking({ button_bg })} />
            <ColorField label="Cor do texto do botão" value={tracker.button_text} change={button_text => tracking({ button_text })} />
          </>}
        </>)}
        {section('legal', 'Informações legais', <>
          <Toggle label="Exibir informações legais" value={footer.legal!.enabled} change={enabled => legal({ enabled })} />
          <Toggle label="Bloco de identificação (nome, razão social, CNPJ)" value={footer.legal!.show_identity} change={show_identity => legal({ show_identity })} />
          <Toggle label="Bloco de endereço" value={footer.legal!.show_address} change={show_address => legal({ show_address })} />
          <Field label="Informações complementares do endereço"><Textarea maxLength={400} rows={2} value={footer.legal!.extra_text} onChange={e => legal({ extra_text: e.target.value })} /></Field>
          <Field label="Texto extra do copyright"><Input maxLength={300} value={footer.legal!.copyright_extra} onChange={e => legal({ copyright_extra: e.target.value })} /></Field>
          <ColorField label="Cor dos ícones" value={footer.legal!.icon_color} change={icon_color => legal({ icon_color })} />
          <ColorField label="Borda dos quadros dos ícones" value={footer.legal!.box_color} change={box_color => legal({ box_color })} />
        </>)}
        {section('text', 'Fontes e tamanhos', <>
          <Choice label="Fonte do rodapé" value={footer.text!.font} options={FONT_OPTIONS.map(o => [o.id, o.label] as const)} change={font => text({ font })} />
          <NumberField label="Tamanho dos títulos" value={footer.text!.title_size} min={10} max={24} change={title_size => text({ title_size })} />
          <NumberField label="Peso dos títulos" value={footer.text!.title_weight} min={400} max={900} suffix="" change={title_weight => text({ title_weight: Math.round(title_weight / 100) * 100 })} />
          <NumberField label="Tamanho dos links" value={footer.text!.link_size} min={11} max={20} change={link_size => text({ link_size })} />
          <NumberField label="Tamanho dos textos" value={footer.text!.body_size} min={11} max={20} change={body_size => text({ body_size })} />
          <NumberField label="Espaço entre links" value={footer.text!.link_gap} min={4} max={28} change={link_gap => text({ link_gap })} />
        </>)}
      {section('policy', 'Modelo das páginas de políticas', <PolicyPageEditor draft={draft} value={draft.home?.policy_page} change={policy_page => setHome({ policy_page })} />)}
      {section('appearance', 'Aparência', <>
        <Choice label="Fundo" value={a.bg_mode} options={[['solid', 'Cor sólida'], ['gradient', 'Gradiente']]} change={bg_mode => appearance({ bg_mode: bg_mode as 'solid' | 'gradient' })} />
        {a.bg_mode === 'solid' ? <ColorField label="Cor de fundo" value={a.bg_color} change={bg_color => appearance({ bg_color })} /> : <>
          {a.gradient_colors.map((c, i) => <ColorField key={i} label={`Cor ${i + 1} do gradiente`} value={c} change={v => appearance({ gradient_colors: a.gradient_colors.map((x, j) => j === i ? v : x) })} />)}
          <div className="flex gap-2">{a.gradient_colors.length < 3 ? <Button variant="outline" size="sm" className="text-xs" onClick={() => appearance({ gradient_colors: [...a.gradient_colors, a.gradient_colors[a.gradient_colors.length - 1] ?? '#5c0f43'] })}><Plus size={13} />Adicionar 3ª cor</Button> : <Button variant="ghost" size="sm" className="text-xs" onClick={() => appearance({ gradient_colors: a.gradient_colors.slice(0, 2) })}><Trash2 size={13} />Usar só 2 cores</Button>}</div>
          <Choice label="Direção do gradiente" value={a.gradient_direction} options={DIRECTIONS} change={v => appearance({ gradient_direction: v as typeof a.gradient_direction })} />
        </>}
        <ColorField label="Cor dos títulos" value={a.title_color} change={title_color => appearance({ title_color })} />
        <ColorField label="Cor dos textos" value={a.text_color} change={text_color => appearance({ text_color })} />
        <ColorField label="Cor dos links" value={a.link_color} change={link_color => appearance({ link_color })} />
        <ColorField label="Cor das divisórias" value={a.divider_color} change={divider_color => appearance({ divider_color })} />
        <NumberField label="Espaçamento interno lateral" value={a.padding_x} min={0} max={80} change={padding_x => appearance({ padding_x })} />
        <NumberField label="Espaçamento superior" value={a.padding_top} min={0} max={160} change={padding_top => appearance({ padding_top })} />
        <NumberField label="Espaçamento inferior" value={a.padding_bottom} min={0} max={200} change={padding_bottom => appearance({ padding_bottom })} />
        <NumberField label="Distância entre blocos" value={a.section_gap} min={8} max={80} change={section_gap => appearance({ section_gap })} />
      </>)}
      {section('logo', 'Logo', <>
        <Toggle label="Exibir logo" value={footer.logo.enabled} change={enabled => logo({ enabled })} />
        <ImagePicker url={footer.logo.url} label="Logo do rodapé" upload={upload} dark onChange={url => logo({ url, ...(url ? { invert: false } : {}) })} />
        <p className="text-[11px] text-muted-foreground">PNG ou WebP com fundo transparente. A logo mantém a proporção original.</p>
        <Toggle label="Deixar logo branca" value={footer.logo.invert} change={invert => logo({ invert })} />
        <NumberField label="Largura no celular" value={footer.logo.width_mobile} min={60} max={320} change={width_mobile => logo({ width_mobile })} />
        <NumberField label="Largura no computador" value={footer.logo.width_desktop} min={80} max={420} change={width_desktop => logo({ width_desktop })} />
        <Choice label="Alinhamento" value={footer.logo.align} options={ALIGN} change={align => logo({ align: align as 'left' })} />
        <p className="pt-2 text-[11px] font-semibold uppercase text-muted-foreground">Texto abaixo da logo</p>
        <Toggle label="Exibir texto" value={footer.slogan.enabled} change={enabled => slogan({ enabled })} />
        <Field label="Texto"><Textarea maxLength={300} rows={2} value={footer.slogan.text} onChange={e => slogan({ text: e.target.value })} /></Field>
        <ColorField label="Cor do texto" value={footer.slogan.color} change={color => slogan({ color })} />
        <NumberField label="Tamanho" value={footer.slogan.size} min={10} max={32} change={size => slogan({ size })} />
      </>)}
      {section('tabs', 'Colunas e links', <>
        <div className="space-y-1">{footer.tabs.items.map((t, index) => <div key={t.id} className="flex items-center gap-1 rounded-md border border-border p-1">
          <MoveButtons index={index} length={footer.tabs.items.length} label={t.title} move={o => tabs({ items: moveItem(footer.tabs.items, index, o) })} />
          <Button variant="ghost" className="min-w-0 flex-1 justify-start px-1 text-xs" aria-label={`Editar aba ${t.title}`} onClick={() => setEditingTab(t.id)}><span className="truncate">{t.title || 'Aba sem nome'}</span><span className="text-[10px] font-normal text-muted-foreground">{t.links.length} links</span><Pencil size={12} className="ml-auto shrink-0" /></Button>
          <Switch aria-label={`Exibir aba ${t.title}`} checked={t.enabled} onCheckedChange={enabled => tabs({ items: footer.tabs.items.map(x => x.id === t.id ? { ...x, enabled } : x) })} />
          <Button variant="ghost" size="icon" className="size-7 text-destructive" aria-label={`Excluir aba ${t.title}`} title="Excluir aba" onClick={() => tabs({ items: footer.tabs.items.filter(x => x.id !== t.id) })}><Trash2 size={13} /></Button>
        </div>)}</div>
        <Button variant="outline" size="sm" className="w-full text-xs" onClick={() => { const created = createFooterTab(); tabs({ items: [...footer.tabs.items, created] }); setEditingTab(created.id); }}><Plus size={14} />Adicionar aba</Button>
      </>)}
      {section('payments', 'Formas de pagamento', <>
        <Toggle label="Exibir formas de pagamento" value={footer.payments.enabled} change={enabled => payments({ enabled })} />
        <Field label="Título da seção"><Input maxLength={80} value={footer.payments.title} onChange={e => payments({ title: e.target.value })} /></Field>
        <p className="text-[11px] text-muted-foreground">Envie somente as bandeiras que sua loja aceita. São imagens informativas e não mudam os pagamentos.</p>
        <ImageListEditor items={footer.payments.items} onChange={items => payments({ items })} upload={upload} kind="Pagamento" addLabel="Adicionar imagem" />
        <Choice label="Estilo" value={footer.payments.card_style} options={[['card', 'Dentro de cartões'], ['plain', 'Somente a imagem']]} change={v => payments({ card_style: v as 'card' })} />
        {footer.payments.card_style === 'card' && <ColorField label="Cor dos cartões" value={footer.payments.card_bg} change={card_bg => payments({ card_bg })} />}
        <NumberField label="Altura das imagens" value={footer.payments.height} min={28} max={90} change={height => payments({ height })} />
      </>)}
      {section('trust', 'Selos de confiança', <>
        <Toggle label="Exibir selos de confiança" value={footer.trust.enabled} change={enabled => trust({ enabled })} />
        <p className="text-[11px] text-muted-foreground">Use apenas certificações, avaliações e selos reais, que você tem autorização para exibir.</p>
        <ImageListEditor items={footer.trust.items} onChange={items => trust({ items })} upload={upload} withLink kind="Selo" addLabel="Adicionar selo" />
        <NumberField label="Altura dos selos" value={footer.trust.height} min={28} max={140} change={height => trust({ height })} />
      </>)}
      {section('company', 'Dados da empresa', <>
        {missing.length > 0 && <div className="flex gap-2 rounded-md border border-border bg-secondary p-2.5 text-[11px] text-muted-foreground"><AlertTriangle size={14} className="mt-0.5 shrink-0" /><p>A lei do comércio eletrônico (Decreto 7.962/2013) pede que a loja mostre: {missing.join(', ')}.</p></div>}
        {COMPANY_FIELDS.map(([key, label]) => { const f = footer.company.fields[key] ?? { value: '', show: true }; return <div key={key} className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-medium"><span>{label}</span><Switch aria-label={`Exibir ${label}`} checked={f.show} onCheckedChange={show => company({ fields: { ...footer.company.fields, [key]: { ...f, show } } })} /></div>
          <Input aria-label={label} maxLength={300} value={f.value} onChange={e => company({ fields: { ...footer.company.fields, [key]: { ...f, value: e.target.value } } })} />
          {(key === 'phone' || key === 'whatsapp') && <p className="text-[11px] text-muted-foreground">Inclua o DDD. Para números internacionais, use + e o código do país.</p>}
        </div>; })}
        <Toggle label="Exibir direitos autorais (©)" value={footer.company.show_copyright} change={show_copyright => company({ show_copyright })} />
        <NumberField label="Tamanho do texto" value={footer.company.size} min={10} max={18} change={size => company({ size })} />
      </>)}
      {section('advanced', 'Divisórias', <>
        <p className="text-[11px] font-semibold uppercase text-muted-foreground">Divisórias</p>
        <Toggle label="Exibir divisórias" value={footer.dividers.enabled} change={enabled => dividers({ enabled })} />
        <ColorField label="Cor das divisórias" value={a.divider_color} change={divider_color => appearance({ divider_color })} />
        <NumberField label="Espessura" value={footer.dividers.thickness} min={1} max={4} change={thickness => dividers({ thickness })} />
        <Button variant="ghost" size="sm" className="text-xs" onClick={() => save({ ...createDefaultFooter(draft), model: 'reference', contact: footer.contact, tracking: footer.tracking, legal: footer.legal, text: footer.text, tabs: footer.tabs, socials: footer.socials, payments: footer.payments, trust: footer.trust, partners: footer.partners, company: footer.company, logo: footer.logo, slogan: footer.slogan })}><RefreshCw size={13} />Restaurar cores e espaçamentos padrão</Button>
      </>)}
    </Accordion>
  </div>;
}
