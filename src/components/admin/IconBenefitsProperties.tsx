import { HexColorInput } from '@/components/admin/HexColorInput';
import { useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ChevronLeft, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { COLLECTION_ICONS, DEFAULT_COLLECTION_ICON_COLOR } from '@/lib/collection-icons';
import { DEFAULT_BENEFITS_STYLE, type IconBenefit } from '@/lib/icon-benefits';
import type { HomeSection } from '@/lib/home-sections';

function Field({label,children}:{label:string;children:ReactNode}){return <label className="block space-y-2 text-xs font-medium"><span>{label}</span>{children}</label>;}
function NumberField({label,value,min=0,max=80,change}:{label:string;value:number;min?:number;max?:number;change:(value:number)=>void}){return <Field label={`${label} · ${value}`}><Slider aria-label={label} value={[value]} min={min} max={max} step={1} onValueChange={v=>change(v[0]??value)}/></Field>;}
function ColorField({label,value,change}:{label:string;value:string;change:(v:string)=>void}){return <Field label={label}><div className="flex gap-2"><input type="color" aria-label={label} value={value} onChange={e=>change(e.target.value)} className="size-9 shrink-0 cursor-pointer border border-input bg-background"/><HexColorInput label={label} value={value} onChange={change} className="h-9 flex-1"/></div></Field>;}
function Toggle({label,value,change}:{label:string;value:boolean;change:(v:boolean)=>void}){return <div className="flex items-center justify-between gap-2 text-xs"><span>{label}</span><Switch aria-label={label} checked={value} onCheckedChange={change}/></div>;}
function Choice({label,value,options,change}:{label:string;value:string;options:[string,string][];change:(v:string)=>void}){return <Field label={label}><Select value={value} onValueChange={change}><SelectTrigger aria-label={label}><SelectValue/></SelectTrigger><SelectContent>{options.map(([id,text])=><SelectItem key={id} value={id}>{text}</SelectItem>)}</SelectContent></Select></Field>;}

export function IconBenefitsProperties({section,patch}:{section:HomeSection;patch:(values:Partial<HomeSection>)=>void}){
  const [editing,setEditing]=useState(''),[icons,setIcons]=useState(false),[search,setSearch]=useState('');
  const items=section.benefit_items??[],style={...DEFAULT_BENEFITS_STYLE,...section.benefits_style};
  const item=items.find(i=>i.id===editing);
  function itemPatch(values:Partial<IconBenefit>){patch({benefit_items:items.map(i=>i.id===editing?{...i,...values}:i)});}
  function stylePatch(values:Partial<typeof style>){patch({benefits_style:{...style,...values}});}
  function move(id:string,offset:number){const index=items.findIndex(i=>i.id===id),next=[...items];if(index+offset<0||index+offset>=items.length)return;const [found]=next.splice(index,1);if(found){next.splice(index+offset,0,found);patch({benefit_items:next});}}
  if(item)return <div className="space-y-5">
    <Button variant="ghost" className="px-0 text-xs" onClick={()=>{setEditing('');setIcons(false);}}><ChevronLeft size={14}/>Voltar aos benefícios</Button>
    <h3 className="text-sm font-semibold">Editar benefício</h3>
    <Field label="Título"><Input aria-label="Título do benefício" maxLength={160} value={item.title} onChange={e=>itemPatch({title:e.target.value})}/></Field>
    <Field label="Descrição"><Textarea aria-label="Descrição do benefício" maxLength={1000} value={item.description} onChange={e=>itemPatch({description:e.target.value})}/></Field>
    <Toggle label="Exibir benefício" value={item.enabled} change={enabled=>itemPatch({enabled})}/>
    <Button variant="outline" className="w-full" onClick={()=>setIcons(!icons)}>Selecionar ícone</Button>
    {icons&&<><Input aria-label="Pesquisar ícones" placeholder="Pesquisar ícones" value={search} onChange={e=>setSearch(e.target.value)}/><div className="grid grid-cols-4 gap-2">{Object.entries(COLLECTION_ICONS).filter(([,i])=>i.label.toLocaleLowerCase().includes(search.toLocaleLowerCase())).map(([id,{Icon,label}])=><Button key={id} variant={item.icon===id?'default':'outline'} aria-label={label} title={label} aria-pressed={item.icon===id} className="h-auto min-w-0 flex-col px-1 py-2" onClick={()=>itemPatch({icon:id})}><Icon size={22} strokeWidth={1.6}/><span className="w-full truncate text-[10px]">{label}</span></Button>)}</div></>}
    <ColorField label="Cor do ícone" value={item.icon_color||section.icon_color||DEFAULT_COLLECTION_ICON_COLOR} change={icon_color=>itemPatch({icon_color})}/>
    <ColorField label="Cor do título do benefício" value={item.title_color||style.title_color||'#111827'} change={title_color=>itemPatch({title_color})}/>
    <ColorField label="Cor da descrição do benefício" value={item.description_color||style.description_color||'#6b7280'} change={description_color=>itemPatch({description_color})}/>
    <NumberField label="Tamanho do ícone" value={item.icon_size??section.icon_size} min={16} max={80} change={icon_size=>itemPatch({icon_size})}/>
    <NumberField label="Tamanho do título do benefício" value={item.title_size??style.title_size} min={12} max={36} change={title_size=>itemPatch({title_size})}/>
    <NumberField label="Tamanho da descrição do benefício" value={item.description_size??style.description_size} min={10} max={28} change={description_size=>itemPatch({description_size})}/>
    <NumberField label="Distância entre ícone e texto" value={item.gap??style.gap} max={48} change={gap=>itemPatch({gap})}/>
    <NumberField label="Espaçamento do benefício" value={item.spacing??0} change={spacing=>itemPatch({spacing})}/>
    <div className="flex gap-2"><Button variant="outline" size="icon" aria-label="Mover benefício para cima" title="Mover para cima" disabled={items.indexOf(item)===0} onClick={()=>move(item.id,-1)}><ArrowUp size={16}/></Button><Button variant="outline" size="icon" aria-label="Mover benefício para baixo" title="Mover para baixo" disabled={items.indexOf(item)===items.length-1} onClick={()=>move(item.id,1)}><ArrowDown size={16}/></Button><Button variant="ghost" className="text-destructive" onClick={()=>{patch({benefit_items:items.filter(i=>i.id!==item.id)});setEditing('');}}><Trash2 size={14}/>Excluir benefício</Button></div>
  </div>;
  return <div className="space-y-5">
    <h3 className="text-sm font-semibold">Benefícios com ícones</h3>
    <Toggle label="Exibir seção" value={section.enabled} change={enabled=>patch({enabled})}/>
    <div className="space-y-1"><h4 className="text-xs font-semibold">Itens da lista</h4>{items.map((i,index)=>{
      const Icon=COLLECTION_ICONS[i.icon]?.Icon;
      return <div key={i.id} className="flex min-w-0 items-center gap-1 border-b border-border py-1">
        <div className="flex flex-col"><Button variant="ghost" size="icon" className="size-5" aria-label={`Mover ${i.title} para cima`} title="Mover para cima" disabled={index===0} onClick={()=>move(i.id,-1)}><ArrowUp size={11}/></Button><Button variant="ghost" size="icon" className="size-5" aria-label={`Mover ${i.title} para baixo`} title="Mover para baixo" disabled={index===items.length-1} onClick={()=>move(i.id,1)}><ArrowDown size={11}/></Button></div>
        {Icon&&<Icon size={16} strokeWidth={1.6} className="shrink-0"/>}<Button variant="ghost" className="min-w-0 flex-1 justify-start px-1 text-xs" aria-label={`Editar ${i.title}`} onClick={()=>setEditing(i.id)}><span className="truncate">{i.title}</span><Pencil size={12} className="ml-auto shrink-0"/></Button><Button variant="ghost" size="icon" className="size-7 shrink-0 text-destructive" title="Remover benefício" aria-label={`Remover ${i.title}`} onClick={()=>patch({benefit_items:items.filter(b=>b.id!==i.id)})}><Trash2 size={13}/></Button>
      </div>;
    })}<Button variant="outline" className="w-full" onClick={()=>{const added:IconBenefit={id:crypto.randomUUID(),enabled:true,icon:'shield-check',title:'Novo benefício',description:''};patch({benefit_items:[...items,added]});setEditing(added.id);}}><Plus size={14}/>Adicionar item</Button></div>
    <div className="space-y-4 border-t border-border pt-4"><h4 className="text-xs font-semibold">Estilo da seção</h4>
      <Toggle label="Acabamento brilhante" value={style.finish==='luminous'} change={enabled=>stylePatch({finish:enabled?'luminous':'standard'})}/>
      {style.finish==='luminous'&&<>
        <NumberField label="Arredondamento dos cartões" value={style.card_radius??16} max={32} change={card_radius=>stylePatch({card_radius})}/>
        <NumberField label="Espaço interno dos cartões" value={style.card_padding??18} min={8} max={32} change={card_padding=>stylePatch({card_padding})}/>
      </>}
      <Field label="Título da seção"><Input aria-label="Título da seção" value={section.title} maxLength={160} onChange={e=>patch({title:e.target.value})}/></Field>
      <Toggle label="Exibir título" value={section.show_title} change={show_title=>patch({show_title})}/>
      <ColorField label="Cor do título principal" value={section.title_color||'#111827'} change={title_color=>patch({title_color})}/>
      <NumberField label="Tamanho do título principal" value={section.title_size} min={12} max={64} change={title_size=>patch({title_size})}/>
      <Choice label="Peso da fonte do título" value={style.heading_weight} options={[['400','Regular'],['500','Médio'],['600','Seminegrito'],['700','Negrito'],['800','Extra negrito']]} change={v=>stylePatch({heading_weight:v as typeof style.heading_weight})}/>
      <Choice label="Alinhamento geral" value={section.align} options={[['left','Esquerda'],['center','Centro'],['right','Direita']]} change={v=>patch({align:v as HomeSection['align']})}/>
      <NumberField label="Espaçamento abaixo do título" value={section.content_gap} max={100} change={content_gap=>patch({content_gap})}/>
      <ColorField label="Cor de fundo" value={section.section_bg||'#ffffff'} change={section_bg=>patch({section_bg})}/>
      <ColorField label="Cor dos ícones" value={section.icon_color||DEFAULT_COLLECTION_ICON_COLOR} change={icon_color=>patch({icon_color})}/>
      <ColorField label="Cor dos títulos dos benefícios" value={style.title_color||'#111827'} change={title_color=>stylePatch({title_color})}/>
      <ColorField label="Cor das descrições" value={style.description_color||'#6b7280'} change={description_color=>stylePatch({description_color})}/>
      <NumberField label="Tamanho dos ícones" value={section.icon_size} min={16} max={80} change={icon_size=>patch({icon_size})}/>
      <NumberField label="Tamanho dos títulos dos benefícios" value={style.title_size} min={12} max={36} change={title_size=>stylePatch({title_size})}/>
      <NumberField label="Tamanho das descrições" value={style.description_size} min={10} max={28} change={description_size=>stylePatch({description_size})}/>
      <NumberField label="Espaçamento entre itens" value={style.spacing} change={spacing=>stylePatch({spacing})}/>
      <NumberField label="Distância entre ícones e textos" value={style.gap} max={48} change={gap=>stylePatch({gap})}/>
      <NumberField label="Espaçamento superior" value={style.padding_top} max={120} change={padding_top=>stylePatch({padding_top})}/>
      <NumberField label="Espaçamento inferior" value={style.padding_bottom} max={120} change={padding_bottom=>stylePatch({padding_bottom})}/>
      <NumberField label="Colunas no computador" value={section.desktop.columns} min={1} max={4} change={columns=>patch({desktop:{...section.desktop,columns}})}/>
    </div>
  </div>;
}
