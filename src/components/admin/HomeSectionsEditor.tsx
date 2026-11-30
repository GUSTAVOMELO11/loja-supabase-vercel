import { HexColorInput } from '@/components/admin/HexColorInput';
import { PRODUCT_CARD_MODELS } from '@/components/sn/SnHomeProductCard';
import { useState, type ReactNode } from 'react';
import { DndContext, PointerSensor, KeyboardSensor, useSensor, useSensors, closestCenter, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, useSortable, verticalListSortingStrategy, sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, Copy, Eye, EyeOff, GripVertical, Layers, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Slider } from '@/components/ui/slider';
import { COLLECTION_ICONS, DEFAULT_COLLECTION_ICON } from '@/lib/collection-icons';
import { applyInfoBadgesModel } from '@/lib/info-badges';
import { DEFAULT_CARD_BUTTON, type CardButton, type CompleteCardStyle } from '@/lib/home-sections';
import { resolveCompleteCard } from '@/lib/product-card';
import { resolveHomeSectionTypography, collectionCardName, collectionPath, createHomeSection, homeSectionVisible, removeHomeSection, orderedHomeIds, reorderIds, type HomeSection, type CollectionCard, type SectionLayout } from '@/lib/home-sections';
import type { HomeSettings } from '@/lib/product-types';
import { homeSections, type EditorSection } from '@/lib/theme-editor-registry';
import { FeaturedProductsProperties, type PickerProduct } from './FeaturedProductsProperties';
import { InfoBadgesProperties } from './InfoBadgesProperties';
import { CollectionIndicatorsProperties } from './CollectionIndicatorsProperties';
import { IconBenefitsProperties } from './IconBenefitsProperties';
import { ServiceLocatorProperties } from './ServiceLocatorProperties';
import { TestimonialsProperties, type ReviewProduct } from './TestimonialsProperties';
const SECTION_NAMES={'collection-list':'Lista de Coleções','featured-collection':'Coleção em Destaque','featured-products':'Produtos Destacado','info-badges':'Selos informativos','icon-benefits':'Benefícios com ícones','service-locator':'Localizar Assistência Técnica','testimonials':'Depoimentos (Avaliações)'} as const;
/** Categorias só organizam a biblioteca "Adicionar seção"; depois de adicionada, cada seção fica solta na lista e pode ir para qualquer posição. */
const SECTION_LIBRARY:{id:string;title:string;types:HomeSection['type'][]}[]=[
  {id:'collections',title:'Coleções e produtos',types:['collection-list','featured-collection','featured-products']},
  {id:'support',title:'Informações e Suporte',types:['info-badges','icon-benefits','service-locator','testimonials']},
];

function SortableRow({id, label, children}: {id:string;label:string;children:ReactNode}) {
  const sortable=useSortable({id});
  return <div ref={sortable.setNodeRef} style={{transform:CSS.Transform.toString(sortable.transform),transition:sortable.transition}} className={`flex min-w-0 items-center rounded-md ${sortable.isDragging?'relative z-10 bg-secondary shadow-md':''}`}>
    <Button variant="ghost" size="icon" className="size-7 shrink-0 touch-none" aria-label={`Mover ${label}`} title={`Mover ${label}`} {...sortable.attributes} {...sortable.listeners}><GripVertical size={13}/></Button>{children}
  </div>;
}
function SortableList({ids,onMove,children}: {ids:string[];onMove:(from:string,to:string)=>void;children:ReactNode}) {
  const sensors=useSensors(useSensor(PointerSensor,{activationConstraint:{distance:5}}),useSensor(KeyboardSensor,{coordinateGetter:sortableKeyboardCoordinates}));
  function end(event:DragEndEvent){if(event.over&&event.active.id!==event.over.id)onMove(String(event.active.id),String(event.over.id));}
  return <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={end}><SortableContext items={ids} strategy={verticalListSortingStrategy}>{children}</SortableContext></DndContext>;
}
export function HomeSectionsTree({home,selected,cardId,onSelect,onCard,setHome,onBuiltin}: {home:HomeSettings;selected:string;cardId:string;onSelect:(id:string)=>void;onCard:(section:string,card:string)=>void;setHome:(patch:Partial<HomeSettings>)=>void;onBuiltin:(section:EditorSection)=>void}) {
  const [collapsed,setCollapsed]=useState<string[]>([]);
  const ids=orderedHomeIds(home);
  const sections=home.sections??[],collections=home.collections??[];
  const update=(section:HomeSection)=>setHome({sections:sections.map(s=>s.id===section.id?section:s)});
  return <div className="space-y-1"><SortableList ids={ids} onMove={(from,to)=>setHome({section_order:reorderIds(ids,from,to)})}>{ids.map(id=>{
    const section=sections.find(s=>s.id===id),builtin=homeSections.find(s=>s.id===id);
    const label=section?(section.type==='collection-list'?'Lista de Coleções':(section.type==='service-locator'||section.type==='testimonials')?SECTION_NAMES[section.type]:`${SECTION_NAMES[section.type]}${section.title?' · '+section.title:''}`):builtin?.label??id;
    return <div key={id} className={selected===id?'rounded-md bg-secondary/70':''}>
      <SortableRow id={id} label={label}>
        {section?.type==='collection-list'&&<Button variant="ghost" size="icon" className="size-6 shrink-0" aria-label={`Expandir ${label}`} onClick={()=>setCollapsed(collapsed.includes(id)?collapsed.filter(x=>x!==id):[...collapsed,id])}>{collapsed.includes(id)?<ChevronRight size={12}/>:<ChevronDown size={12}/>}</Button>}
        <Button variant="ghost" className="h-10 min-w-0 flex-1 justify-start gap-1 px-1 text-xs" onClick={()=>section?onSelect(id):builtin&&onBuiltin(builtin)}><Layers size={13} className="shrink-0"/><span className="truncate">{label}</span></Button>
        <Button variant="ghost" size="icon" className="size-7 shrink-0" title="Exibir ou ocultar seção" aria-label={`Visibilidade ${label}`} onClick={()=>section?update({...section,enabled:!section.enabled}):setHome({section_visibility:{...home.section_visibility,[id]:!homeSectionVisible(home,id)},...(id==='home-marquee'?{marquee_enabled:!homeSectionVisible(home,id)}:{}),...(id==='home-benefits'?{benefits_enabled:!homeSectionVisible(home,id)}:{})})}>{homeSectionVisible(home,id)?<Eye size={13}/>:<EyeOff size={13}/>}</Button>
        <Button variant="ghost" size="icon" className="size-7 shrink-0 text-destructive" title="Excluir seção" aria-label={`Excluir ${label}`} onClick={()=>{if(window.confirm(`Excluir a seção “${label}” do rascunho? Produtos e coleções cadastradas serão preservados.`)){setHome(removeHomeSection(home,id));onSelect('header');}}}><Trash2 size={13}/></Button>
      </SortableRow>
      {section?.type==='collection-list'&&!collapsed.includes(id)&&<div className="ml-5 border-l border-border pl-1">
        <SortableList ids={section.cards.map(c=>c.id)} onMove={(from,to)=>{const order=reorderIds(section.cards.map(c=>c.id),from,to);update({...section,cards:order.flatMap(card=>{const found=section.cards.find(c=>c.id===card);return found?[found]:[];})});}}>
          {section.cards.map(card=>{const collection=collections.find(c=>c.id===card.collection_id);const name=collection?collectionCardName(card,collection):'Coleção removida';return <div key={card.id} className={cardId===card.id&&selected===id?'rounded-md bg-secondary':''}><SortableRow id={card.id} label={name}><Button variant="ghost" className="h-9 min-w-0 flex-1 justify-start px-1 text-[11px]" onClick={()=>onCard(id,card.id)}><span className="truncate">{name}</span></Button><Button variant="ghost" size="icon" className="size-7" title="Exibir ou ocultar card" aria-label={`Visibilidade ${name}`} onClick={()=>update({...section,cards:section.cards.map(c=>c.id===card.id?{...c,enabled:!c.enabled}:c)})}>{card.enabled?<Eye size={12}/>:<EyeOff size={12}/>}</Button></SortableRow></div>;})}
        </SortableList>
        <Button variant="ghost" className="h-9 w-full justify-start px-2 text-[11px]" onClick={()=>onCard(id,'add-card')}><Plus size={13}/>Adicionar coleção</Button>
      </div>}
    </div>;
  })}</SortableList></div>;
}
export function HomeSectionPicker({home,setHome,onSelect}: {home:HomeSettings;setHome:(patch:Partial<HomeSettings>)=>void;onSelect:(id:string)=>void}) {
  const [open,setOpen]=useState<string[]>(['support']);
  const removed=homeSections.filter(s=>home.deleted_sections?.includes(s.id));
  function add(type:HomeSection['type']){const created=createHomeSection(type);const section=type==='info-badges'&&!!home.palette_version?applyInfoBadgesModel(created,'grid'):created;setHome({sections:[...(home.sections??[]),section],section_order:[...orderedHomeIds(home),section.id]});onSelect(section.id);}
  const toggle=(id:string)=>setOpen(open.includes(id)?open.filter(x=>x!==id):[...open,id]);
  return <div className="space-y-3"><h3 className="text-sm font-semibold">Adicionar seção</h3><p className="text-[11px] text-muted-foreground">Escolha uma categoria. A seção entra no fim da lista e pode ser arrastada para qualquer posição.</p>
    {SECTION_LIBRARY.map(category=><div key={category.id} className="rounded-md border border-border">
      <button type="button" className="flex w-full items-center justify-between px-3 py-3 text-left text-xs font-semibold" aria-expanded={open.includes(category.id)} onClick={()=>toggle(category.id)}>{category.title}<ChevronDown size={14} className={`transition-transform ${open.includes(category.id)?'rotate-180':''}`}/></button>
      {open.includes(category.id)&&<div className="space-y-2 border-t border-border p-2">{category.types.map(type=><Button key={type} variant="outline" className="h-auto w-full justify-start whitespace-normal py-3 text-left text-xs" onClick={()=>add(type)}><Plus size={15}/>{SECTION_NAMES[type]}</Button>)}</div>}
    </div>)}
    {removed.length>0&&<div className="rounded-md border border-border">
      <button type="button" className="flex w-full items-center justify-between px-3 py-3 text-left text-xs font-semibold" aria-expanded={open.includes('removed')} onClick={()=>toggle('removed')}>Seções removidas<ChevronDown size={14} className={`transition-transform ${open.includes('removed')?'rotate-180':''}`}/></button>
      {open.includes('removed')&&<div className="space-y-2 border-t border-border p-2">{removed.map(s=><Button key={s.id} variant="outline" className="w-full justify-start text-xs" onClick={()=>{setHome({deleted_sections:(home.deleted_sections??[]).filter(id=>id!==s.id),section_visibility:{...home.section_visibility,[s.id]:true},section_order:[...orderedHomeIds(home),s.id]});onSelect(s.id);}}><Plus size={15}/>{s.label}</Button>)}</div>}
    </div>}
  </div>;
}
function Field({label,children}: {label:string;children:ReactNode}) {return <label className="block space-y-2 text-xs font-medium"><span>{label}</span>{children}</label>;}
function Toggle({label,value,onChange}: {label:string;value:boolean;onChange:(value:boolean)=>void}) {return <div className="flex items-center justify-between gap-2 text-xs"><span>{label}</span><Switch aria-label={label} checked={value} onCheckedChange={onChange}/></div>;}
function NumberControl({label,value,min=0,max=80,onChange}: {label:string;value:number;min?:number;max?:number;onChange:(v:number)=>void}) {return <Field label={`${label} · ${value}`}><Slider aria-label={label} value={[value]} min={min} max={max} step={1} onValueChange={values=>onChange(values[0]??value)}/></Field>;}
function Choice({label,value,options,onChange}: {label:string;value:string;options:[string,string][];onChange:(v:string)=>void}) {return <Field label={label}><select aria-label={label} value={value} onChange={e=>onChange(e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-2 text-xs">{options.map(([v,text])=><option key={v} value={v}>{text}</option>)}</select></Field>;}
function Color({label,value,onChange}: {label:string;value:string|undefined;onChange:(v:string)=>void}) {return <Field label={label}><div className="flex gap-2"><input type="color" aria-label={label} value={value??'#ffffff'} onChange={e=>onChange(e.target.value)} className="size-8 cursor-pointer rounded border border-input bg-background"/><HexColorInput label={label} value={value} onChange={onChange} allowEmpty placeholder="Padrão"/><Button variant="ghost" size="sm" className="text-xs" onClick={()=>onChange('')}>Padrão da loja</Button></div></Field>;}
/** Personalização do botão do Modelo 3; vale só para a seção selecionada. */
function CardButtonControls({value,onChange}: {value:CardButton|undefined;onChange:(v:Partial<CardButton>)=>void}) {
  const b=value??{};
  return <div className="space-y-4 rounded-md border border-border p-3"><h4 className="text-xs font-semibold">Botão Adicionar ao carrinho</h4>
    <Field label="Texto do botão"><Input aria-label="Texto do botão" maxLength={40} value={b.label??''} placeholder={DEFAULT_CARD_BUTTON.label} onChange={e=>onChange({label:e.target.value||undefined})}/></Field>
    <Color label="Cor de fundo do botão" value={b.bg} onChange={v=>onChange({bg:v||undefined})}/>
    <Color label="Cor do texto do botão" value={b.text} onChange={v=>onChange({text:v||undefined})}/>
    <Color label="Cor do ícone do carrinho" value={b.icon} onChange={v=>onChange({icon:v||undefined})}/>
    <Color label="Cor da borda do botão" value={b.border_color} onChange={v=>onChange({border_color:v||undefined})}/>
    <NumberControl label="Espessura da borda" value={b.border_width??0} min={0} max={5} onChange={border_width=>onChange({border_width})}/>
    <NumberControl label="Tamanho da fonte" value={b.font_size??14} min={10} max={20} onChange={font_size=>onChange({font_size})}/>
    <NumberControl label="Altura do botão" value={b.height??DEFAULT_CARD_BUTTON.height} min={32} max={64} onChange={height=>onChange({height})}/>
    <NumberControl label="Arredondamento do botão" value={b.radius??DEFAULT_CARD_BUTTON.radius} min={0} max={32} onChange={radius=>onChange({radius})}/>
  </div>;
}
/** Controles do Modelo 4 — Card Completo (só aparência; preços, Pix e avaliações vêm do cadastro). */
function CompleteCardControls({value,onChange,onApplyAll,otherSections}: {value:CompleteCardStyle|undefined;onChange:(v:Partial<CompleteCardStyle>)=>void;onApplyAll:()=>void;otherSections:number}) {
  const c=resolveCompleteCard(value);
  const color=(key:keyof CompleteCardStyle)=>(v:string)=>onChange({[key]:v||undefined});
  return <div className="space-y-4 rounded-md border border-border p-3">
    <h4 className="text-xs font-semibold">Card Completo</h4>
    <p className="text-[11px] text-muted-foreground">Colunas e espaço entre produtos ficam em "Layout" (padrão: 2 no celular e 4 no computador). Cores vazias seguem a paleta da loja.</p>
    <Choice label="Acabamento do selo e botão" value={c.finish} options={[["standard","Simples"],["luminous","Brilhante"]]} onChange={v=>onChange({finish:v as CompleteCardStyle['finish']})}/>
    {otherSections>0&&<Button type="button" size="sm" variant="outline" className="w-full" onClick={onApplyAll}>Usar este card em todas as vitrines ({otherSections+1})</Button>}
    <h5 className="pt-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Card</h5>
    <Color label="Fundo do card" value={value?.bg} onChange={color('bg')}/>
    <Color label="Cor da borda" value={value?.border} onChange={color('border')}/>
    <NumberControl label="Espessura da borda" value={c.border_width} min={0} max={4} onChange={border_width=>onChange({border_width})}/>
    <NumberControl label="Arredondamento" value={c.radius} min={0} max={32} onChange={radius=>onChange({radius})}/>
    <Choice label="Sombra" value={c.shadow} options={[['none','Sem sombra'],['soft','Suave'],['medium','Média']]} onChange={v=>onChange({shadow:v as CompleteCardStyle['shadow']})}/>
    <NumberControl label="Espaçamento interno" value={c.padding} min={4} max={28} onChange={padding=>onChange({padding})}/>
    <Color label="Fundo da seção" value={value?.section_bg} onChange={color('section_bg')}/>
    <h5 className="pt-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Textos e preços</h5>
    <Toggle label="Selo de desconto" value={c.badge_show} onChange={badge_show=>onChange({badge_show})}/>
    {c.badge_show&&<Choice label="Formato do selo" value={c.badge_format} options={[["percent","−48%"],["arrow","↓ 48%"]]} onChange={v=>onChange({badge_format:v as CompleteCardStyle['badge_format']})}/>}
    {c.badge_show&&<><Color label="Fundo do selo" value={value?.badge_bg} onChange={color('badge_bg')}/><Color label="Texto do selo" value={value?.badge_text} onChange={color('badge_text')}/></>}
    <Color label="Cor do nome" value={value?.title_color} onChange={color('title_color')}/>
    <NumberControl label="Nome no celular" value={c.title_size_mobile} min={11} max={22} onChange={title_size_mobile=>onChange({title_size_mobile})}/>
    <NumberControl label="Nome no computador" value={c.title_size_desktop} min={12} max={26} onChange={title_size_desktop=>onChange({title_size_desktop})}/>
    <Toggle label="Mostrar avaliações" value={c.rating_show} onChange={rating_show=>onChange({rating_show})}/>
    <Color label="Cor do preço riscado" value={value?.compare_color} onChange={color('compare_color')}/>
    <Color label="Cor do preço" value={value?.price_color} onChange={color('price_color')}/>
    <NumberControl label="Preço no celular" value={c.price_size_mobile} min={14} max={32} onChange={price_size_mobile=>onChange({price_size_mobile})}/>
    <NumberControl label="Preço no computador" value={c.price_size_desktop} min={16} max={40} onChange={price_size_desktop=>onChange({price_size_desktop})}/>
    <Toggle label="Mostrar valor no Pix" value={c.pix_show} onChange={pix_show=>onChange({pix_show})}/>
    {c.pix_show&&<><Color label="Cor do valor no Pix" value={value?.pix_color} onChange={color('pix_color')}/><p className="-mt-2 text-[11px] text-muted-foreground">Só aparece quando há desconto Pix configurado para o produto ou a loja.</p></>}
    <h5 className="pt-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Botão Adicionar</h5>
    <Toggle label="Mostrar botão" value={c.button_show} onChange={button_show=>onChange({button_show})}/>
    {c.button_show&&<>
      <Field label="Texto do botão"><Input aria-label="Texto do botão do card" maxLength={40} value={value?.button_label??''} placeholder="Adicionar" onChange={e=>onChange({button_label:e.target.value||undefined})}/></Field>
      <Choice label="Estilo" value={c.button_style} options={[['outline','Contorno (fundo branco)'],['solid','Preenchido']]} onChange={v=>onChange({button_style:v as CompleteCardStyle['button_style']})}/>
      <Color label={c.button_style==='outline'?'Cor da borda e do texto':'Cor do botão'} value={value?.button_color} onChange={color('button_color')}/>
      {c.button_style==='outline'&&<Color label="Fundo do botão" value={value?.button_bg} onChange={color('button_bg')}/>}
      <Color label="Cor do texto (opcional)" value={value?.button_text} onChange={color('button_text')}/>
      <NumberControl label="Arredondamento do botão" value={c.button_radius} min={0} max={32} onChange={button_radius=>onChange({button_radius})}/>
      <NumberControl label="Altura no celular" value={c.button_height_mobile} min={28} max={60} onChange={button_height_mobile=>onChange({button_height_mobile})}/>
      <NumberControl label="Altura no computador" value={c.button_height_desktop} min={32} max={64} onChange={button_height_desktop=>onChange({button_height_desktop})}/>
      <NumberControl label="Fonte do botão (computador)" value={c.button_font_size} min={10} max={20} onChange={button_font_size=>onChange({button_font_size})}/>
      <p className="-mt-2 text-[11px] text-muted-foreground">O botão abre a escolha de opções do produto e usa o carrinho de sempre. As fontes seguem a Central de Fontes.</p>
    </>}
  </div>;
}
export function HomeSectionProperties({section,home,setHome,cardId,onCard,onSelect,device,setDevice,storeSlug,onManage,products=[],reviewProducts=[],upload}: {products?:PickerProduct[];reviewProducts?:ReviewProduct[];upload?:(apply:(url:string)=>void,file?:File)=>Promise<void>;section:HomeSection;home:HomeSettings;setHome:(patch:Partial<HomeSettings>)=>void;cardId:string;onCard:(id:string)=>void;onSelect:(id:string)=>void;device:'mobile'|'desktop';setDevice:(d:'mobile'|'desktop')=>void;storeSlug:string;onManage:()=>void}) {
  section = resolveHomeSectionTypography(section);
  const [iconSearch,setIconSearch]=useState(''),[collectionSearch,setCollectionSearch]=useState('');
  const sections=home.sections??[],collections=home.collections??[];
  function patch(values:Partial<HomeSection>){setHome({sections:sections.map(s=>s.id===section.id?{...section,...values,...((values.title_size!==undefined||values.subtitle_size!==undefined)?{font_size_mode:'custom' as const}:{})}:s)});}
  if(section.type==='featured-products')return <FeaturedProductsProperties section={section} products={products} patch={patch} onDelete={()=>{if(window.confirm('Excluir esta seção do rascunho? Os produtos cadastrados serão preservados.')){setHome(removeHomeSection(home,section.id));onSelect('header');}}}/>;
  if(section.type==='info-badges')return <InfoBadgesProperties section={section} patch={patch}/>;
  if(section.type==='icon-benefits')return <IconBenefitsProperties key={section.id} section={section} patch={patch}/>;
  if(section.type==='service-locator')return <ServiceLocatorProperties key={section.id} section={section} patch={patch} onDelete={()=>{if(window.confirm('Excluir a seção “Localizar Assistência Técnica” do rascunho? As outras seções serão preservadas.')){setHome(removeHomeSection(home,section.id));onSelect('header');}}}/>;
  if(section.type==='testimonials')return <TestimonialsProperties key={section.id} section={section} patch={patch} products={products} reviewProducts={reviewProducts} upload={upload} onDelete={()=>{if(window.confirm('Excluir a seção “Depoimentos (Avaliações)” do rascunho? As avaliações dos produtos serão preservadas.')){setHome(removeHomeSection(home,section.id));onSelect('header');}}}/>;
  const card=section.cards.find(c=>c.id===cardId);
  function cardPatch(values:Partial<CollectionCard>){patch({cards:section.cards.map(c=>c.id===cardId?{...c,...values}:c)});}
  const config=section[device];
  function layoutPatch(values:Partial<SectionLayout>){patch({[device]:{...config,...values}});}
  if(cardId==='add-card')return <div className="space-y-4"><h3 className="text-sm font-semibold">Adicionar coleção</h3><Input aria-label="Pesquisar coleções" placeholder="Pesquisar coleções" value={collectionSearch} onChange={e=>setCollectionSearch(e.target.value)}/>{collections.filter(c=>c.title.toLocaleLowerCase().includes(collectionSearch.toLocaleLowerCase())).map(c=><Button key={c.id} variant="outline" className="w-full justify-start" onClick={()=>{const added:CollectionCard={id:crypto.randomUUID(),collection_id:c.id,enabled:true,source:'icon',icon:c.icon||DEFAULT_COLLECTION_ICON};patch({cards:[...section.cards,added]});onCard(added.id);}}><Plus size={14}/>{c.title}</Button>)}{!collections.length&&<Button variant="outline" onClick={onManage}><Plus size={14}/>Criar coleção</Button>}</div>;
  if(card){const collection=collections.find(c=>c.id===card.collection_id);const icon=COLLECTION_ICONS[card.icon||collection?.icon||DEFAULT_COLLECTION_ICON]??COLLECTION_ICONS[DEFAULT_COLLECTION_ICON];const index=section.cards.indexOf(card);function move(offset:number){const target=section.cards[index+offset];if(!target)return;const ids=reorderIds(section.cards.map(c=>c.id),cardId,target.id);patch({cards:ids.flatMap(id=>{const found=section.cards.find(c=>c.id===id);return found?[found]:[];})});}return <div className="space-y-5">
    <Button variant="ghost" className="px-0 text-xs" onClick={()=>onCard('')}><ChevronRight className="rotate-180" size={14}/>Voltar à Lista de Coleções</Button><div className="flex items-center justify-between gap-2"><h3 className="text-sm font-semibold">Coleção {index+1}</h3><Button variant="ghost" size="sm" className="text-destructive" onClick={()=>{patch({cards:section.cards.filter(c=>c.id!==cardId)});onCard('');}}><Trash2 size={14}/>Remover</Button></div>
    <Choice label="Coleção" value={card.collection_id} options={collections.map(c=>[c.id,c.title])} onChange={collection_id=>{const next=collections.find(c=>c.id===collection_id);cardPatch({collection_id,name:undefined,link:undefined,source:'icon',icon:next?.icon||DEFAULT_COLLECTION_ICON});}}/>
    <Field label="Nome personalizado"><Input aria-label="Nome personalizado" placeholder={collection?.title||'Digite um nome'} value={card.name??''} onChange={e=>cardPatch({name:e.target.value})}/></Field>
    <Toggle label="Exibir card" value={card.enabled} onChange={enabled=>cardPatch({enabled})}/>
    <Field label="Ícone da coleção"><Input aria-label="Pesquisar ícones" placeholder="Pesquisar ícones" value={iconSearch} onChange={e=>setIconSearch(e.target.value)}/><div className="grid grid-cols-4 gap-2 pt-1">{Object.entries(COLLECTION_ICONS).filter(([,i])=>i.label.toLocaleLowerCase().includes(iconSearch.toLocaleLowerCase())).map(([id,{Icon,label}])=>{const active=(card.icon||collection?.icon||DEFAULT_COLLECTION_ICON)===id;return <Button key={id} variant={active?'default':'outline'} className="h-auto w-full flex-col gap-1 px-1 py-2 text-[10px] leading-tight" title={label} aria-label={label} aria-pressed={active} onClick={()=>cardPatch({icon:id,source:'icon'})}><Icon size={22}/><span className="w-full truncate">{label}</span></Button>;})}</div><span className="block text-xs text-muted-foreground">Ao clicar no ícone, o cliente abre a coleção “{collection?.title||'selecionada'}”.</span></Field>
    <div className="flex items-center justify-between gap-2"><span className="text-xs">Posição · {index+1}</span><div className="flex gap-1"><Button variant="outline" size="icon" aria-label="Mover card para cima" title="Mover para cima" disabled={index===0} onClick={()=>move(-1)}><ArrowUp size={16}/></Button><Button variant="outline" size="icon" aria-label="Mover card para baixo" title="Mover para baixo" disabled={index===section.cards.length-1} onClick={()=>move(1)}><ArrowDown size={16}/></Button></div></div>
  </div>;}
  return <div className="space-y-5">
    <div className="flex items-start justify-between gap-2"><h3 className="text-sm font-semibold">{section.type==='collection-list'?'Lista de Coleções':'Coleção em Destaque'}</h3><div className="flex"><Button variant="ghost" size="icon" className="size-7" aria-label="Duplicar seção" title="Duplicar seção" onClick={()=>{const copy={...section,id:crypto.randomUUID(),mobile:{...section.mobile},desktop:{...section.desktop},cards:section.cards.map(c=>({...c,id:crypto.randomUUID()}))};const order=orderedHomeIds(home);order.splice(order.indexOf(section.id)+1,0,copy.id);setHome({sections:[...sections,copy],section_order:order});onSelect(copy.id);}}><Copy size={14}/></Button><Button variant="ghost" size="icon" className="size-7 text-destructive" aria-label="Excluir seção" title="Excluir seção" onClick={()=>{if(window.confirm('Excluir esta seção do rascunho? Produtos e coleções cadastradas serão preservados.')){setHome(removeHomeSection(home,section.id));onSelect('header');}}}><Trash2 size={14}/></Button></div></div>
    <Toggle label="Exibir seção" value={section.enabled} onChange={enabled=>patch({enabled})}/>
    {section.type==='collection-list'?<Button variant="outline" className="w-full" onClick={()=>onCard('add-card')}><Plus size={14}/>Adicionar coleção</Button>:<Choice label="Coleção" value={section.collection_id} options={[['','Selecionar coleção'],...collections.map(c=>[c.id,c.title] as [string,string])]} onChange={collection_id=>patch({collection_id})}/>}
    {!collections.length&&<Button variant="outline" onClick={onManage}>Criar coleção</Button>}
    <Field label="Título da seção"><Input aria-label="Título da seção" value={section.title} onChange={e=>patch({title:e.target.value})}/></Field>
    <Field label="Subtítulo da seção"><Input aria-label="Subtítulo da seção" value={section.subtitle} onChange={e=>patch({subtitle:e.target.value})}/></Field>
    <Toggle label="Exibir título" value={section.show_title} onChange={show_title=>patch({show_title})}/><Toggle label="Exibir subtítulo" value={section.show_subtitle} onChange={show_subtitle=>patch({show_subtitle})}/>
    <Choice label="Alinhamento" value={section.align} options={ [['left','Esquerda'],['center','Centro'],['right','Direita']] } onChange={align=>patch({align:align as HomeSection['align']})}/>
    <NumberControl label="Tamanho do título" value={section.title_size} min={12} max={64} onChange={title_size=>patch({title_size})}/><NumberControl label="Tamanho do subtítulo" value={section.subtitle_size} min={10} max={32} onChange={subtitle_size=>patch({subtitle_size})}/>
    <Color label="Cor do título" value={section.title_color} onChange={v=>patch({title_color:v||undefined})}/><Color label="Cor do subtítulo" value={section.subtitle_color} onChange={v=>patch({subtitle_color:v||undefined})}/>
    <NumberControl label="Espaço entre textos" value={section.heading_gap} onChange={heading_gap=>patch({heading_gap})}/><NumberControl label="Espaço até os cards" value={section.content_gap} max={100} onChange={content_gap=>patch({content_gap})}/>
    <div className="space-y-4 border-t border-border pt-4"><div className="grid grid-cols-2 gap-1">{(['mobile','desktop'] as const).map(d=><Button key={d} variant={device===d?'secondary':'outline'} size="sm" onClick={()=>setDevice(d)}>{d==='mobile'?'Celular':'Computador'}</Button>)}</div>
      <Choice label="Modo de exibição" value={config.mode} options={section.type==='collection-list'?[['grid','Grade'],['list','Lista Vertical'],['carousel','Carrossel']]:[['grid','Grade'],['carousel','Carrossel']]} onChange={mode=>layoutPatch({mode:mode as SectionLayout['mode']})}/>
      {config.mode!=='list'&&<NumberControl label={config.mode==='carousel'?'Cards visíveis':'Colunas'} value={config.columns} min={1} max={device==='mobile'?6:12} onChange={columns=>layoutPatch({columns})}/>}
      <NumberControl label="Espaçamento dos cards" value={config.gap} onChange={gap=>layoutPatch({gap})}/>
      {section.type==='featured-collection'&&config.mode==='grid'&&<NumberControl label="Linhas" value={config.rows} min={1} max={50} onChange={rows=>layoutPatch({rows})}/>}
      {config.mode==='carousel'&&<><Toggle label="Exibir setas" value={config.arrows} onChange={arrows=>layoutPatch({arrows})}/>{section.type==='featured-collection'?<CollectionIndicatorsProperties config={config} activeColor={home.collection_icon_color} onChange={layoutPatch}/>:<Toggle label="Exibir indicadores" value={config.dots} onChange={dots=>layoutPatch({dots})}/>}<Toggle label="Navegação por toque" value={config.touch} onChange={touch=>layoutPatch({touch})}/><Toggle label="Reprodução automática" value={config.autoplay} onChange={autoplay=>layoutPatch({autoplay})}/><NumberControl label="Transição (ms)" value={config.speed} min={100} max={2000} onChange={speed=>layoutPatch({speed})}/>{config.autoplay&&<NumberControl label="Intervalo (ms)" value={config.interval} min={1500} max={15000} onChange={interval=>layoutPatch({interval})}/>}</>}
    </div>
    {section.type==='featured-collection'?<div className="space-y-4 border-t border-border pt-4"><Field label="Modelo do card de produto"><div className="grid gap-2">{PRODUCT_CARD_MODELS.map(m=><Button key={m.id} type="button" size="sm" variant={(section.card_model??'model1')===m.id?'default':'outline'} aria-pressed={(section.card_model??'model1')===m.id} onClick={()=>patch({card_model:m.id})}>{m.label}</Button>)}</div></Field>{section.card_model==='model3'&&<CardButtonControls value={section.card_button} onChange={v=>patch({card_button:{...section.card_button,...v}})}/>}{section.card_model==='model4'&&<CompleteCardControls value={section.card_style} onChange={v=>patch({card_style:{...section.card_style,...v}})} otherSections={sections.filter(x=>x.type==='featured-collection'&&x.id!==section.id).length} onApplyAll={()=>{if(window.confirm('Usar o Card Completo, com este mesmo estilo, em todas as vitrines de coleção? Fica só no rascunho até você publicar.'))setHome({sections:sections.map(x=>x.type==='featured-collection'?{...x,card_model:'model4' as const,...(section.card_style?{card_style:section.card_style}:{})}:x)});}}/>}<Field label="Quantidade de produtos"><Input aria-label="Quantidade de produtos" type="number" min={1} max={10000} value={section.product_limit} onChange={e=>patch({product_limit:Math.max(1,Number(e.target.value)||1)})}/></Field><Toggle label="Mostrar preço comparado" value={section.show_compare} onChange={show_compare=>patch({show_compare})}/><Toggle label="Mostrar selo de desconto" value={section.show_discount} onChange={show_discount=>patch({show_discount})}/><Toggle label="Mostrar informações de frete" value={section.show_shipping} onChange={show_shipping=>patch({show_shipping})}/><Toggle label="Mostrar botão Ver mais" value={section.show_more} onChange={show_more=>patch({show_more})}/>{section.show_more&&<Field label="Texto do botão"><Input value={section.more_label} onChange={e=>patch({more_label:e.target.value})}/></Field>}</div>:<div className="space-y-4 border-t border-border pt-4"><h4 className="text-xs font-semibold">Estilo dos cards</h4>
      <Color label="Fundo do card" value={section.background} onChange={v=>patch({background:v||undefined})}/><Color label="Texto do card" value={section.text_color} onChange={v=>patch({text_color:v||undefined})}/><Color label="Cor dos ícones" value={section.icon_color} onChange={v=>patch({icon_color:v||undefined})}/><Color label="Cor dos círculos" value={section.icon_background} onChange={v=>patch({icon_background:v||undefined})}/><Color label="Cor da borda" value={section.border_color} onChange={v=>patch({border_color:v||undefined})}/>
      <Choice label="Estilo das bordas" value={section.border_style??'solid'} options={ [['solid','Contínua'],['dashed','Tracejada'],['dotted','Pontilhada']] } onChange={v=>patch({border_style:v as HomeSection['border_style']})}/>
      <NumberControl label="Espessura da borda" value={section.border_width} max={8} onChange={border_width=>patch({border_width})}/><NumberControl label="Arredondamento" value={section.radius} onChange={radius=>patch({radius})}/><NumberControl label="Espaçamento interno" value={section.padding} onChange={padding=>patch({padding})}/><NumberControl label="Tamanho dos ícones" value={section.icon_size} min={16} max={120} onChange={icon_size=>patch({icon_size})}/>
      <Choice label="Sombra" value={section.shadow} options={ [['none','Nenhuma'],['small','Suave'],['medium','Média']] } onChange={shadow=>patch({shadow:shadow as HomeSection['shadow']})}/>
    </div>}
  </div>;
}
