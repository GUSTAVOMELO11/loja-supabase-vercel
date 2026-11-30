import { useState } from 'react';
import { ArrowLeft, Save } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { HexColorInput } from './HexColorInput';
import { CollectionFilters } from '@/components/sn/CollectionFilters';
import { StoreTypography } from '@/components/sn/StoreTypography';
import { COLLECTION_SORT_OPTIONS, collectionFiltersSchema, resolveCollectionFilters, type CollectionFiltersConfig } from '@/lib/collection-filters';
import type { HomeSettings } from '@/lib/product-types';

export function CollectionFiltersEditor({ home, storeId, onClose, onSave }: {
  home: HomeSettings; storeId?: string | undefined; onClose: () => void; onSave: (config: CollectionFiltersConfig) => void;
}) {
  const [config, setConfig] = useState(() => resolveCollectionFilters(home.collection_filters, storeId));
  const [tab, setTab] = useState<'content' | 'style'>('content');
  const patch = (change: Partial<typeof config>) => setConfig(current => ({ ...current, ...change }));
  const save = () => {
    const value = collectionFiltersSchema.safeParse(Object.fromEntries(Object.entries(config).filter(([, item]) => item !== '')));
    if (!value.success) { toast.error(value.error.issues[0]?.message || 'Confira as configurações do filtro.'); return; }
    onSave(value.data);
  };
  const colors = [
    ['background', 'Fundo do painel', '#ffffff'], ['text', 'Cor dos textos', '#4a3b2b'], ['border', 'Cor da borda', '#e4d9bc'],
    ['button_bg', 'Cor do botão', '#b35309'], ['button_text', 'Texto do botão', '#ffffff'],
  ] as const;
  return <div className="flex h-full min-h-0 w-full min-w-0 flex-col">
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-[1180px] space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        <header>
          <Button type="button" variant="ghost" className="mb-3 -ml-3" onClick={onClose}><ArrowLeft size={15} />Voltar às coleções</Button>
          <h1 className="text-xl font-bold sm:text-2xl">Filtros de coleções</h1>
          <p className="mt-1 text-sm text-muted-foreground">Personalize o filtro aplicado a todas as coleções.</p>
        </header>
        <div className="grid min-w-0 gap-6 xl:grid-cols-2">
          <section aria-label="Configurações do filtro" className="min-w-0 space-y-5 rounded-xl border border-border bg-card p-4 sm:p-5">
            <div className="flex items-center justify-between gap-4"><label htmlFor="collection-filter-enabled" className="text-sm font-semibold">Ativar filtro em todas as coleções</label><Switch className="data-[state=checked]:bg-success" id="collection-filter-enabled" checked={config.enabled} onCheckedChange={enabled => patch({ enabled })} /></div>
            <div role="tablist" aria-label="Configuração do filtro" className="flex border-b border-border">
              {(['content', 'style'] as const).map(value => <button key={value} type="button" role="tab" id={`collection-filter-tab-${value}`} aria-selected={tab === value} aria-controls={`collection-filter-panel-${value}`} className={`min-h-11 flex-1 rounded-t-md border-b-2 px-4 text-sm font-medium ${tab === value ? 'border-success bg-success-soft text-success' : 'border-transparent text-muted-foreground'}`} onClick={() => setTab(value)} onKeyDown={event => { if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') { event.preventDefault(); const next = tab === 'content' ? 'style' : 'content'; setTab(next); document.getElementById(`collection-filter-tab-${next}`)?.focus(); } }} tabIndex={tab === value ? 0 : -1}>{value === 'content' ? 'Conteúdo' : 'Estilo'}</button>)}
            </div>
            <div role="tabpanel" id={`collection-filter-panel-${tab}`} aria-labelledby={`collection-filter-tab-${tab}`} className="space-y-5">
              {tab === 'content' ? <>
                <label className="block space-y-1 text-sm"><span>Título do painel</span><input maxLength={80} value={config.title} onChange={event => patch({ title: event.target.value })} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" /></label>
                <div className="flex items-center justify-between gap-4"><label htmlFor="collection-filter-sort" className="text-sm">Mostrar ordenação</label><Switch className="data-[state=checked]:bg-success" id="collection-filter-sort" checked={config.show_sort} onCheckedChange={show_sort => patch({ show_sort })} /></div>
                <div className="flex items-center justify-between gap-4"><label htmlFor="collection-filter-price" className="text-sm">Mostrar faixa de preço</label><Switch className="data-[state=checked]:bg-success" id="collection-filter-price" checked={config.show_price} onCheckedChange={show_price => patch({ show_price })} /></div>
                <label className="block space-y-1 text-sm"><span>Ordenação inicial</span><select aria-label="Ordenação inicial" value={config.default_sort} onChange={event => patch({ default_sort: event.target.value as typeof config.default_sort })} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">{COLLECTION_SORT_OPTIONS.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
                <label className="block space-y-1 text-sm"><span>Texto do botão</span><input maxLength={40} value={config.button_label} onChange={event => patch({ button_label: event.target.value })} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" /></label>
              </> : <>
                {colors.map(([key, label, fallback]) => <div key={key} className="space-y-1"><label htmlFor={`collection-filter-color-${key}`} className="text-sm">{label}</label><div className="flex items-center gap-2"><input id={`collection-filter-color-${key}`} type="color" value={config[key] || fallback} onChange={event => patch({ [key]: event.target.value })} className="h-9 w-10 rounded border border-input bg-background p-1" /><HexColorInput label={label} value={config[key]} onChange={value => patch({ [key]: value })} allowEmpty /></div></div>)}
                <label className="block space-y-2 text-sm"><span>Cantos do painel · {config.radius}px</span><input aria-label="Cantos do painel" type="range" min={0} max={32} step={1} value={config.radius} onChange={event => patch({ radius: Number(event.target.value) })} className="block w-full accent-success" /></label>
                <label className="block space-y-2 text-sm"><span>Cantos do botão · {config.button_radius}px</span><input aria-label="Cantos do botão" type="range" min={0} max={32} step={1} value={config.button_radius} onChange={event => patch({ button_radius: Number(event.target.value) })} className="block w-full accent-success" /></label>
                <p className="text-xs leading-relaxed text-muted-foreground">A tipografia acompanha as fontes da loja.</p>
              </>}
            </div>
          </section>
          <section aria-label="Prévia do filtro" className="min-w-0">
            <h2 className="mb-3 text-sm font-semibold">Prévia do filtro</h2>
            <div className="mx-auto max-w-[390px] rounded-xl bg-background p-3 font-sn-body" data-store-typography data-store-palette={home.palette_version}>
              <StoreTypography typography={home.typography} checkout={home.new_checkout} />
              <CollectionFilters key={`${config.default_sort}:${config.show_sort}:${config.show_price}`} config={config} onApply={() => undefined} onClear={() => undefined} />
            </div>
            {!config.enabled && <p className="mt-3 text-center text-xs text-muted-foreground">Filtro desativado na loja. A prévia mantém suas configurações.</p>}
          </section>
        </div>
      </div>
    </div>
    <footer className="shrink-0 border-t border-border bg-card px-4 py-3 sm:px-6"><div className="mx-auto flex max-w-[1116px] justify-end gap-3"><Button type="button" variant="outline" onClick={onClose}>Cancelar</Button><Button type="button" onClick={save} className="bg-success text-success-foreground hover:bg-success/90"><Save size={15} />Salvar configurações</Button></div></footer>
  </div>;
}
