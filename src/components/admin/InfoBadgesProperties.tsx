import { HexColorInput } from '@/components/admin/HexColorInput';
import { useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ChevronRight, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Slider } from '@/components/ui/slider';
import { COLLECTION_ICONS, DEFAULT_COLLECTION_ICON } from '@/lib/collection-icons';
import { reorderIds, type HomeSection, type InfoBadge } from '@/lib/home-sections';
import { applyInfoBadgesModel } from '@/lib/info-badges';

function Field({label, children}: {label: string; children: ReactNode}) {return <label className="block space-y-2 text-xs font-medium"><span>{label}</span>{children}</label>;}
function Toggle({label, value, onChange}: {label: string; value: boolean; onChange: (value: boolean) => void}) {return <div className="flex items-center justify-between gap-2 text-xs"><span>{label}</span><Switch aria-label={label} checked={value} onCheckedChange={onChange}/></div>;}
function NumberControl({label, value, min = 0, max = 80, onChange}: {label: string; value: number; min?: number; max?: number; onChange: (v: number) => void}) {return <Field label={`${label} · ${value}`}><Slider aria-label={label} value={[value]} min={min} max={max} step={1} onValueChange={values => onChange(values[0] ?? value)}/></Field>;}
function Color({label, value, onChange}: {label: string; value: string | undefined; onChange: (v: string) => void}) {
  return <Field label={label}><div className="flex gap-2"><input type="color" aria-label={label} value={value || '#ffffff'} onChange={e => onChange(e.target.value)} className="size-8 cursor-pointer rounded border border-input bg-background"/><HexColorInput label={label} value={value} onChange={onChange} allowEmpty placeholder="Padrão"/></div></Field>;
}

/** Painel de propriedades da seção "Selos informativos". */
export function InfoBadgesProperties({section, patch}: {section: HomeSection; patch: (values: Partial<HomeSection>) => void}) {
  const [editing, setEditing] = useState('');
  const [iconSearch, setIconSearch] = useState('');
  const badges = section.badges ?? [];
  const badge = badges.find(b => b.id === editing);
  function badgePatch(values: Partial<InfoBadge>) {patch({badges: badges.map(b => b.id === editing ? {...b, ...values} : b)});}
  function move(id: string, offset: number) {
    const index = badges.findIndex(b => b.id === id), target = badges[index + offset];
    if (!target) return;
    const ids = reorderIds(badges.map(b => b.id), id, target.id);
    patch({badges: ids.flatMap(bid => {const found = badges.find(b => b.id === bid); return found ? [found] : [];})});
  }
  const mobile = section.mobile;
  function mobilePatch(values: Partial<HomeSection['mobile']>) {patch({mobile: {...mobile, ...values}});}

  if (badge) {
    const icon = COLLECTION_ICONS[badge.icon] ?? COLLECTION_ICONS[DEFAULT_COLLECTION_ICON];
    return <div className="space-y-5">
      <Button variant="ghost" className="px-0 text-xs" onClick={() => setEditing('')}><ChevronRight className="rotate-180" size={14}/>Voltar aos selos</Button>
      <h3 className="text-sm font-semibold">Editar selo selecionado</h3>
      <Field label={`Título · ${badge.title.length}/40`}><Input aria-label="Título do selo" maxLength={40} value={badge.title} onChange={e => badgePatch({title: e.target.value})}/></Field>
      <Field label={`Subtítulo · ${badge.subtitle.length}/80`}><Input aria-label="Subtítulo do selo" maxLength={80} value={badge.subtitle} onChange={e => badgePatch({subtitle: e.target.value})}/></Field>
      <Field label="Ícone">
        <Input aria-label="Pesquisar ícones" placeholder="Pesquisar ícones" value={iconSearch} onChange={e => setIconSearch(e.target.value)}/>
        <div className="grid grid-cols-4 gap-2 pt-1">{Object.entries(COLLECTION_ICONS).filter(([, i]) => i.label.toLocaleLowerCase().includes(iconSearch.toLocaleLowerCase())).map(([id, {Icon, label}]) => {
          const active = badge.icon === id;
          return <Button key={id} variant={active ? 'default' : 'outline'} className="h-auto w-full flex-col gap-1 px-1 py-2 text-[10px] leading-tight" title={label} aria-label={label} aria-pressed={active} onClick={() => badgePatch({icon: id})}><Icon size={22}/><span className="w-full truncate">{label}</span></Button>;
        })}</div>
        <span className="block text-xs text-muted-foreground">Ícone atual: {icon?.label ?? badge.icon}</span>
      </Field>
      <Color label="Cor do ícone" value={badge.icon_color} onChange={v => badgePatch({icon_color: v || undefined})}/>
      <Color label="Cor do título" value={badge.title_color} onChange={v => badgePatch({title_color: v || undefined})}/>
      <Color label="Cor do subtítulo" value={badge.subtitle_color} onChange={v => badgePatch({subtitle_color: v || undefined})}/>
      <Color label="Cor da borda" value={badge.border_color} onChange={v => badgePatch({border_color: v || undefined})}/>
      <Color label="Cor de fundo" value={badge.background} onChange={v => badgePatch({background: v || undefined})}/>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs">Posição · {badges.indexOf(badge) + 1}</span>
        <div className="flex gap-1">
          <Button variant="outline" size="icon" aria-label="Mover selo para cima" title="Mover para cima" disabled={badges.indexOf(badge) === 0} onClick={() => move(badge.id, -1)}><ArrowUp size={16}/></Button>
          <Button variant="outline" size="icon" aria-label="Mover selo para baixo" title="Mover para baixo" disabled={badges.indexOf(badge) === badges.length - 1} onClick={() => move(badge.id, 1)}><ArrowDown size={16}/></Button>
        </div>
      </div>
    </div>;
  }

  return <div className="space-y-5">
    <div>
      <h3 className="text-sm font-semibold">Selos informativos</h3>
      <p className="mt-1 text-xs text-muted-foreground">Exiba selos com informações de confiança, benefícios e diferenciais da sua loja.</p>
    </div>
    <Field label="Modelo dos selos">
      <select aria-label="Modelo dos selos" value={section.badge_model ?? 'cards'} onChange={e => patch(applyInfoBadgesModel(section, e.target.value as 'cards' | 'grid', section.icon_color || '#e32636'))} className="h-10 w-full rounded-md border border-input bg-background px-2 text-xs">
        <option value="grid">Bloco de quatro selos</option>
        <option value="cards">Cartões horizontais</option>
      </select>
      <p className="text-[11px] font-normal text-muted-foreground">O bloco mostra dois selos por linha no celular e quatro no computador. Edite os textos e ícones pelo lápis.</p>
    </Field>
    <div className="space-y-1">
      <span className="text-xs font-medium">Selos</span>
      {badges.map((b, index) => {
        const Icon = (COLLECTION_ICONS[b.icon] ?? COLLECTION_ICONS[DEFAULT_COLLECTION_ICON])?.Icon;
        return <div key={b.id} className="flex items-center gap-1 rounded-md border border-border px-1 py-1">
          <div className="flex flex-col">
            <Button variant="ghost" size="icon" className="size-5" aria-label={`Mover ${b.title} para cima`} disabled={index === 0} onClick={() => move(b.id, -1)}><ArrowUp size={11}/></Button>
            <Button variant="ghost" size="icon" className="size-5" aria-label={`Mover ${b.title} para baixo`} disabled={index === badges.length - 1} onClick={() => move(b.id, 1)}><ArrowDown size={11}/></Button>
          </div>
          {Icon && <Icon size={16} className="shrink-0" style={{color: b.icon_color || section.icon_color || '#6e0d46'}}/>}
          <span className="min-w-0 flex-1 truncate text-xs">{b.title}</span>
          <Button variant="ghost" size="icon" className="size-7 shrink-0" aria-label={`Editar ${b.title}`} title={`Editar ${b.title}`} onClick={() => setEditing(b.id)}><Pencil size={13}/></Button>
          <Button variant="ghost" size="icon" className="size-7 shrink-0 text-destructive" aria-label={`Remover ${b.title}`} title={`Remover ${b.title}`} onClick={() => patch({badges: badges.filter(x => x.id !== b.id)})}><Trash2 size={13}/></Button>
        </div>;
      })}
      <Button variant="outline" className="w-full" onClick={() => {const added: InfoBadge = {id: crypto.randomUUID(), title: 'Novo selo', subtitle: 'Descreva o benefício.', icon: DEFAULT_COLLECTION_ICON}; patch({badges: [...badges, added]}); setEditing(added.id);}}><Plus size={14}/>Adicionar selo</Button>
    </div>
    <div className="space-y-4 border-t border-border pt-4">
      <h4 className="text-xs font-semibold">Estilo dos selos</h4>
      <NumberControl label="Tamanho do selo (%)" value={section.badge_size ?? 100} min={50} max={150} onChange={badge_size => patch({badge_size})}/>
      <NumberControl label="Raio das bordas" value={section.radius} max={40} onChange={radius => patch({radius})}/>
      <NumberControl label="Espessura da borda" value={section.border_width} max={8} onChange={border_width => patch({border_width})}/>
      <NumberControl label="Espaçamento interno" value={section.padding} max={40} onChange={padding => patch({padding})}/>
      <NumberControl label="Tamanho dos ícones" value={section.icon_size} min={16} max={60} onChange={icon_size => patch({icon_size})}/>
      <Color label="Cor dos ícones" value={section.icon_color} onChange={v => patch({icon_color: v || undefined})}/>
      <Color label="Cor dos títulos" value={section.title_color} onChange={v => patch({title_color: v || undefined})}/>
      <Color label="Cor dos subtítulos" value={section.subtitle_color} onChange={v => patch({subtitle_color: v || undefined})}/>
      <Color label="Cor das bordas" value={section.border_color} onChange={v => patch({border_color: v || undefined})}/>
      <Color label="Fundo dos selos" value={section.background} onChange={v => patch({background: v || undefined})}/>
      <Color label="Fundo da seção" value={section.section_bg} onChange={v => patch({section_bg: v || undefined})}/>
    </div>
    <div className="space-y-4 border-t border-border pt-4">
      <h4 className="text-xs font-semibold">Exibição no celular</h4>
      <Toggle label="Ativar carrossel no celular" value={mobile.mode === 'carousel'} onChange={on => mobilePatch({mode: on ? 'carousel' : 'grid'})}/>
      {mobile.mode === 'carousel' && <>
        <Toggle label="Troca automática (autoplay)" value={mobile.autoplay} onChange={autoplay => mobilePatch({autoplay})}/>
        {mobile.autoplay && <Field label="Intervalo da troca"><div className="grid grid-cols-4 gap-1">{[3, 5, 8, 10].map(seconds => <Button key={seconds} type="button" size="sm" variant={mobile.interval === seconds * 1000 ? 'default' : 'outline'} aria-pressed={mobile.interval === seconds * 1000} onClick={() => mobilePatch({interval: seconds * 1000})}>{seconds}s</Button>)}</div></Field>}
        <Toggle label="Exibir bolinhas indicadoras" value={mobile.dots} onChange={dots => mobilePatch({dots})}/>
        <Toggle label="Exibir setas" value={mobile.arrows} onChange={arrows => mobilePatch({arrows})}/>
      </>}
      {mobile.mode === 'grid' && <NumberControl label="Colunas no celular" value={mobile.columns} min={1} max={3} onChange={columns => mobilePatch({columns})}/>}
      {mobile.mode === 'grid' && <NumberControl label="Espaçamento entre selos no celular" value={mobile.gap} max={60} onChange={gap => mobilePatch({gap})}/>}
    </div>
    <div className="space-y-4 border-t border-border pt-4">
      <h4 className="text-xs font-semibold">Exibição no computador</h4>
      <NumberControl label="Selos por linha" value={section.desktop.columns} min={1} max={6} onChange={columns => patch({desktop: {...section.desktop, columns}})}/>
      <NumberControl label="Espaçamento entre selos" value={section.desktop.gap} max={60} onChange={gap => patch({desktop: {...section.desktop, gap}})}/>
    </div>
  </div>;
}
