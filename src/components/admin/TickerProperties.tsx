import { useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ChevronDown, Plus, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { HexColorInput } from '@/components/admin/HexColorInput';
import { FONT_OPTIONS } from '@/lib/store-fonts';
import { TICKER_DEFAULTS, TICKER_ICONS, createTickerMessage, type TickerConfig, type TickerMessage } from '@/lib/announcement-ticker';
import { TickerGlyph } from '@/components/sn/AnnouncementTicker';

function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string | undefined }) { return <label className="block space-y-1.5 text-xs font-medium"><span>{label}</span>{children}{hint && <span className="block text-[11px] font-normal text-destructive">{hint}</span>}</label>; }
function Num({ label, value, min, max, step = 1, suffix = 'px', change }: { label: string; value: number; min: number; max: number; step?: number; suffix?: string; change: (v: number) => void }) { return <Field label={`${label} · ${value}${suffix}`}><Slider aria-label={label} value={[value]} min={min} max={max} step={step} onValueChange={v => change(v[0] ?? value)} /></Field>; }
function Color({ label, value, change }: { label: string; value: string; change: (v: string) => void }) { return <Field label={label}><div className="flex gap-2"><input type="color" aria-label={label} value={value} onChange={e => change(e.target.value)} className="size-9 shrink-0 cursor-pointer rounded border border-input bg-background" /><HexColorInput label={label} value={value} onChange={change} className="h-9 flex-1" /></div></Field>; }
function Toggle({ label, value, change }: { label: string; value: boolean; change: (v: boolean) => void }) { return <div className="flex items-center justify-between gap-2 text-xs"><span>{label}</span><Switch aria-label={label} checked={value} onCheckedChange={change} /></div>; }
function Choice({ label, value, options, change }: { label: string; value: string; options: readonly (readonly [string, string])[]; change: (v: string) => void }) { return <Field label={label}><Select value={value} onValueChange={change}><SelectTrigger aria-label={label} className="text-xs"><SelectValue /></SelectTrigger><SelectContent>{options.map(([id, t]) => <SelectItem key={id} value={id}>{t}</SelectItem>)}</SelectContent></Select></Field>; }
function Group({ title, children }: { title: string; children: ReactNode }) { return <div className="space-y-3"><p className="pt-1 text-[11px] font-semibold uppercase text-muted-foreground">{title}</p>{children}</div>; }
const linkOk = (v?: string) => !v || /^\/(?!\/)/.test(v) || /^https:\/\//i.test(v);

function MessageEditor({ m, change, remove }: { m: TickerMessage; change: (v: Partial<TickerMessage>) => void; remove: () => void }) {
  return <div className="space-y-3 border-t border-border p-3">
    <Field label="Texto"><Input maxLength={160} value={m.text} onChange={e => change({ text: e.target.value })} /></Field>
    <Toggle label="Texto em destaque (cor especial)" value={m.highlight === true} change={highlight => change({ highlight })} />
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

/** Grupo "Barra de Avisos Animada" do Cabeçalho. Tudo vai para o rascunho do editor. */
export function TickerProperties({ value, change }: { value: TickerConfig | undefined; change: (v: TickerConfig) => void }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState('');
  const c: TickerConfig = { ...TICKER_DEFAULTS, enabled: false, ...value, mobile: { ...TICKER_DEFAULTS.mobile, ...value?.mobile }, desktop: { ...TICKER_DEFAULTS.desktop, ...value?.desktop } };
  const set = (v: Partial<TickerConfig>) => change({ ...c, ...v });
  const setMsg = (id: string, v: Partial<TickerMessage>) => set({ messages: c.messages.map(m => m.id === id ? { ...m, ...v } : m) });
  const move = (i: number, o: number) => { const n = [...c.messages]; const t = i + o; if (t < 0 || t >= n.length) return; [n[i], n[t]] = [n[t]!, n[i]!]; set({ messages: n }); };
  const linkInvalid = c.messages.some(m => !linkOk(m.link));
  return <div className="rounded-md border border-border">
    <Button type="button" variant="ghost" className="h-11 w-full justify-between px-3 text-[12px] font-bold" aria-expanded={open} onClick={() => setOpen(v => !v)}>Barra de Avisos Animada<ChevronDown size={14} className={open ? 'rotate-180' : ''} /></Button>
    {open && <div className="space-y-4 border-t border-border p-3">
      <Toggle label="Exibir faixa" value={c.enabled} change={enabled => set({ enabled })} />
      {c.enabled && <>
        <Group title="Mensagens">
          {!c.messages.length && <p className="text-[11px] text-muted-foreground">Adicione as mensagens que deseja mostrar. A faixa só aparece com pelo menos uma mensagem ativa.</p>}
          {c.messages.map((m, i) => <div key={m.id} className="rounded-md border border-border">
            <div className="flex items-center gap-1 p-1">
              <div className="flex flex-col"><Button variant="ghost" size="icon" className="size-5" aria-label="Mover para cima" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp size={11} /></Button><Button variant="ghost" size="icon" className="size-5" aria-label="Mover para baixo" disabled={i === c.messages.length - 1} onClick={() => move(i, 1)}><ArrowDown size={11} /></Button></div>
              {m.icon && <span className="shrink-0 text-muted-foreground"><TickerGlyph icon={m.icon} size={14} /></span>}
              <Button variant="ghost" className="min-w-0 flex-1 justify-start px-1 text-xs" aria-expanded={editing === m.id} onClick={() => setEditing(editing === m.id ? '' : m.id)}><span className="truncate">{m.text || 'Mensagem sem texto'}</span><ChevronDown size={13} className="ml-auto shrink-0" /></Button>
              <Switch aria-label={`Ativar ${m.text || 'mensagem'}`} checked={m.enabled} onCheckedChange={enabled => setMsg(m.id, { enabled })} />
            </div>
            {editing === m.id && <MessageEditor m={m} change={v => setMsg(m.id, v)} remove={() => set({ messages: c.messages.filter(x => x.id !== m.id) })} />}
          </div>)}
          <Button variant="outline" size="sm" className="w-full text-xs" disabled={c.messages.length >= 20} onClick={() => { const n = createTickerMessage(); set({ messages: [...c.messages, n] }); setEditing(n.id); }}><Plus size={14} />Adicionar mensagem</Button>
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
          <Toggle label="Letras maiúsculas" value={c.uppercase} change={uppercase => set({ uppercase })} />
          <Choice label="Alinhamento vertical" value={c.align} options={[['top', 'Topo'], ['center', 'Centro'], ['bottom', 'Base']]} change={a => set({ align: a as 'center' })} />
        </Group>
        <Group title="Ícones">
          <Num label="Tamanho dos ícones" value={c.icon_size} min={10} max={28} change={icon_size => set({ icon_size })} />
          <Num label="Espessura do traço" value={c.icon_stroke} min={14} max={30} step={2} suffix="" change={icon_stroke => set({ icon_stroke })} />
          <Toggle label="Ícones preenchidos" value={c.icon_fill} change={icon_fill => set({ icon_fill })} />
          <Num label="Espaço entre ícone e texto" value={c.icon_gap} min={2} max={20} change={icon_gap => set({ icon_gap })} />
          <Choice label="Posição do ícone" value={c.icon_position} options={[['before', 'Antes do texto'], ['after', 'Depois do texto']]} change={p => set({ icon_position: p as 'before' })} />
        </Group>
        <Group title="Cores">
          <Color label="Fundo" value={c.bg} change={bg => set({ bg })} />
          <Color label="Texto" value={c.text_color} change={text_color => set({ text_color })} />
          <Color label="Texto em destaque" value={c.highlight_color} change={highlight_color => set({ highlight_color })} />
          <Color label="Ícones" value={c.icon_color} change={icon_color => set({ icon_color })} />
          <Color label="Separadores" value={c.separator_color} change={separator_color => set({ separator_color })} />
          <Color label="Borda inferior" value={c.border_color} change={border_color => set({ border_color })} />
          <Num label="Espessura da borda inferior" value={c.border_width} min={0} max={4} change={border_width => set({ border_width })} />
        </Group>
        <Group title="Separadores">
          <Choice label="Tipo de separador" value={c.separator} options={[['none', 'Sem separador'], ['dot', 'Ponto •'], ['glow', 'Ponto luminoso ●'], ['bar', 'Barra |'], ['line', 'Linha vertical'], ['star', 'Estrela ★'], ['diamond', 'Losango ◆']]} change={s => set({ separator: s as 'dot' })} />
          {c.separator !== 'none' && <>
            <Num label="Tamanho do separador" value={c.separator_size} min={6} max={28} change={separator_size => set({ separator_size })} />
            <Num label="Espaço extra ao redor" value={c.separator_gap} min={0} max={40} change={separator_gap => set({ separator_gap })} />
          </>}
        </Group>
        <Group title="Efeitos visuais">
          <Toggle label="Brilho discreto nos ícones" value={c.fx_icon_glow} change={fx_icon_glow => set({ fx_icon_glow })} />
          <Toggle label="Brilho nos separadores" value={c.fx_sep_glow} change={fx_sep_glow => set({ fx_sep_glow })} />
          <Toggle label="Brilho no texto em destaque" value={c.fx_text_glow} change={fx_text_glow => set({ fx_text_glow })} />
        </Group>
        <Group title="Tamanho e espaçamento">
          <Num label="Espaço entre mensagens" value={c.gap} min={8} max={120} change={gap => set({ gap })} />
          <Num label="Espaço interno lateral" value={c.padding_x} min={0} max={40} change={padding_x => set({ padding_x })} />
        </Group>
        {(['mobile', 'desktop'] as const).map(d => <div key={d} className="space-y-3 rounded-md bg-muted/40 p-2">
          <p className="text-[11px] font-semibold uppercase text-muted-foreground">{d === 'mobile' ? 'Celular' : 'Computador'}</p>
          <Toggle label={`Exibir no ${d === 'mobile' ? 'celular' : 'computador'}`} value={c[d].enabled} change={enabled => set({ [d]: { ...c[d], enabled } })} />
          <Num label="Altura" value={c[d].height} min={20} max={64} change={height => set({ [d]: { ...c[d], height } })} />
          <Num label="Tamanho da fonte" value={c[d].font_size} min={9} max={20} change={font_size => set({ [d]: { ...c[d], font_size } })} />
          <Num label="Velocidade" value={c[d].speed} min={10} max={200} suffix=" px/s" change={speed => set({ [d]: { ...c[d], speed } })} />
        </div>)}
      </>}
    </div>}
  </div>;
}
