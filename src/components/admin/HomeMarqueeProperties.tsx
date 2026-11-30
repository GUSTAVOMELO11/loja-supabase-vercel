import { useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ChevronDown, Copy, Plus, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { HexColorInput } from '@/components/admin/HexColorInput';
import { FONT_OPTIONS } from '@/lib/store-fonts';
import { TICKER_ICONS } from '@/lib/announcement-ticker';
import { MARQUEE_LOOK_DEFAULTS, createMarqueeItem, resolveMarqueeSpacing, type MarqueeItem, type MarqueeLook } from '@/lib/home-marquee';
import { TickerGlyph } from '@/components/sn/AnnouncementTicker';
import type { HomeSettings } from '@/lib/product-types';

function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string | undefined }) { return <label className="block space-y-1.5 text-xs font-medium"><span>{label}</span>{children}{hint && <span className="block text-[11px] font-normal text-destructive">{hint}</span>}</label>; }
function Num({ label, value, min, max, step = 1, suffix = 'px', change }: { label: string; value: number; min: number; max: number; step?: number; suffix?: string; change: (v: number) => void }) { return <Field label={`${label} · ${value}${suffix}`}><Slider aria-label={label} value={[value]} min={min} max={max} step={step} onValueChange={v => change(v[0] ?? value)} /></Field>; }
function Color({ label, value, change }: { label: string; value: string; change: (v: string) => void }) { return <Field label={label}><div className="flex gap-2"><input type="color" aria-label={label} value={value} onChange={e => change(e.target.value)} className="size-9 shrink-0 cursor-pointer rounded border border-input bg-background" /><HexColorInput label={label} value={value} onChange={change} className="h-9 flex-1" /></div></Field>; }
function Toggle({ label, value, change }: { label: string; value: boolean; change: (v: boolean) => void }) { return <div className="flex items-center justify-between gap-2 text-xs"><span>{label}</span><Switch aria-label={label} checked={value} onCheckedChange={change} /></div>; }
function Choice({ label, value, options, change }: { label: string; value: string; options: readonly (readonly [string, string])[]; change: (v: string) => void }) { return <Field label={label}><Select value={value} onValueChange={change}><SelectTrigger aria-label={label} className="text-xs"><SelectValue /></SelectTrigger><SelectContent>{options.map(([id, t]) => <SelectItem key={id} value={id}>{t}</SelectItem>)}</SelectContent></Select></Field>; }
function Group({ title, children }: { title: string; children: ReactNode }) { return <div className="space-y-3"><p className="pt-1 text-[11px] font-semibold uppercase text-muted-foreground">{title}</p>{children}</div>; }
const linkOk = (v?: string) => !v || /^\/(?!\/)/.test(v) || /^https:\/\//i.test(v);

function ItemEditor({ m, change, remove }: { m: MarqueeItem; change: (v: Partial<MarqueeItem>) => void; remove: () => void }) {
  return <div className="space-y-3 border-t border-border p-3">
    <Field label="Texto"><Input maxLength={120} value={m.text} onChange={e => change({ text: e.target.value })} /></Field>
    <Field label="Cor de destaque (opcional)">
      <div className="flex gap-2">
        <input type="color" aria-label="Cor de destaque" value={m.highlight ?? '#ff4fa3'} onChange={e => change({ highlight: e.target.value })} className="size-9 shrink-0 cursor-pointer rounded border border-input bg-background" />
        <HexColorInput label="Cor de destaque" value={m.highlight ?? '#ff4fa3'} onChange={v => change({ highlight: v })} className="h-9 flex-1" />
        {m.highlight && <Button variant="ghost" size="icon" className="size-9" aria-label="Remover destaque" onClick={() => change({ highlight: undefined })}><X size={14} /></Button>}
      </div>
    </Field>
    <div className="space-y-1.5 text-xs font-medium"><span>Ícone</span>
      <div className="grid grid-cols-6 gap-1">
        <Button type="button" variant="outline" size="icon" className={`size-9 ${m.icon === null ? 'border-primary bg-primary-soft' : ''}`} aria-label="Sem ícone" title="Sem ícone" onClick={() => change({ icon: null })}><X size={14} /></Button>
        {TICKER_ICONS.map(([id, label]) => <Button key={id} type="button" variant="outline" size="icon" aria-label={label} title={label} aria-pressed={m.icon === id} className={`size-9 ${m.icon === id ? 'border-primary bg-primary-soft' : ''}`} onClick={() => change({ icon: id })}><TickerGlyph icon={id} size={16} /></Button>)}
      </div>
    </div>
    <Field label="Link (opcional)" hint={linkOk(m.link) ? undefined : 'Use /pagina ou https://'}><Input placeholder="/rastrear-pedido ou https://" maxLength={1000} value={m.link ?? ''} onChange={e => change({ link: e.target.value || undefined })} /></Field>
    <Button variant="ghost" size="sm" className="text-xs text-destructive" onClick={remove}><Trash2 size={13} />Excluir mensagem</Button>
  </div>;
}

/**
 * Painel da seção "Texto rolante" da Página Inicial. O modo avançado (marquee_look)
 * só é gravado quando o lojista ativa "Aparência avançada"; desativando, a faixa
 * volta a usar as configurações clássicas, que nunca são apagadas.
 */
export function HomeMarqueeProperties({ home, setHome }: { home: HomeSettings; setHome: (patch: Partial<HomeSettings>) => void }) {
  const [editing, setEditing] = useState('');
  const look = home.marquee_look;
  const advanced = !!look;
  const spacing = resolveMarqueeSpacing(home);
  const setSpacing = (device: 'mobile' | 'desktop', value: number) => setHome({
    marquee_spacing: { ...spacing, [device]: value },
    ...(home.banner_layout?.[device]?.bottom !== undefined ? { banner_layout: { ...home.banner_layout, [device]: { ...home.banner_layout[device], bottom: value } } } : {}),
  });
  const c: MarqueeLook = { ...MARQUEE_LOOK_DEFAULTS, ...look, items: look?.items ?? [], mobile: { ...MARQUEE_LOOK_DEFAULTS.mobile, ...look?.mobile }, desktop: { ...MARQUEE_LOOK_DEFAULTS.desktop, ...look?.desktop } };
  const set = (v: Partial<MarqueeLook>) => setHome({ marquee_look: { ...c, ...v } });
  const setItem = (id: string, v: Partial<MarqueeItem>) => set({ items: c.items.map(m => m.id === id ? { ...m, ...v } : m) });
  const move = (i: number, o: number) => { const n = [...c.items]; const t = i + o; if (t < 0 || t >= n.length) return; [n[i], n[t]] = [n[t]!, n[i]!]; set({ items: n }); };
  const duplicate = (i: number) => { const src = c.items[i]; if (!src || c.items.length >= 12) return; const copy = { ...src, id: crypto.randomUUID() }; const n = [...c.items]; n.splice(i + 1, 0, copy); set({ items: n }); };
  const enableAdvanced = () => setHome({ marquee_look: { ...c, items: (home.marquee_items ?? []).filter(t => t.trim()).map(t => ({ ...createMarqueeItem(t) })) } });
  const linkInvalid = c.items.some(m => !linkOk(m.link));

  return <div className="space-y-4">
    <Toggle label="Exibir texto rolante" value={home.marquee_enabled !== false} change={v => setHome({ marquee_enabled: v })} />
    <Group title="Distância do banner (topo)">
      {(['mobile', 'desktop'] as const).map(device => <div key={device} className="space-y-2">
        <Num label={`Distância do banner — ${device === 'mobile' ? 'Celular' : 'Computador'}`} value={home.banner_layout?.[device]?.bottom ?? spacing[device]} min={0} max={40} change={value => setSpacing(device, value)} />
        <Button type="button" variant="outline" size="sm" className="text-xs" onClick={() => setSpacing(device, 0)}>Colar no banner — {device === 'mobile' ? 'Celular' : 'Computador'}</Button>
      </div>)}
    </Group>
    <Group title="Cores da faixa">
      <Color label="Cor de fundo" value={home.marquee_bg ?? '#111111'} change={v => setHome({ marquee_bg: v })} />
      <Color label="Cor do texto" value={home.marquee_text ?? '#ffffff'} change={v => setHome({ marquee_text: v })} />
    </Group>
    <Toggle label="Aparência avançada (ícones, separadores, efeitos)" value={advanced} change={v => { if (v) enableAdvanced(); else if (confirm('Voltar à aparência simples? Suas mensagens e cores clássicas continuam salvas.')) setHome({ marquee_look: undefined }); }} />
    {!advanced && <p className="text-[11px] text-muted-foreground">No modo simples, edite as mensagens abaixo. Ative a aparência avançada para ícones, separadores, efeitos e controles por dispositivo.</p>}
    {!advanced && <Group title="Mensagens">
      {(home.marquee_items ?? []).map((item, i) => (
        <div key={i} className="flex gap-1">
          <Input value={item} onChange={e => { const next = [...(home.marquee_items ?? [])]; next[i] = e.target.value; setHome({ marquee_items: next }); }} className="text-xs" />
          <Button type="button" size="icon" variant="ghost" aria-label="Remover" onClick={() => setHome({ marquee_items: (home.marquee_items ?? []).filter((_, j) => j !== i) })}><Trash2 size={14} /></Button>
        </div>
      ))}
      <Button type="button" size="sm" variant="outline" onClick={() => setHome({ marquee_items: [...(home.marquee_items ?? []), 'Nova mensagem'] })}><Plus size={14} />Adicionar texto</Button>
    </Group>}
    {advanced && <>
      <Group title="Mensagens">
        {!c.items.length && <p className="text-[11px] text-muted-foreground">Adicione as mensagens que deseja mostrar.</p>}
        {c.items.map((m, i) => <div key={m.id} className="rounded-md border border-border">
          <div className="flex items-center gap-1 p-1">
            <div className="flex flex-col"><Button variant="ghost" size="icon" className="size-5" aria-label="Mover para cima" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp size={11} /></Button><Button variant="ghost" size="icon" className="size-5" aria-label="Mover para baixo" disabled={i === c.items.length - 1} onClick={() => move(i, 1)}><ArrowDown size={11} /></Button></div>
            {m.icon && <span className="shrink-0 text-muted-foreground"><TickerGlyph icon={m.icon} size={14} /></span>}
            <Button variant="ghost" className="min-w-0 flex-1 justify-start px-1 text-xs" aria-expanded={editing === m.id} onClick={() => setEditing(editing === m.id ? '' : m.id)}><span className="truncate">{m.text || 'Mensagem sem texto'}</span><ChevronDown size={13} className="ml-auto shrink-0" /></Button>
            <Button variant="ghost" size="icon" className="size-6" aria-label="Duplicar mensagem" title="Duplicar" onClick={() => duplicate(i)}><Copy size={12} /></Button>
            <Switch aria-label={`Ativar ${m.text || 'mensagem'}`} checked={m.enabled} onCheckedChange={enabled => setItem(m.id, { enabled })} />
          </div>
          {editing === m.id && <ItemEditor m={m} change={v => setItem(m.id, v)} remove={() => set({ items: c.items.filter(x => x.id !== m.id) })} />}
        </div>)}
        <Button variant="outline" size="sm" className="w-full text-xs" disabled={c.items.length >= 12} onClick={() => { const n = createMarqueeItem(); set({ items: [...c.items, n] }); setEditing(n.id); }}><Plus size={14} />Adicionar mensagem</Button>
        {linkInvalid && <p className="text-[11px] text-destructive">Corrija os links inválidos antes de publicar.</p>}
      </Group>
      <Group title="Animação">
        <Toggle label="Animar faixa" value={c.animate} change={animate => set({ animate })} />
        <Toggle label="Pausar movimento" value={c.paused} change={paused => set({ paused })} />
        <Choice label="Direção" value={c.direction} options={[['rtl', 'Direita → esquerda'], ['ltr', 'Esquerda → direita']]} change={d => set({ direction: d as 'rtl' })} />
      </Group>
      <Group title="Tipografia">
        <Choice label="Fonte" value={c.font} options={FONT_OPTIONS.map(o => [o.id, o.label] as const)} change={font => set({ font })} />
        <Num label="Peso da fonte" value={c.font_weight} min={400} max={900} step={100} suffix="" change={font_weight => set({ font_weight })} />
        <Num label="Espaçamento entre letras" value={c.letter_spacing} min={0} max={6} suffix="" change={letter_spacing => set({ letter_spacing })} />
        <Num label="Altura da linha" value={c.line_height} min={10} max={20} suffix="" change={line_height => set({ line_height })} />
        <Toggle label="Letras maiúsculas" value={c.uppercase} change={uppercase => set({ uppercase })} />
        <Choice label="Alinhamento vertical" value={c.align} options={[['top', 'Topo'], ['center', 'Centro'], ['bottom', 'Base']]} change={a => set({ align: a as 'center' })} />
      </Group>
      <Group title="Ícones">
        <Toggle label="Exibir ícones" value={c.icons_visible} change={icons_visible => set({ icons_visible })} />
        <Num label="Espessura do traço" value={c.icon_stroke} min={14} max={30} step={2} suffix="" change={icon_stroke => set({ icon_stroke })} />
        <Num label="Espaço entre ícone e texto" value={c.icon_gap} min={2} max={20} change={icon_gap => set({ icon_gap })} />
        <Choice label="Posição do ícone" value={c.icon_position} options={[['before', 'Antes do texto'], ['after', 'Depois do texto']]} change={p => set({ icon_position: p as 'before' })} />
      </Group>
      <Group title="Cores">
        <Color label="Ícones" value={c.icon_color} change={icon_color => set({ icon_color })} />
        <Color label="Separadores" value={c.separator_color} change={separator_color => set({ separator_color })} />
        <Color label="Borda superior" value={c.border_top_color} change={border_top_color => set({ border_top_color })} />
        <Num label="Espessura da borda superior" value={c.border_top_width} min={0} max={4} change={border_top_width => set({ border_top_width })} />
        <Color label="Borda inferior" value={c.border_bottom_color} change={border_bottom_color => set({ border_bottom_color })} />
        <Num label="Espessura da borda inferior" value={c.border_bottom_width} min={0} max={4} change={border_bottom_width => set({ border_bottom_width })} />
      </Group>
      <Group title="Separadores">
        <Choice label="Tipo de separador" value={c.separator} options={[['none', 'Sem separador'], ['dot', 'Ponto •'], ['circle', 'Círculo ○'], ['glow', 'Ponto luminoso ●'], ['bar', 'Barra |'], ['line', 'Linha vertical'], ['star', 'Estrela ★'], ['diamond', 'Losango ◆']]} change={s => set({ separator: s as 'star' })} />
        {c.separator !== 'none' && <>
          <Num label="Tamanho do separador" value={c.separator_size} min={6} max={28} change={separator_size => set({ separator_size })} />
          <Num label="Espaço extra ao redor" value={c.separator_gap} min={0} max={40} change={separator_gap => set({ separator_gap })} />
        </>}
      </Group>
      <Group title="Efeitos visuais">
        <Toggle label="Brilho discreto nos ícones" value={c.fx_icon_glow} change={fx_icon_glow => set({ fx_icon_glow })} />
        <Toggle label="Brilho nos separadores" value={c.fx_sep_glow} change={fx_sep_glow => set({ fx_sep_glow })} />
        <Toggle label="Sombra suave nos textos" value={c.fx_text_shadow} change={fx_text_shadow => set({ fx_text_shadow })} />
      </Group>
      <Group title="Tamanho e espaçamento">
        <Num label="Espaço entre mensagens" value={c.gap} min={8} max={120} change={gap => set({ gap })} />
        <Num label="Espaço interno vertical" value={c.padding_y} min={0} max={24} change={padding_y => set({ padding_y })} />
      </Group>
      {(['mobile', 'desktop'] as const).map(d => <div key={d} className="space-y-3 rounded-md bg-muted/40 p-2">
        <p className="text-[11px] font-semibold uppercase text-muted-foreground">{d === 'mobile' ? 'Celular' : 'Computador'}</p>
        <Toggle label={`Exibir no ${d === 'mobile' ? 'celular' : 'computador'}`} value={c[d].enabled} change={enabled => set({ [d]: { ...c[d], enabled } })} />
        <Num label="Altura da faixa" value={c[d].height} min={24} max={80} change={height => set({ [d]: { ...c[d], height } })} />
        <Num label="Tamanho da fonte" value={c[d].font_size} min={10} max={24} change={font_size => set({ [d]: { ...c[d], font_size } })} />
        <Num label="Tamanho dos ícones" value={c[d].icon_size} min={10} max={28} change={icon_size => set({ [d]: { ...c[d], icon_size } })} />
        <Num label="Velocidade" value={c[d].speed} min={10} max={200} suffix=" px/s" change={speed => set({ [d]: { ...c[d], speed } })} />
        <Num label="Espaço interno lateral" value={c[d].padding_x} min={0} max={40} change={padding_x => set({ [d]: { ...c[d], padding_x } })} />
      </div>)}
    </>}
  </div>;
}
