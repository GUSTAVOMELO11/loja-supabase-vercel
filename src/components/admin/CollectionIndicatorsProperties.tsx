import { HexColorInput } from '@/components/admin/HexColorInput';
import { useEffect, useState } from 'react';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Slider } from '@/components/ui/slider';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DEFAULT_COLLECTION_ICON_COLOR } from '@/lib/collection-icons';
import { DEFAULT_COLLECTION_INDICATORS, type SectionLayout } from '@/lib/home-sections';

function IndicatorColor({label,value,onChange}: {label:string;value:string;onChange:(value:string)=>void}) {
  return <label className="block space-y-2 text-xs font-medium"><span>{label}</span><div className="flex min-w-0 gap-2">
    <input type="color" aria-label={label} value={value} onChange={e=>onChange(e.target.value)} className="size-9 shrink-0 cursor-pointer rounded border border-input bg-background"/>
    <HexColorInput label={label} value={value} onChange={onChange} className="h-9 flex-1"/>
  </div></label>;
}
export function CollectionIndicatorsProperties({config,activeColor,onChange}: {config:SectionLayout;activeColor?:string|undefined;onChange:(values:Partial<SectionLayout>)=>void}) {
  const indicators={...DEFAULT_COLLECTION_INDICATORS,...config.indicators};
  function patch(values:Partial<NonNullable<SectionLayout['indicators']>>){onChange({indicators:{...indicators,...values}});}
  return <div className="space-y-4 border-t border-border pt-4">
    <h4 className="text-xs font-semibold">Indicadores do carrossel</h4>
    <div className="flex items-center justify-between gap-2 text-xs"><span>Exibir indicadores</span><Switch aria-label="Exibir indicadores" checked={config.dots} onCheckedChange={dots=>onChange({dots,...(dots&&!config.indicators?{indicators}: {})})}/></div>
    <label className="block space-y-2 text-xs font-medium"><span>Estilo dos indicadores</span><Select value={config.indicators?.style??'dots'} onValueChange={style=>patch({style:style==='bars'?'bars':'dots'})}><SelectTrigger aria-label="Estilo dos indicadores"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="bars">Barras horizontais</SelectItem><SelectItem value="dots">Modelo atual (bolinhas)</SelectItem></SelectContent></Select></label>
    {config.indicators?.style==='bars'&&<>
      <IndicatorColor label="Cor da barra ativa" value={indicators.active_color||activeColor||DEFAULT_COLLECTION_ICON_COLOR} onChange={active_color=>patch({active_color})}/>
      <IndicatorColor label="Cor das barras inativas" value={indicators.inactive_color||'#c8ccd0'} onChange={inactive_color=>patch({inactive_color})}/>
      {([
        ['height','Altura das barras',1,12], ['width','Largura dos indicadores',12,200],
        ['gap','Espaçamento entre as barras',0,24], ['distance','Distância até os indicadores',0,100],
        ['radius','Arredondamento das extremidades',0,12],
      ] as const).map(([key,label,min,max])=><label key={key} className="block space-y-2 text-xs font-medium"><span>{label} · {indicators[key]} px</span><Slider aria-label={label} value={[indicators[key]]} min={min} max={max} step={1} onValueChange={values=>patch({[key]:values[0]??indicators[key]})}/></label>)}
    </>}
  </div>;
}