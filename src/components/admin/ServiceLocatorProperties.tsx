import { resolveHomeSectionTypography } from '@/lib/home-sections';
import { HexColorInput } from '@/components/admin/HexColorInput';
import { useState, type ReactNode } from 'react';
import { ChevronDown, Info, MapPin, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { COLLECTION_ICONS } from '@/lib/collection-icons';
import type { HomeSection } from '@/lib/home-sections';
import { DEFAULT_SERVICE_LOCATOR, resolveAssistanceFlow, serviceContactHref, supplierMapHref, type ServiceLocator } from '@/lib/service-locator';

function Field({label,children}:{label:string;children:ReactNode}){return <label className="block space-y-2 text-xs font-medium"><span>{label}</span>{children}</label>;}
export function NumberField({label,value,min=0,max=80,change}:{label:string;value:number;min?:number;max?:number;change:(value:number)=>void}){return <Field label={`${label} · ${value}`}><Slider aria-label={label} value={[value]} min={min} max={max} step={1} onValueChange={v=>change(v[0]??value)}/></Field>;}
function ColorField({label,value,change}:{label:string;value:string;change:(v:string)=>void}){return <Field label={label}><div className="flex gap-2"><input type="color" aria-label={label} value={value} onChange={e=>change(e.target.value)} className="size-9 shrink-0 cursor-pointer rounded border border-input bg-background"/><HexColorInput label={label} value={value} onChange={change} className="h-9 flex-1"/></div></Field>;}
export function Toggle({label,hint,value,change}:{label:string;hint?:string;value:boolean;change:(v:boolean)=>void}){return <div className="flex items-center justify-between gap-3 text-xs"><span><span className="block font-medium">{label}</span>{hint&&<span className="block text-[11px] text-muted-foreground">{hint}</span>}</span><Switch aria-label={label} checked={value} onCheckedChange={change}/></div>;}
export function Choice({label,value,options,change}:{label:string;value:string;options:[string,string][];change:(v:string)=>void}){return <Field label={label}><Select value={value} onValueChange={change}><SelectTrigger aria-label={label}><SelectValue/></SelectTrigger><SelectContent>{options.map(([id,text])=><SelectItem key={id} value={id}>{text}</SelectItem>)}</SelectContent></Select></Field>;}
export function Group({title,open:initial=false,children}:{title:string;open?:boolean;children:ReactNode}){
  const [open,setOpen]=useState(initial);
  return <div className="border-t border-border pt-3"><button type="button" className="flex w-full items-center justify-between text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground" aria-expanded={open} onClick={()=>setOpen(!open)}>{title}<ChevronDown size={14} className={`transition-transform ${open?'rotate-180':''}`}/></button>{open&&<div className="mt-4 space-y-4">{children}</div>}</div>;
}

/**
 * Propriedades da seção "Localizar Assistência Técnica"; tudo vale apenas para esta instância.
 * Usado na Página inicial e nas páginas de produto (que acrescentam os próprios controles em `children`).
 */
export function ServiceLocatorProperties({section,patch,onDelete,showToggle=true,children}:{section:HomeSection;patch:(values:Partial<HomeSection>)=>void;onDelete?:(()=>void)|undefined;showToggle?:boolean;children?:ReactNode}){
  section = resolveHomeSectionTypography(section);
  const [iconSearch,setIconSearch]=useState('');
  const l={...DEFAULT_SERVICE_LOCATOR,...section.locator};
  const flow=resolveAssistanceFlow(l.assistance);
  function set(values:Partial<ServiceLocator>){patch({locator:{...l,...values}});}
  function setFlow(values:Partial<NonNullable<ServiceLocator['assistance']>>){set({assistance:{...flow,...values}});}
  const contactValid=!l.contact_value.trim()||!!serviceContactHref(l);
  return <div className="space-y-5">
    <div className="flex items-start justify-between gap-2"><div className="flex items-center gap-2"><span className="grid size-8 place-items-center rounded-md bg-secondary"><MapPin size={15}/></span><h3 className="text-sm font-semibold leading-tight">Localizar Assistência Técnica</h3></div>{onDelete&&<Button variant="ghost" size="icon" className="size-7 text-destructive" aria-label="Excluir seção" title="Excluir seção" onClick={onDelete}><Trash2 size={14}/></Button>}</div>
    {showToggle&&<Toggle label="Exibir seção" value={section.enabled} change={enabled=>patch({enabled})}/>}
    <div className="flex gap-2 rounded-md border border-border bg-secondary/40 p-3 text-[11px] leading-relaxed text-muted-foreground"><Info size={14} className="mt-0.5 shrink-0"/><p>{flow.enabled ? 'Buscar abre as opções de atendimento dentro desta seção, na Página inicial e nos produtos. Os chamados e anexos ficam privados em Assistência técnica, no painel da loja. A prévia não envia chamados.' : 'O modelo anterior mostra a mensagem configurada ao buscar. Você pode ativar abaixo o fluxo com rede autorizada e chamados.'}</p></div>

    <Group title="Opções de atendimento" open>
      <Toggle label="Ativar rede autorizada e chamados" hint="O mesmo fluxo por CEP funciona na Página inicial e nas páginas de produto." value={flow.enabled} change={enabled=>setFlow({enabled})}/>
      {flow.enabled&&<>
        <Field label="Link do mapa do fornecedor"><Input aria-label="Link do mapa do fornecedor" type="url" maxLength={2000} placeholder="https://..." value={flow.network_url} onChange={e=>setFlow({network_url:e.target.value})}/></Field>
        {flow.network_url.trim()&&!supplierMapHref(flow.network_url)&&<p role="alert" className="text-xs text-destructive">Informe um único link HTTPS válido. Não cole dois endereços juntos.</p>}
        <p className="text-[11px] text-muted-foreground">Consultar rede abre este endereço em outra aba. O CEP não é enviado automaticamente ao fornecedor.</p>
        <Toggle label="Permitir abertura de chamados" value={flow.tickets_enabled} change={tickets_enabled=>setFlow({tickets_enabled})}/>
        {([['options_title','Título das opções'],['options_description','Descrição das opções'],['network_title','Título da rede'],['network_description','Descrição da rede'],['network_button','Texto de Consultar rede'],['ticket_title','Título do chamado'],['ticket_description','Descrição do chamado'],['ticket_button','Texto de Abrir chamado']] as const).map(([key,label])=><Field key={key} label={label}><Input aria-label={label} maxLength={key.endsWith('description')?300:key.endsWith('button')?60:80} value={flow[key]} onChange={e=>setFlow({[key]:e.target.value})}/></Field>)}
        <Field label="Linhas de produto do formulário"><div className="space-y-2">{flow.line_options.map((line,index)=><div key={index} className="flex gap-1"><Input aria-label={`Linha de produto ${index+1}`} maxLength={60} value={line} onChange={e=>setFlow({line_options:flow.line_options.map((v,i)=>i===index?e.target.value:v)})}/><Button type="button" variant="ghost" size="icon" aria-label={`Remover linha ${index+1}`} disabled={flow.line_options.length===1} onClick={()=>setFlow({line_options:flow.line_options.filter((_,i)=>i!==index)})}><Trash2 size={14}/></Button></div>)}<Button type="button" variant="outline" size="sm" disabled={flow.line_options.length>=30} onClick={()=>setFlow({line_options:[...flow.line_options,'Nova linha']})}>Adicionar linha</Button></div></Field>
      </>}
    </Group>

    <Group title="Textos" open>
      <Field label="Título da seção"><Input aria-label="Título da seção" maxLength={160} value={section.title} onChange={e=>patch({title:e.target.value})}/></Field>
      <Field label="Texto descritivo"><Textarea aria-label="Texto descritivo" maxLength={1000} rows={3} value={section.subtitle} onChange={e=>patch({subtitle:e.target.value})}/></Field>
      <Toggle label="Exibir título" value={section.show_title} change={show_title=>patch({show_title})}/>
      <Toggle label="Exibir descrição" value={section.show_subtitle} change={show_subtitle=>patch({show_subtitle})}/>
      <ColorField label="Cor do título" value={section.title_color||'#6a4ba3'} change={title_color=>patch({title_color})}/>
      <ColorField label="Cor da descrição" value={section.subtitle_color||'#3b2c68'} change={subtitle_color=>patch({subtitle_color})}/>
      <NumberField label="Tamanho do título" value={section.title_size} min={12} max={64} change={title_size=>patch({title_size,font_size_mode:'custom'})}/>
      <NumberField label="Tamanho da descrição" value={section.subtitle_size} min={10} max={32} change={subtitle_size=>patch({subtitle_size,font_size_mode:'custom'})}/>
      <Choice label="Alinhamento" value={section.align} options={[['left','Esquerda'],['center','Centro'],['right','Direita']]} change={v=>patch({align:v as HomeSection['align']})}/>
      <NumberField label="Espaço entre título e descrição" value={section.heading_gap} max={80} change={heading_gap=>patch({heading_gap})}/>
    </Group>

    <Group title="Campo de pesquisa">
      <Toggle label="Exibir campo de pesquisa" value={l.show_search} change={show_search=>set({show_search})}/>
      <Field label="Placeholder da busca"><Input aria-label="Placeholder da busca" maxLength={80} value={l.search_placeholder} onChange={e=>set({search_placeholder:e.target.value})}/></Field>
      <Toggle label="Exibir ícone de localização" value={l.show_input_icon} change={show_input_icon=>set({show_input_icon})}/>
      <ColorField label="Cor do campo" value={l.input_bg??'#ffffff'} change={input_bg=>set({input_bg})}/>
      <ColorField label="Cor do texto do campo" value={l.input_text??'#3b2c68'} change={input_text=>set({input_text})}/>
      <ColorField label="Cor da borda do campo" value={l.input_border??'#e4dcef'} change={input_border=>set({input_border})}/>
      <NumberField label="Arredondamento do campo" value={l.input_radius} max={32} change={input_radius=>set({input_radius})}/>
      <Field label="Mensagem ao buscar"><Textarea aria-label="Mensagem ao buscar" maxLength={300} rows={3} value={l.unavailable_message} onChange={e=>set({unavailable_message:e.target.value})}/></Field>
    </Group>

    <Group title="Botão Buscar">
      <Toggle label="Exibir botão Buscar" value={l.show_button} change={show_button=>set({show_button})}/>
      <Field label="Texto do botão"><Input aria-label="Texto do botão" maxLength={40} value={l.button_label} onChange={e=>set({button_label:e.target.value})}/></Field>
      <ColorField label="Cor do botão" value={l.button_bg??'#6a4ba3'} change={button_bg=>set({button_bg})}/>
      <ColorField label="Cor do texto do botão" value={l.button_text??'#ffffff'} change={button_text=>set({button_text})}/>
      <NumberField label="Arredondamento do botão" value={l.button_radius} max={32} change={button_radius=>set({button_radius})}/>
      <NumberField label="Altura do botão e do campo" value={l.button_height} min={36} max={64} change={button_height=>set({button_height})}/>
      <Choice label="Largura do botão" value={l.button_width} options={[['auto','Ao lado do campo'],['full','Largura total, abaixo do campo']]} change={v=>set({button_width:v as ServiceLocator['button_width']})}/>
    </Group>

    <Group title="Card de localização">
      <Toggle label="Exibir card" hint="Mostra o cartão informativo abaixo da busca." value={l.show_card} change={show_card=>set({show_card})}/>
      <Field label="Título do card"><Input aria-label="Título do card" maxLength={120} value={l.card_title} onChange={e=>set({card_title:e.target.value})}/></Field>
      <Field label="Descrição do card"><Textarea aria-label="Descrição do card" maxLength={300} rows={2} value={l.card_description} onChange={e=>set({card_description:e.target.value})}/></Field>
      <Field label="Ícone do card"><Input aria-label="Pesquisar ícones" placeholder="Pesquisar ícones" value={iconSearch} onChange={e=>setIconSearch(e.target.value)}/><div className="grid max-h-56 grid-cols-4 gap-2 overflow-y-auto pt-1">{Object.entries(COLLECTION_ICONS).filter(([,i])=>i.label.toLocaleLowerCase().includes(iconSearch.toLocaleLowerCase())).map(([id,{Icon,label}])=><Button key={id} type="button" variant={l.card_icon===id?'default':'outline'} aria-label={label} title={label} aria-pressed={l.card_icon===id} className="h-auto min-w-0 flex-col px-1 py-2" onClick={()=>set({card_icon:id})}><Icon size={20} strokeWidth={1.6}/><span className="w-full truncate text-[10px]">{label}</span></Button>)}</div></Field>
      <ColorField label="Cor de fundo do card" value={l.card_bg??'#4a3478'} change={card_bg=>set({card_bg})}/>
      <ColorField label="Cor do ícone" value={l.card_icon_color??'#ffffff'} change={card_icon_color=>set({card_icon_color})}/>
      <ColorField label="Cor dos textos do card" value={l.card_text_color??'#ffffff'} change={card_text_color=>set({card_text_color})}/>
      <NumberField label="Altura do card" value={l.card_height} min={120} max={480} change={card_height=>set({card_height})}/>
      <NumberField label="Arredondamento do card" value={l.card_radius} max={48} change={card_radius=>set({card_radius})}/>
      <NumberField label="Espaçamento interno do card" value={l.card_padding} min={8} max={64} change={card_padding=>set({card_padding})}/>
    </Group>

    <Group title="Contato alternativo">
      <Toggle label="Exibir botão de contato" hint="Aparece só com um destino válido. Não altera o WhatsApp flutuante da loja." value={l.show_contact} change={show_contact=>set({show_contact})}/>
      <Field label="Texto do botão de contato"><Input aria-label="Texto do botão de contato" maxLength={60} value={l.contact_label} onChange={e=>set({contact_label:e.target.value})}/></Field>
      <Choice label="Tipo de contato" value={l.contact_type} options={[['whatsapp','WhatsApp'],['phone','Telefone'],['link','Página de atendimento']]} change={v=>set({contact_type:v as ServiceLocator['contact_type']})}/>
      <Field label={l.contact_type==='link'?'Endereço da página (/caminho ou https://)':'Número com DDD'}><Input aria-label="Destino do contato" maxLength={1000} placeholder={l.contact_type==='link'?'/rastrear-pedido':l.contact_type==='whatsapp'?'55 11 90000-0000':'(11) 0000-0000'} value={l.contact_value} onChange={e=>set({contact_value:e.target.value})}/></Field>
      {!contactValid&&<p className="text-[11px] text-destructive">Destino inválido. {l.contact_type==='whatsapp'?'Use o número com código do país e DDD.':l.contact_type==='phone'?'Use o número com DDD.':'Use um endereço interno (/...) ou https://.'}</p>}
      <ColorField label="Cor do botão de contato" value={l.contact_bg??'#25a55f'} change={contact_bg=>set({contact_bg})}/>
      <ColorField label="Cor do texto do contato" value={l.contact_text??'#ffffff'} change={contact_text=>set({contact_text})}/>
    </Group>

    <Group title="Fundo e espaçamento">
      <ColorField label="Cor de fundo da seção" value={section.section_bg||'#f3edf9'} change={section_bg=>patch({section_bg})}/>
      <NumberField label="Largura máxima" value={l.max_width} min={320} max={1200} change={max_width=>set({max_width})}/>
      <NumberField label="Espaço entre os blocos" value={l.gap} min={8} max={64} change={gap=>set({gap})}/>
      <NumberField label="Espaçamento interno" value={section.padding} max={80} change={padding=>patch({padding})}/>
      <NumberField label="Arredondamento das bordas" value={section.radius} max={80} change={radius=>patch({radius})}/>
    </Group>
    {children}
  </div>;
}
