import { HexColorInput } from '@/components/admin/HexColorInput';
import { useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Slider } from '@/components/ui/slider';
import type { HomeSection, SectionLayout } from '@/lib/home-sections';

export type PickerProduct = { id: string; title: string; image?: string | null };
function Field({label,children}:{label:string;children:ReactNode}){return <label className="block space-y-2 text-xs font-medium"><span>{label}</span>{children}</label>;}
function Toggle({label,value,onChange}:{label:string;value:boolean;onChange:(v:boolean)=>void}){return <div className="flex items-center justify-between gap-2 text-xs"><span>{label}</span><Switch aria-label={label} checked={value} onCheckedChange={onChange}/></div>;}
function Color({label,value,onChange}:{label:string;value:string|undefined;onChange:(v:string)=>void}){return <Field label={label}><div className="flex items-center gap-2"><input type="color" aria-label={label} value={value??'#ffffff'} onChange={e=>onChange(e.target.value)} className="size-8 cursor-pointer rounded border border-input bg-background"/><HexColorInput label={label} value={value} onChange={onChange}/></div></Field>;}
function Num({label,value,min,max,onChange}:{label:string;value:number;min:number;max:number;onChange:(v:number)=>void}){return <Field label={`${label} · ${value}`}><Slider aria-label={label} value={[value]} min={min} max={max} step={1} onValueChange={v=>onChange(v[0]??value)}/></Field>;}
const Group=({title,children}:{title:string;children:ReactNode})=><div className="space-y-4 border-t border-border pt-4"><h4 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{title}</h4>{children}</div>;

export function FeaturedProductsProperties({section,products,patch,onDelete}:{section:HomeSection;products:PickerProduct[];patch:(v:Partial<HomeSection>)=>void;onDelete:()=>void}){
  const [adding,setAdding]=useState(false),[search,setSearch]=useState('');
  const ids=section.product_ids??[];
  const byId=new Map(products.map(p=>[p.id,p]));
  const carousel=section.mobile;
  function car(v:Partial<SectionLayout>){patch({mobile:{...carousel,...v},desktop:{...section.desktop,...v}});}
  function move(i:number,d:number){const j=i+d;if(j<0||j>=ids.length)return;const next=[...ids];[next[i],next[j]]=[next[j]!,next[i]!];patch({product_ids:next});}
  const term=search.trim().toLocaleLowerCase();
  return <div className="space-y-5">
    <div className="flex items-center justify-between"><h3 className="text-sm font-semibold">Produtos Destacado</h3><Button variant="ghost" size="icon" className="size-7 text-destructive" aria-label="Excluir seção" onClick={onDelete}><Trash2 size={14}/></Button></div>
    <Toggle label="Exibir seção" value={section.enabled} onChange={enabled=>patch({enabled})}/>
    <Group title="Conteúdo">
      <Field label="Título principal"><Input value={section.title} onChange={e=>patch({title:e.target.value})}/></Field>
      <Field label="Texto destacado"><Input value={section.highlight??''} onChange={e=>patch({highlight:e.target.value})}/></Field>
      <div className="grid grid-cols-2 gap-3"><Color label="Cor do título" value={section.title_color} onChange={title_color=>patch({title_color})}/><Color label="Cor do destaque" value={section.highlight_color} onChange={highlight_color=>patch({highlight_color})}/></div>
      <Toggle label="Destaque em itálico" value={section.highlight_italic??true} onChange={highlight_italic=>patch({highlight_italic})}/>
      <Num label="Tamanho do título" value={section.title_size} min={18} max={56} onChange={title_size=>patch({title_size})}/>
      <Field label="Alinhamento"><select value={section.align} onChange={e=>patch({align:e.target.value as HomeSection['align']})} className="h-9 w-full rounded-md border border-input bg-background px-2 text-xs"><option value="left">Esquerda</option><option value="center">Centro</option><option value="right">Direita</option></select></Field>
      <Toggle label="Link “Ver todos os produtos”" value={section.show_more} onChange={show_more=>patch({show_more})}/>
      {section.show_more&&<><Field label="Texto do link"><Input value={section.more_label} onChange={e=>patch({more_label:e.target.value})}/></Field>
        <Field label="Endereço do link"><Input placeholder="/loja/sua-loja/colecao/ofertas" value={section.more_link??''} onChange={e=>patch({more_link:e.target.value})}/></Field>
        <Color label="Cor do link" value={section.more_color} onChange={more_color=>patch({more_color})}/></>}
    </Group>
    <Group title={`Produtos · ${ids.length}`}>
      {ids.map((id,i)=>{const p=byId.get(id);return <div key={id} className="flex items-center gap-2 rounded-md border border-border p-1.5">
        {p?.image?<img src={p.image} alt="" className="size-9 rounded object-cover"/>:<div className="size-9 rounded bg-muted"/>}
        <span className="min-w-0 flex-1 truncate text-xs">{p?.title??'Produto indisponível'}</span>
        <Button variant="ghost" size="icon" className="size-7" aria-label="Mover para cima" disabled={i===0} onClick={()=>move(i,-1)}><ArrowUp size={13}/></Button>
        <Button variant="ghost" size="icon" className="size-7" aria-label="Mover para baixo" disabled={i===ids.length-1} onClick={()=>move(i,1)}><ArrowDown size={13}/></Button>
        <Button variant="ghost" size="icon" className="size-7 text-destructive" aria-label="Remover da seção" onClick={()=>patch({product_ids:ids.filter(x=>x!==id)})}><X size={13}/></Button>
      </div>;})}
      {adding?<div className="space-y-2 rounded-md border border-border p-2">
        <div className="flex gap-2"><Input autoFocus placeholder="Pesquisar produtos" autoComplete="off" value={search} onChange={e=>setSearch(e.target.value)}/><Button variant="ghost" size="icon" aria-label="Fechar" onClick={()=>setAdding(false)}><X size={14}/></Button></div>
        <div className="max-h-64 space-y-1 overflow-y-auto">{products.filter(p=>!ids.includes(p.id)&&(!term||p.title.toLocaleLowerCase().includes(term))).map(p=><button key={p.id} type="button" onClick={()=>patch({product_ids:[...ids,p.id]})} className="flex w-full items-center gap-2 rounded p-1.5 text-left text-xs hover:bg-secondary">
          {p.image?<img src={p.image} alt="" className="size-8 rounded object-cover"/>:<div className="size-8 rounded bg-muted"/>}<span className="flex-1 truncate">{p.title}</span><Plus size={13}/></button>)}</div>
      </div>:<Button variant="outline" className="w-full" onClick={()=>setAdding(true)}><Plus size={14}/>Adicionar produto</Button>}
    </Group>
    <Group title="Aparência">
      <Color label="Cor de fundo da seção" value={section.section_bg} onChange={section_bg=>patch({section_bg})}/>
      <Field label="Texto do botão"><Input value={section.button_label??''} onChange={e=>patch({button_label:e.target.value})}/></Field>
      <div className="grid grid-cols-2 gap-3"><Color label="Cor do botão" value={section.button_bg} onChange={button_bg=>patch({button_bg})}/><Color label="Texto do botão" value={section.button_text} onChange={button_text=>patch({button_text})}/></div>
      <Num label="Arredondamento do botão" value={section.button_radius??8} min={0} max={40} onChange={button_radius=>patch({button_radius})}/>
      <Num label="Altura do botão" value={section.button_size??48} min={36} max={72} onChange={button_size=>patch({button_size})}/>
      <Toggle label="Gradiente inferior" value={section.gradient_enabled!==false} onChange={gradient_enabled=>patch({gradient_enabled})}/>
      {section.gradient_enabled!==false&&<div className="grid grid-cols-2 gap-3"><Color label="Cor inicial" value={section.gradient_from} onChange={gradient_from=>patch({gradient_from})}/><Color label="Cor final" value={section.gradient_to} onChange={gradient_to=>patch({gradient_to})}/></div>}
    </Group>
    <Group title="Carrossel">
      <Toggle label="Reprodução automática" value={carousel.autoplay} onChange={autoplay=>car({autoplay})}/>
      {carousel.autoplay&&<Field label="Intervalo de troca"><select value={carousel.interval} onChange={e=>car({interval:Number(e.target.value)})} className="h-9 w-full rounded-md border border-input bg-background px-2 text-xs">{[2,5,8,10].map(n=><option key={n} value={n*1000}>{n} segundos</option>)}</select></Field>}
      <Toggle label="Setas" value={carousel.arrows} onChange={arrows=>car({arrows})}/>
      <Toggle label="Bolinhas indicadoras" value={carousel.dots} onChange={dots=>car({dots})}/>
    </Group>
  </div>;
}
