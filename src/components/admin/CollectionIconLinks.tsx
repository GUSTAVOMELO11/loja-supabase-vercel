import { useId } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { COLLECTION_ICONS, DEFAULT_COLLECTION_ICON } from '@/lib/collection-icons';
import type { HomeCollection } from '@/lib/product-types';

export function CollectionIconLinks({ collections, onChange }: { collections: HomeCollection[]; onChange: (collections: HomeCollection[]) => void }) {
  const hintId = useId();
  const update = (id: string, patch: Partial<HomeCollection>) => onChange(collections.map(collection => collection.id === id ? { ...collection, ...patch } : collection));
  return <div className="space-y-2">
    <p className="text-xs font-semibold">Vínculo dos ícones</p>
    <p className="text-[11px] text-muted-foreground">Escolha a coleção de destino e edite o nome exibido abaixo de cada ícone.</p>
    <p id={hintId} className="text-[11px] text-muted-foreground">Deixe o nome em branco para usar o nome original da coleção.</p>
    {collections.filter(collection => collection.enabled).map(collection => {
      const Icon = (COLLECTION_ICONS[collection.icon ?? ''] ?? COLLECTION_ICONS[DEFAULT_COLLECTION_ICON])?.Icon;
      return <div key={collection.id} className="space-y-2 rounded-lg border border-border p-2">
        <div className="flex items-center gap-2">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-muted">{Icon && <Icon size={16} />}</span>
          <Select value={collection.link_collection_id ?? 'none'} onValueChange={value => update(collection.id, { link_collection_id: value === 'none' ? undefined : value })}>
            <SelectTrigger className="h-8 min-w-0 flex-1 text-xs" aria-label={`Coleção vinculada — ${collection.title}`}><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Sem vínculo</SelectItem>
              {collections.map(target => <SelectItem key={target.id} value={target.id}>{target.title}</SelectItem>)}
            </SelectContent>
          </Select>
          <Popover>
            <PopoverTrigger asChild><Button type="button" size="sm" variant="outline" className="h-8 shrink-0 px-2 text-xs" aria-label={`Trocar ícone — ${collection.title}`}>Ícone</Button></PopoverTrigger>
            <PopoverContent align="end" className="w-72 p-2">
              <p className="mb-2 text-xs font-semibold">Ícone de “{collection.title}”</p>
              <div className="grid max-h-72 grid-cols-4 gap-1.5 overflow-y-auto">
                {Object.entries(COLLECTION_ICONS).map(([id, { Icon: Glyph, label }]) => <Button key={id} type="button" variant={(collection.icon || DEFAULT_COLLECTION_ICON) === id ? 'default' : 'outline'} title={label} aria-label={label} aria-pressed={(collection.icon || DEFAULT_COLLECTION_ICON) === id} className="h-auto flex-col gap-1 px-1 py-2 text-[9px] leading-tight" onClick={() => update(collection.id, { icon: id })}>
                  <Glyph size={18} /><span className="w-full truncate">{label}</span>
                </Button>)}
              </div>
            </PopoverContent>
          </Popover>
        </div>
        <label className="block space-y-1 text-[11px] font-medium">
          <span>Nome abaixo do ícone</span>
          <Input aria-label={`Nome abaixo do ícone — ${collection.title}`} aria-describedby={hintId} maxLength={160} placeholder={collection.title} value={collection.icon_label ?? ''} onChange={event => update(collection.id, { icon_label: event.target.value })} className="h-8 text-xs" />
        </label>
      </div>;
    })}
  </div>;
}
