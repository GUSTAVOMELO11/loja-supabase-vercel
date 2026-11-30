import { useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { HexColorInput } from '@/components/admin/HexColorInput';
import { TickerGlyph } from '@/components/sn/AnnouncementTicker';
import { TICKER_ICONS } from '@/lib/announcement-ticker';
import { FONT_OPTIONS } from '@/lib/store-fonts';
import { GALLERY_BADGE_DEFAULTS, type BadgeDevice, type GalleryBadgeConfig } from '@/lib/gallery-badge';
import type { HomeSettings } from '@/lib/product-types';

const F = ({ label, children }: { label: string; children: ReactNode }) => <label className="block space-y-1.5 text-xs font-medium"><span>{label}</span>{children}</label>;
const Num = ({ label, value, min, max, step = 1, suffix = 'px', change }: { label: string; value: number; min: number; max: number; step?: number; suffix?: string; change: (v: number) => void }) =>
  <F label={`${label} · ${value === 0 && suffix === 'px' && (label.startsWith('Altura') || label.startsWith('Largura')) ? 'automática' : `${value}${suffix}`}`}><Slider aria-label={label} value={[value]} min={min} max={max} step={step} onValueChange={v => change(v[0] ?? value)} /></F>;
const Color = ({ label, value, change }: { label: string; value: string; change: (v: string) => void }) =>
  <F label={label}><div className="flex gap-2"><input type="color" aria-label={label} value={value} onChange={e => change(e.target.value)} className="size-9 shrink-0 cursor-pointer rounded border border-input bg-background" /><HexColorInput label={label} value={value} onChange={change} className="h-9 flex-1" /></div></F>;
const Toggle = ({ label, value, change }: { label: string; value: boolean; change: (v: boolean) => void }) =>
  <div className="flex items-center justify-between gap-2 text-xs"><span>{label}</span><Switch aria-label={label} checked={value} onCheckedChange={change} /></div>;
const G = ({ title, children }: { title: string; children: ReactNode }) => <div className="space-y-3"><p className="pt-1 text-[11px] font-semibold uppercase text-muted-foreground">{title}</p>{children}</div>;

/** Grupo expansível "Selo Promocional" dentro de Galeria de imagens e vídeos. */
export function GalleryBadgeProperties({ home, setHome, product }: { home: HomeSettings; setHome: (p: Partial<HomeSettings>) => void; product?: { id: string; name: string } | undefined }) {
  const [open, setOpen] = useState(true);
  const g = home.product_gallery ?? {};
  const own = product ? g.product_badges?.[product.id] : undefined;
  const scope: 'all' | 'product' = own ? 'product' : 'all';
  const raw: GalleryBadgeConfig = (scope === 'product' ? own : g.badge) ?? {};
  const write = (next: GalleryBadgeConfig) => {
    if (scope === 'product' && product) setHome({ product_gallery: { ...g, product_badges: { ...(g.product_badges ?? {}), [product.id]: next } } });
    else setHome({ product_gallery: { ...g, badge: next } });
  };
  const setScope = (s: 'all' | 'product') => {
    if (!product) return;
    const rest = { ...(g.product_badges ?? {}) };
    if (s === 'product') rest[product.id] = { ...(g.badge ?? {}) }; else delete rest[product.id];
    setHome({ product_gallery: { ...g, product_badges: rest } });
  };
  return <section className="space-y-4 border-t border-border pt-4">
    <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex w-full items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Selo Promocional<ChevronDown size={14} className={open ? 'rotate-180' : ''} /></button>
    {open && <div className="space-y-4">
      {product && <div role="radiogroup" aria-label="Aplicar selo em" className="grid grid-cols-2 gap-1 rounded-md border border-border p-1">
        {([['all', 'Todos os produtos'], ['product', 'Só este produto']] as const).map(([id, t]) => <button key={id} type="button" role="radio" aria-checked={scope === id} onClick={() => setScope(id)} className={`rounded px-2 py-1.5 text-[11px] ${scope === id ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-secondary'}`}>{t}</button>)}
      </div>}
      {scope === 'product' && product && <p className="text-[11px] text-muted-foreground">Selo exclusivo de “{product.name}”. Os demais produtos continuam com o selo geral.</p>}
      <GalleryBadgeFields raw={raw} onChange={write} />
    </div>}
  </section>;
}

/** Campos do selo (reutilizados no painel geral e na edição de cada produto). */
export function GalleryBadgeFields({ raw, onChange }: { raw: GalleryBadgeConfig; onChange: (next: GalleryBadgeConfig) => void }) {
  const D = GALLERY_BADGE_DEFAULTS;
  const v = <K extends keyof GalleryBadgeConfig>(k: K) => (raw[k] ?? D[k as keyof typeof D]) as NonNullable<GalleryBadgeConfig[K]>;
  const set = (p: GalleryBadgeConfig) => onChange({ ...raw, ...p });
  const dev = (d: 'mobile' | 'desktop') => ({ ...D[d], ...Object.fromEntries(Object.entries(raw[d] ?? {}).filter(([, x]) => x !== undefined)) }) as BadgeDevice;
  const setDev = (d: 'mobile' | 'desktop', p: Partial<BadgeDevice>) => set({ [d]: { ...(raw[d] ?? {}), ...p } });
  const icon = raw.icon === undefined ? D.icon : raw.icon;
  return <div className="space-y-4">
      <Toggle label="Exibir selo" value={v('enabled')} change={x => set({ enabled: x })} />
      <F label="Texto do selo"><Input aria-label="Texto do selo" value={raw.text ?? ''} maxLength={40} placeholder="Ex.: OFERTA ESPECIAL" onChange={e => set({ text: e.target.value })} /></F>
      {v('enabled') && !raw.text?.trim() && <p className="text-[11px] text-muted-foreground">Digite um texto para o selo aparecer.</p>}
      <G title="Ícone">
        <div className="flex flex-wrap gap-1.5">
          <Button type="button" variant="outline" size="sm" aria-pressed={icon === null} className={`h-9 text-[11px] ${icon === null ? 'border-primary' : ''}`} onClick={() => set({ icon: null })}>Sem ícone</Button>
          {TICKER_ICONS.map(([id, label]) => <Button key={id} type="button" variant="outline" size="icon" aria-label={label} title={label} aria-pressed={icon === id} className={`size-9 ${icon === id ? 'border-primary bg-primary-soft' : ''}`} onClick={() => set({ icon: id })}><TickerGlyph icon={id} size={16} /></Button>)}
        </div>
        <Color label="Cor do ícone" value={v('icon_color')} change={x => set({ icon_color: x })} />
        <Toggle label="Fundo atrás do ícone" value={!!raw.icon_bg} change={x => set({ icon_bg: x ? '#fff1e6' : null })} />
        {raw.icon_bg && <Color label="Cor de fundo do ícone" value={raw.icon_bg} change={x => set({ icon_bg: x })} />}
        <Num label="Espessura do ícone" value={v('icon_stroke')} min={1} max={3} step={0.25} suffix="" change={x => set({ icon_stroke: x })} />
        <Toggle label="Brilho do ícone" value={v('icon_glow')} change={x => set({ icon_glow: x })} />
        {v('icon_glow') && <>
          <Color label="Cor do brilho do ícone" value={v('icon_glow_color')} change={x => set({ icon_glow_color: x })} />
          <Num label="Intensidade do brilho do ícone" value={v('icon_glow_intensity')} min={0} max={24} change={x => set({ icon_glow_intensity: x })} />
          <Num label="Opacidade do brilho do ícone" value={v('icon_glow_opacity')} min={0} max={100} suffix="%" change={x => set({ icon_glow_opacity: x })} />
        </>}
        <Toggle label="Sombra do ícone" value={v('icon_shadow')} change={x => set({ icon_shadow: x })} />
        {v('icon_shadow') && <Num label="Intensidade da sombra do ícone" value={v('icon_shadow_intensity')} min={0} max={100} suffix="%" change={x => set({ icon_shadow_intensity: x })} />}
        <Num label="Espaço entre ícone e texto" value={v('gap')} min={0} max={20} change={x => set({ gap: x })} />
      </G>
      <G title="Pulsação do ícone">
        <Toggle label="Ícone pulsando (discreto)" value={v('icon_pulse')} change={x => set({ icon_pulse: x })} />
        {v('icon_pulse') && <>
          <Num label="Duração de cada pulso" value={v('pulse_speed')} min={0.6} max={4} step={0.1} suffix="s" change={x => set({ pulse_speed: Math.round(x * 10) / 10 })} />
          <Num label="Escala da pulsação" value={v('pulse_scale')} min={100} max={130} suffix="%" change={x => set({ pulse_scale: x })} />
          <Num label="Opacidade durante o pulso" value={v('pulse_opacity')} min={40} max={100} suffix="%" change={x => set({ pulse_opacity: x })} />
          <Toggle label="Brilho durante o pulso" value={v('pulse_glow')} change={x => set({ pulse_glow: x })} />
          <p className="text-[11px] text-muted-foreground">Clientes que pedem menos movimento no aparelho veem o ícone parado.</p>
        </>}
      </G>
      <G title="Texto">
        <Color label="Cor do texto" value={v('text_color')} change={x => set({ text_color: x })} />
        <F label="Fonte"><Select value={v('font')} onValueChange={x => set({ font: x })}><SelectTrigger aria-label="Fonte" className="text-xs"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="inherit">Herdar fonte da loja</SelectItem>{FONT_OPTIONS.filter(o => o.id !== 'current').map(o => <SelectItem key={o.id} value={o.id}>{o.label}</SelectItem>)}</SelectContent></Select></F>
        <Num label="Peso do texto" value={v('weight')} min={400} max={900} step={100} suffix="" change={x => set({ weight: x })} />
        <Num label="Espaçamento entre letras" value={v('letter_spacing')} min={-1} max={4} step={0.1} change={x => set({ letter_spacing: Math.round(x * 10) / 10 })} />
        <Num label="Altura da linha" value={v('line_height')} min={0.8} max={2} step={0.05} suffix="" change={x => set({ line_height: Math.round(x * 100) / 100 })} />
        <Toggle label="Brilho do texto" value={v('text_glow')} change={x => set({ text_glow: x })} />
        {v('text_glow') && <>
          <Color label="Cor do brilho do texto" value={v('text_glow_color')} change={x => set({ text_glow_color: x })} />
          <Num label="Intensidade do brilho do texto" value={v('text_glow_intensity')} min={0} max={24} change={x => set({ text_glow_intensity: x })} />
        </>}
        <Toggle label="Sombra do texto" value={v('text_shadow')} change={x => set({ text_shadow: x })} />
        {v('text_shadow') && <Num label="Intensidade da sombra do texto" value={v('text_shadow_intensity')} min={0} max={100} suffix="%" change={x => set({ text_shadow_intensity: x })} />}
      </G>
      <G title="Fundo e borda">
        <Color label="Cor de fundo do selo" value={v('bg')} change={x => set({ bg: x })} />
        <Num label="Opacidade do fundo" value={v('bg_opacity')} min={0} max={100} suffix="%" change={x => set({ bg_opacity: x })} />
        <Color label="Cor da borda" value={v('border_color')} change={x => set({ border_color: x })} />
        <Num label="Espessura da borda" value={v('border_width')} min={0} max={4} change={x => set({ border_width: x })} />
        <Num label="Arredondamento" value={v('radius')} min={0} max={40} change={x => set({ radius: x })} />
        <Num label="Preenchimento horizontal" value={v('pad_x')} min={0} max={24} change={x => set({ pad_x: x })} />
        <Num label="Preenchimento vertical" value={v('pad_y')} min={0} max={16} change={x => set({ pad_y: x })} />
        <Toggle label="Sombra do selo" value={v('shadow')} change={x => set({ shadow: x })} />
        {v('shadow') && <Num label="Intensidade da sombra do selo" value={v('shadow_intensity')} min={0} max={100} suffix="%" change={x => set({ shadow_intensity: x })} />}
      </G>
      {(['mobile', 'desktop'] as const).map(d => { const c = dev(d); const n = d === 'mobile' ? 'Celular' : 'Computador'; return <G key={d} title={n}>
        <Toggle label={`Exibir no ${n.toLowerCase()}`} value={c.show} change={x => setDev(d, { show: x })} />
        <Num label={`Tamanho do texto (${n})`} value={c.text_size} min={8} max={24} change={x => setDev(d, { text_size: x })} />
        <Num label={`Tamanho do ícone (${n})`} value={c.icon_size} min={8} max={32} change={x => setDev(d, { icon_size: x })} />
        <Num label={`Altura do selo (${n})`} value={c.height} min={0} max={64} change={x => setDev(d, { height: x })} />
        <Num label={`Largura do selo (${n})`} value={c.width} min={0} max={320} change={x => setDev(d, { width: x })} />
        <Num label={`Distância da esquerda (${n})`} value={c.left} min={0} max={60} change={x => setDev(d, { left: x })} />
        <Num label={`Distância de baixo (${n})`} value={c.bottom} min={0} max={60} change={x => setDev(d, { bottom: x })} />
      </G>; })}
  </div>;
}
