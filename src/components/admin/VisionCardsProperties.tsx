import type { ReactNode } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { HexColorInput } from '@/components/admin/HexColorInput';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Slider } from '@/components/ui/slider';
import { BenefitIcon } from '@/components/sn/BenefitIcon';
import { BENEFIT_ICON_OPTIONS, type BenefitIconStyle } from '@/lib/benefit-icons';
import { resolveVisionCards, VISION_MAX_BENEFITS, type VisionBenefit, type VisionCards, type VisionCardsConfig } from '@/lib/product-purchase';

const MAX_BENEFITS = VISION_MAX_BENEFITS;
const ICON_STYLES: Array<{ id: BenefitIconStyle; label: string }> = [
  { id: 'line', label: 'Simples' }, { id: 'minimal', label: 'Minimalista' }, { id: '3d', label: '3D realista' },
];
/** Atalhos: só preenchem texto; o lojista adiciona apenas o que a loja realmente oferece. */
const PRESETS: Array<Omit<VisionBenefit, 'id'>> = [
  { icon: 'truck', title: 'Frete Grátis', subtitle: 'para todo o Brasil' },
  { icon: 'shield', title: 'Compra Segura', subtitle: 'Dados protegidos' },
  { icon: 'rotate-both', title: '7 Dias', subtitle: 'para arrependimento' },
];
const uid = () => `b${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

function Field({ label, children }: { label: string; children: ReactNode }) { return <label className="block space-y-2 text-xs font-medium"><span>{label}</span>{children}</label>; }
function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) { return <div className="flex items-center justify-between gap-2 text-xs"><span>{label}</span><Switch aria-label={label} checked={value} onCheckedChange={onChange} /></div>; }
function Num({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void }) { return <Field label={`${label} · ${value}px`}><Slider aria-label={label} value={[value]} min={min} max={max} step={1} onValueChange={v => onChange(v[0] ?? value)} /></Field>; }
function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: Array<{ id: T; label: string }>; onChange: (v: T) => void }) {
  return <div className="space-y-2 text-xs font-medium"><span>{label}</span><div role="radiogroup" aria-label={label} className="grid gap-1 rounded-md bg-secondary p-1" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
    {options.map(o => <button key={o.id} type="button" role="radio" aria-checked={value === o.id} onClick={() => onChange(o.id)} className={`rounded px-1.5 py-1.5 text-[11px] leading-tight ${value === o.id ? 'bg-background font-semibold shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}>{o.label}</button>)}
  </div></div>;
}
function Color({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return <Field label={label}><div className="flex gap-2"><input type="color" aria-label={label} value={value} onChange={e => onChange(e.target.value)} className="size-8 cursor-pointer rounded border border-input bg-background" /><HexColorInput label={label} value={value} onChange={onChange} className="flex-1" /></div></Field>;
}

/** Grupo "Estilo dos Cards" do Tema Vision (Compra e pagamento). Desligado = layout atual. */
export function VisionCardsProperties({ value, textColor = '#1f1f1f', onChange }: { value: VisionCardsConfig | undefined; textColor?: string; onChange: (next: VisionCardsConfig) => void }) {
  const c = resolveVisionCards(value);
  const set = (patch: Partial<VisionCards>) => onChange({ ...(value ?? {}), ...patch });
  const list = value?.benefits ?? [];
  const setList = (benefits: VisionBenefit[]) => set({ benefits });
  const edit = (id: string, patch: Partial<VisionBenefit>) => setList(list.map(b => (b.id === id ? { ...b, ...patch } : b)));
  const move = (i: number, d: number) => { const n = [...list]; const j = i + d; if (j < 0 || j >= n.length) return; [n[i], n[j]] = [n[j]!, n[i]!]; setList(n); };
  const add = (preset?: Omit<VisionBenefit, 'id'>) => list.length < MAX_BENEFITS && setList([...list, { id: uid(), ...(preset ?? { icon: 'truck', title: '', subtitle: '' }) }]);

  return <section className="space-y-4 border-t border-border pt-4">
    <h3 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Estilo dos Cards</h3>
    <Toggle label="Ativar cards" value={c.enabled} onChange={v => set({ enabled: v })} />
    {c.enabled && <>
      <Toggle label="Card de preço" value={c.price_show} onChange={v => set({ price_show: v })} />
      <Toggle label="Card de benefícios" value={c.benefits_show} onChange={v => set({ benefits_show: v })} />
      <Toggle label="Card de opções de pagamento" value={c.methods_show} onChange={v => set({ methods_show: v })} />
      <Color label="Cor de fundo" value={c.bg} onChange={v => set({ bg: v })} />
      <Color label="Cor da borda" value={c.border_color} onChange={v => set({ border_color: v })} />
      <Num label="Espessura da borda" value={c.border_width} min={0} max={4} onChange={v => set({ border_width: v })} />
      <Num label="Arredondamento dos cantos" value={c.radius} min={0} max={32} onChange={v => set({ radius: v })} />
      <Num label="Espaçamento interno" value={c.padding} min={8} max={32} onChange={v => set({ padding: v })} />
      <Num label="Distância entre os cards" value={c.gap} min={6} max={32} onChange={v => set({ gap: v })} />
      <Color label="Cor geral dos ícones" value={c.icon_color} onChange={v => set({ icon_color: v })} />

      {c.benefits_show && <div className="space-y-3 rounded-md border border-border p-3">
        <p className="text-xs font-semibold">Aparência dos benefícios</p>
        <Segmented label="Layout" value={c.benefits_layout} options={[{ id: 'inline', label: 'Ícone ao lado' }, { id: 'stacked', label: 'Modelo 1 · ícone acima' }]} onChange={v => set({ benefits_layout: v })} />
        <Segmented label="Estilo dos ícones" value={c.benefits_icon_style} options={ICON_STYLES} onChange={v => set({ benefits_icon_style: v })} />
        <Num label="Tamanho dos ícones" value={c.benefits_icon_size ?? 24} min={16} max={44} onChange={v => set({ benefits_icon_size: v })} />
        {c.benefits_icon_style !== 'line' && <Color label="Fundo do selo dos ícones" value={c.benefits_badge_bg} onChange={v => set({ benefits_badge_bg: v })} />}
        <Color label="Cor dos títulos" value={c.benefits_title_color ?? textColor} onChange={v => set({ benefits_title_color: v })} />
        <Color label="Cor das descrições" value={c.benefits_text_color ?? textColor} onChange={v => set({ benefits_text_color: v })} />
        <Num label="Tamanho dos títulos" value={c.benefits_title_size ?? 13} min={10} max={18} onChange={v => set({ benefits_title_size: v })} />
        <Num label="Tamanho das descrições" value={c.benefits_text_size ?? 12} min={9} max={16} onChange={v => set({ benefits_text_size: v })} />
        <Toggle label="Títulos em maiúsculas" value={c.benefits_uppercase} onChange={v => set({ benefits_uppercase: v })} />
        {c.benefits_layout === 'stacked' && <Toggle label="Linha abaixo do título" value={c.benefits_title_line} onChange={v => set({ benefits_title_line: v })} />}
        <Toggle label="Divisórias verticais" value={c.benefits_dividers} onChange={v => set({ benefits_dividers: v })} />
        <Segmented label="No celular" value={c.benefits_mobile_cols} options={[{ id: 'all', label: 'Todos lado a lado' }, { id: '2', label: '2 por linha' }]} onChange={v => set({ benefits_mobile_cols: v })} />
      </div>}

      {c.benefits_show && <div className="space-y-3 rounded-md border border-border p-3">
        <p className="text-xs font-semibold">Benefícios ({list.length}/{MAX_BENEFITS})</p>
        <p className="text-[11px] text-muted-foreground">Adicione só benefícios que sua loja realmente oferece. Sem benefícios ativos, o card fica oculto.</p>
        {list.map((b, i) => {
          const active = b.enabled !== false;
          return <div key={b.id} className={`space-y-2 rounded-md border border-border p-2 ${active ? '' : 'opacity-60'}`}>
            <div className="flex items-center gap-1">
              <BenefitIcon id={b.icon} style="line" color={b.color ?? c.icon_color} size={18} />
              <span className="flex-1 truncate text-xs font-medium">{b.title || 'Sem título'}</span>
              <Switch aria-label={active ? 'Desativar benefício' : 'Ativar benefício'} checked={active} onCheckedChange={v => edit(b.id, { enabled: v })} className="mr-1 scale-90" />
              <Button type="button" size="icon" variant="ghost" className="size-7" aria-label="Mover para cima" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp size={14} /></Button>
              <Button type="button" size="icon" variant="ghost" className="size-7" aria-label="Mover para baixo" disabled={i === list.length - 1} onClick={() => move(i, 1)}><ArrowDown size={14} /></Button>
              <Button type="button" size="icon" variant="ghost" className="size-7 text-destructive" aria-label="Remover benefício" onClick={() => setList(list.filter(x => x.id !== b.id))}><Trash2 size={14} /></Button>
            </div>
            <Input aria-label="Título do benefício" placeholder="Título (ex.: Compra Segura)" maxLength={40} value={b.title} onChange={e => edit(b.id, { title: e.target.value })} className="h-8 text-xs" />
            <Input aria-label="Descrição do benefício" placeholder="Descrição (opcional)" maxLength={60} value={b.subtitle ?? ''} onChange={e => edit(b.id, { subtitle: e.target.value })} className="h-8 text-xs" />
            <div className="grid grid-cols-5 gap-1" role="radiogroup" aria-label="Ícone do benefício">
              {BENEFIT_ICON_OPTIONS.map(o => <button key={o.id} type="button" role="radio" aria-checked={b.icon === o.id} aria-label={o.label} title={o.label} onClick={() => edit(b.id, { icon: o.id })} className={`grid h-11 place-items-center rounded border ${b.icon === o.id ? 'border-primary bg-primary/10' : 'border-border hover:bg-secondary'}`}><BenefitIcon id={o.id} style={c.benefits_icon_style} color={b.color ?? c.icon_color} size={c.benefits_icon_style === 'line' ? 18 : 15} badgeBg={c.benefits_badge_bg} /></button>)}
            </div>
            <Color label="Cor deste ícone" value={b.color ?? c.icon_color} onChange={v => edit(b.id, { color: v })} />
            {b.color && <button type="button" className="text-[11px] text-muted-foreground underline" onClick={() => edit(b.id, { color: undefined })}>Usar a cor geral dos ícones</button>}
          </div>;
        })}
        {list.length < MAX_BENEFITS && <>
          <Button type="button" variant="outline" size="sm" className="w-full gap-1" onClick={() => add()}><Plus size={14} /> Adicionar benefício</Button>
          <div className="flex flex-wrap gap-1">{PRESETS.filter(p => !list.some(b => b.title === p.title)).map(p => <Button key={p.title} type="button" variant="secondary" size="sm" className="h-7 text-[11px]" onClick={() => add(p)}>+ {p.title}</Button>)}</div>
        </>}
      </div>}
      <p className="text-[11px] text-muted-foreground">Valores, parcelas e Pix continuam vindo das regras reais da loja.</p>
    </>}
  </section>;
}
