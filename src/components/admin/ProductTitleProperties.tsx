import { HexColorInput } from '@/components/admin/HexColorInput';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Slider } from '@/components/ui/slider';
import type { HomeSettings } from '@/lib/product-types';
import { resolveTitleDivider, resolveTitleOffset, type TitleDivider } from '@/lib/product-title';

function Num({label, value, min, max, unit = 'px', onChange}: {label: string; value: number; min: number; max: number; unit?: string; onChange: (v: number) => void}) {
  return <label className="block space-y-2 text-xs font-medium"><span>{`${label} · ${value}${unit}`}</span><Slider aria-label={label} value={[value]} min={min} max={max} step={1} onValueChange={v => onChange(v[0] ?? value)}/></label>;
}

/** Painel "Nome do produto" (Página de produto): o título vem do cadastro; aqui só a linha divisória. */
export function ProductTitleProperties({home, setHome, productTitle}: {home: HomeSettings; setHome: (patch: Partial<HomeSettings>) => void; productTitle: string}) {
  const raw = home.product_title;
  const d = resolveTitleDivider(raw);
  const set = (patch: Partial<TitleDivider>) => setHome({product_title: {...(raw ?? {}), divider: {...(raw?.divider ?? {}), ...patch}}});
  const off = resolveTitleOffset(raw);
  const setOff = (patch: {mobile?: number; desktop?: number}) => setHome({product_title: {...(raw ?? {}), offset: {...(raw?.offset ?? {}), ...patch}}});
  return <div className="space-y-5">
    <div><h2 className="text-sm font-semibold">Nome do produto</h2><p className="mt-1 text-xs text-muted-foreground">O nome vem do cadastro do produto.{productTitle ? ` Atual: ${productTitle}` : ''}</p></div>
    <section className="space-y-4 border-t border-border pt-4">
      <h3 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Distância da galeria (topo)</h3>
      <p className="text-xs text-muted-foreground">Aproxima o nome da foto; tudo abaixo (variantes, compra, informações) sobe junto.</p>
      <Num label="Celular" value={off.mobile} min={0} max={40} onChange={v => setOff({mobile: v})}/>
      <Num label="Computador" value={off.desktop} min={0} max={72} onChange={v => setOff({desktop: v})}/>
    </section>
    <section className="space-y-4 border-t border-border pt-4">
      <h3 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Linha divisória inferior</h3>
      <div className="flex items-center justify-between gap-2 text-xs"><span>Exibir linha divisória</span><Switch aria-label="Exibir linha divisória" checked={d.enabled} onCheckedChange={v => set({enabled: v})}/></div>
      {d.enabled && <>
        <label className="block space-y-2 text-xs font-medium"><span>Cor da linha</span>
          <div className="flex gap-2">
            <input type="color" aria-label="Cor da linha" value={d.color} onChange={e => set({color: e.target.value})} className="size-8 cursor-pointer rounded border border-input bg-background"/>
            <HexColorInput label="Cor da linha" value={d.color} onChange={v => set({color: v})} className="flex-1"/>
          </div>
        </label>
        <Num label="Opacidade" value={d.opacity} min={5} max={100} unit="%" onChange={v => set({opacity: v})}/>
        <Num label="Espessura" value={d.thickness} min={1} max={6} onChange={v => set({thickness: v})}/>
        <Num label="Largura" value={d.width} min={10} max={100} unit="%" onChange={v => set({width: v})}/>
        <Num label="Espaçamento superior" value={d.spacing_top} min={0} max={48} onChange={v => set({spacing_top: v})}/>
        <Num label="Espaçamento inferior" value={d.spacing_bottom} min={0} max={48} onChange={v => set({spacing_bottom: v})}/>
      </>}
    </section>
  </div>;
}
