import { useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { HexColorInput } from './HexColorInput';
import { FONT_OPTIONS } from '@/lib/store-fonts';
import { resolveVision } from '@/lib/product-purchase';
import { variantModel, withLinkedVariantStyle, type ProductVariantsLook, type VariantGroupLook, type VariantDeviceLook } from '@/lib/product-variants-look';
import type { HomeSettings, VariantGroup } from '@/lib/product-types';

export function ProductVariantsProperties({ home, setHome, groups, device }: { home: HomeSettings; setHome: (p: Partial<HomeSettings>) => void; groups: VariantGroup[]; device: 'mobile' | 'desktop' }) {
 const [selected, select] = useState(''); const [tab, setTab] = useState('group');
 const group = groups.find(g => g.name === selected) ?? groups[0];
 const raw = home.product_purchase?.variants; const legacy = resolveVision(home.product_purchase);
 const l = group ? raw?.groups?.[group.name] ?? {} : {};
 const set = (p: Partial<ProductVariantsLook>) => setHome({product_purchase:{...(home.product_purchase??{enabled:false}),variants:{...raw,...p}}});
 const patchLocal = (p: Partial<VariantGroupLook>) => {if(group)set({groups:{...raw?.groups,[group.name]:{...l,...p}}});};
 const patch = (p: Partial<VariantGroupLook>) => {if(group)set(withLinkedVariantStyle(raw,groups,group.name,p));};
 const d = {...raw?.mobile,...(device==='desktop'?raw?.desktop:{}),...l.mobile,...(device==='desktop'?l.desktop:{})};
 const setD = (p: Partial<VariantDeviceLook>) => {
  const shared = Object.keys(p).every(key=>['font_size','title_size'].includes(key));
  if(shared)patch({[device]:p});else patchLocal({[device]:{...l[device],...p}});
 };
 const field = (label:string, child:ReactNode) => <label className="block space-y-1.5 text-xs"><span>{label}</span>{child}</label>;
 const num = (label:string,value:number,min:number,max:number,change:(v:number)=>void) => field(label,<Input aria-label={label} type="number" min={min} max={max} value={value} className="h-8" onChange={e=>{const v=Number(e.target.value);if(Number.isFinite(v))change(Math.max(min,Math.min(max,Math.round(v))));}}/>);
 const choice = (label:string,value:string,opts:[string,string][],change:(v:string)=>void) => field(label,<select aria-label={label} value={value} onChange={e=>change(e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-2">{opts.map(([v,t])=><option key={v} value={v}>{t}</option>)}</select>);
 const color = (label:string,value:string,change:(v:string)=>void) => field(label,<div className="flex gap-2"><input aria-label={`${label} · seletor`} type="color" value={value} onChange={e=>change(e.target.value)} className="size-8 shrink-0"/><HexColorInput label={label} value={value} onChange={change}/></div>);
 const toggle = (label:string,value:boolean,change:(v:boolean)=>void) => <div className="flex items-center justify-between gap-2 text-xs"><span>{label}</span><Switch aria-label={label} checked={value} onCheckedChange={change}/></div>;
 const fonts:[string,string][]=[['inherit','Herdar fonte da loja'],...FONT_OPTIONS.filter(f=>f.id!=='current').map(f=>[f.id,f.label] as [string,string])];
 const sizes:[keyof VariantDeviceLook,string,number,number,number][]=[['width','Largura (0 = automática)',0,0,600],['height','Altura mínima',legacy.variant_height,32,220],['min_width','Largura mínima',legacy.variant_height*1.5,0,400],['max_width','Largura máxima (0 = disponível)',0,0,600],['columns','Opções por linha (0 = automática)',0,0,8],['gap','Espaço entre botões',8,0,48],['padding_x','Espaço interno horizontal',16,0,48],['padding_y','Espaço interno vertical',6,0,40],['image_size','Tamanho da imagem',32,16,180],['font_size','Tamanho do texto',legacy.variant_font_size,10,32],['title_size','Tamanho do título',legacy.variant_label_size,10,32]];
 const nums:[keyof VariantGroupLook,string,number,number,number][]=[['radius','Arredondamento dos botões',legacy.variant_radius,0,48],['border_width','Espessura da borda',1,0,8],['selected_border_width','Espessura da borda selecionada',2,0,8],['unavailable_border_width','Espessura da borda indisponível',1,0,8],['title_gap','Distância entre título e botões',8,0,40],['text_gap','Espaço entre imagem e texto',8,0,32],['image_radius','Arredondamento da imagem',4,0,40],['unavailable_opacity','Opacidade indisponível (%)',45,20,100]];
 return <div className="space-y-4"><h2 className="text-sm font-semibold">Variantes do produto</h2>
 {toggle('Mostrar variantes na página',raw?.show??legacy.variants_show,v=>set({show:v}))}
 <div className="flex gap-1 border-b border-border pb-2">{[['group','Grupos'],['section','Seção']].map(([id,text])=><Button key={id} variant={tab===id?'secondary':'ghost'} size="sm" onClick={()=>setTab(id??'group')}>{text}</Button>)}</div>
 {tab==='group'?group?<>
 {choice('Grupo de variantes',group.name,groups.map(g=>[g.name,g.label]),select)}
 {toggle('Interligar aparência e fontes entre grupos',raw?.linked_styles!==false,v=>set({linked_styles:v}))}
 {choice('Modelo de apresentação',variantModel(group,l),[['image','Somente imagem'],['name','Somente nome'],['image_name','Imagem + nome']],v=>patchLocal({model:v as VariantGroupLook['model']}))}
 <p className="text-xs text-muted-foreground">{group.options.map(o=>o.label).join(' · ')}</p>
 {toggle('Exibir título do grupo',l.title_show!==false,v=>patch({title_show:v}))}{toggle('Exibir valor selecionado no título',l.value_show!==false,v=>patch({value_show:v}))}
 {choice('Fonte do título',l.title_font??'inherit',fonts,v=>patch({title_font:v}))}{choice('Fonte das opções',l.font??'inherit',fonts,v=>patch({font:v}))}
 {choice('Peso do título',String(l.title_weight??400),[400,500,600,700,800].map(v=>[String(v),String(v)]),v=>patch({title_weight:Number(v)}))}
 {choice('Peso do texto',String(l.weight??500),[400,500,600,700,800].map(v=>[String(v),String(v)]),v=>patch({weight:Number(v)}))}
 {color('Cor do título',l.title_color??legacy.variant_label_color,v=>patch({title_color:v}))}
 {choice('Alinhamento horizontal',l.align??(legacy.title_align==='center'?'center':'left'),[['left','Esquerda'],['center','Centro'],['right','Direita']],v=>patch({align:v as VariantGroupLook['align']}))}
 {choice('Alinhamento vertical',l.vertical_align??'center',[['start','Topo'],['center','Centro'],['end','Base']],v=>patch({vertical_align:v as VariantGroupLook['vertical_align']}))}
 {choice('Posição da imagem',l.image_position??'left',[['left','À esquerda'],['right','À direita'],['top','Acima'],['bottom','Abaixo']],v=>patch({image_position:v as VariantGroupLook['image_position']}))}
 {choice('Proporção da imagem',l.image_ratio??'square',[['square','Quadrada'],['portrait','Vertical'],['landscape','Horizontal']],v=>patch({image_ratio:v as VariantGroupLook['image_ratio']}))}
 {choice('Enquadramento da imagem',l.image_fit??'cover',[['contain','Imagem inteira'],['cover','Preencher']],v=>patch({image_fit:v as VariantGroupLook['image_fit']}))}
 <h3 className="border-t border-border pt-3 text-xs font-semibold">{device==='mobile'?'Celular':'Computador'}</h3>
 {sizes.map(([key,label,fallback,min,max])=><div key={key}>{num(label,Number(d[key]??fallback),min,max,v=>setD({[key]:v}))}</div>)}
 <h3 className="border-t border-border pt-3 text-xs font-semibold">Estados dos botões</h3>
 {([['bg','Fundo normal',legacy.variant_bg],['text','Texto normal',legacy.variant_text],['border','Borda normal',legacy.variant_border],['selected_bg','Fundo selecionado',l.bg??legacy.variant_bg],['selected_text','Texto selecionado',l.text??legacy.variant_text],['selected_border','Borda selecionada',legacy.variant_selected_border],['unavailable_bg','Fundo indisponível',l.bg??legacy.variant_bg],['unavailable_text','Texto indisponível',l.text??legacy.variant_text],['unavailable_border','Borda indisponível',l.border??legacy.variant_border]] as [keyof VariantGroupLook,string,string][]).map(([key,label,fallback])=><div key={key}>{color(label,String(l[key]??fallback),v=>patch({[key]:v}))}</div>)}
 {choice('Tipo de fundo selecionado',l.selected_bg_mode??'solid',[['solid','Cor sólida'],['transparent','Transparente'],['custom','Cor com transparência']],v=>patch({selected_bg_mode:v as VariantGroupLook['selected_bg_mode']}))}
 {l.selected_bg_mode==='custom'&&num('Intensidade do fundo selecionado (%)',l.selected_bg_opacity??100,0,100,v=>patch({selected_bg_opacity:v}))}
 {nums.map(([key,label,fallback,min,max])=><div key={key}>{num(label,Number(l[key]??fallback),min,max,v=>patch({[key]:v}))}</div>)}
 {(['border_style','selected_border_style','unavailable_border_style'] as const).map((key,i)=><div key={key}>{choice(['Estilo da borda normal','Estilo da borda selecionada','Estilo da borda indisponível'][i]??'',l[key]??'solid',[['solid','Contínua'],['dashed','Tracejada'],['dotted','Pontilhada']],v=>patch({[key]:v as 'solid'}))}</div>)}
 <h3 className="border-t border-border pt-3 text-xs font-semibold">Indicador de seleção</h3>
 {toggle('Ativar indicador',l.indicator?.enabled??l.check??false,v=>patch({indicator:{...l.indicator,enabled:v,bg:l.indicator?.bg??l.selected_border??legacy.variant_selected_border,color:l.indicator?.color??'#ffffff'}}))}
 <div className="flex gap-2"><Button size="sm" variant="outline" onClick={()=>set(withLinkedVariantStyle({...raw,linked_styles:true},groups,group.name,{indicator:{...l.indicator,enabled:true,bg:l.indicator?.bg??l.selected_border??legacy.variant_selected_border,color:l.indicator?.color??'#ffffff'}}))}>Ativar em todos</Button><Button size="sm" variant="outline" onClick={()=>set(withLinkedVariantStyle({...raw,linked_styles:true},groups,group.name,{indicator:{enabled:false}}))}>Desativar em todos</Button></div>
 {color('Fundo do indicador',l.indicator?.bg??l.selected_border??legacy.variant_selected_border,v=>patch({indicator:{bg:v}}))}
 {color('Cor do check',l.indicator?.color??'#ffffff',v=>patch({indicator:{color:v}}))}
 {num('Diâmetro do indicador',l.indicator?.size??16,10,32,v=>patch({indicator:{...l.indicator,size:v}}))}
 {field('Espessura do check',<Input aria-label="Espessura do check" type="number" min={1} max={4} step={0.25} value={l.indicator?.stroke??2} onChange={e=>{const v=Number(e.target.value);if(Number.isFinite(v))patch({indicator:{...l.indicator,stroke:Math.max(1,Math.min(4,v))}});}}/>)}
 {choice('Posição do indicador',l.indicator?.position??'top_right',[['top_right','Superior direito'],['top_left','Superior esquerdo'],['bottom_right','Inferior direito'],['bottom_left','Inferior esquerdo']],v=>patch({indicator:{...l.indicator,position:v as NonNullable<VariantGroupLook['indicator']>['position']}}))}
 {num('Deslocamento horizontal do indicador',l.indicator?.x??0,-24,24,v=>patch({indicator:{...l.indicator,x:v}}))}
 {num('Deslocamento vertical do indicador',l.indicator?.y??0,-24,24,v=>patch({indicator:{...l.indicator,y:v}}))}
 {toggle('Riscar opções indisponíveis',l.unavailable_strike!==false,v=>patch({unavailable_strike:v}))}
 {choice('Sombra',l.shadow??'none',[['none','Sem sombra'],['soft','Suave'],['raised','Elevada']],v=>patch({shadow:v as VariantGroupLook['shadow']}))}
 </>:<p className="text-xs text-muted-foreground">Este produto não possui variantes cadastradas.</p>:<>
 {color('Fundo da seção',raw?.bg??'#ffffff',v=>set({bg:v}))}{color('Borda da seção',raw?.border??legacy.variant_border,v=>set({border:v}))}
 {num('Espessura da borda da seção',raw?.border_width??0,0,8,v=>set({border_width:v}))}{num('Arredondamento da seção',raw?.radius??0,0,48,v=>set({radius:v}))}{num('Espaçamento interno da seção',raw?.padding??0,0,48,v=>set({padding:v}))}
 <h3 className="text-xs font-semibold">{device==='mobile'?'Celular':'Computador'}</h3>
 {([['top','Margem superior',0,0,100],['bottom','Margem inferior',0,0,100],['group_gap','Distância entre grupos',legacy.gap,0,80],['area_width','Largura da área (%)',100,20,100]] as [keyof VariantDeviceLook,string,number,number,number][]).map(([key,label,fallback,min,max])=><div key={key}>{num(label,Number((device==='desktop'?raw?.desktop?.[key]:undefined)??raw?.mobile?.[key]??fallback),min,max,v=>set({[device]:{...raw?.[device],[key]:v}}))}</div>)}
 </>}</div>;
}
