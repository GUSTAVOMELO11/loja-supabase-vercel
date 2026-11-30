import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { HexColorInput } from './HexColorInput';
import { resolveStickyPurchase, type StickyPurchaseConfig } from '@/lib/sticky-purchase';
import type { HomeSettings } from '@/lib/product-types';

export function StickyPurchaseProperties({home, setHome}: {home: HomeSettings; setHome: (patch: Partial<HomeSettings>) => void}) {
  const raw = home.product_purchase;
  const c = resolveStickyPurchase(raw?.sticky_bar, raw);
  const set = (patch: StickyPurchaseConfig) => setHome({ product_purchase: { ...raw, sticky_bar: { ...raw?.sticky_bar, ...patch } } });
  const toggle = (key: 'enabled' | 'mobile' | 'desktop' | 'price_show' | 'compare_show', label: string) => <div className="flex items-center justify-between gap-2 text-xs"><span>{label}</span><Switch aria-label={label} checked={c[key]} onCheckedChange={v => set({[key]: v})}/></div>;
  const colors = [['background', 'Fundo da barra'], ['button_bg', 'Fundo do botão da barra'], ['button_color', 'Texto do botão da barra'], ['price_color', 'Cor do preço atual da barra'], ['compare_color', 'Cor do preço anterior da barra']] as const;
  const numbers = [
    ['price_size', 'Fonte do preço atual', 12, 36], ['compare_size', 'Fonte do preço anterior', 10, 24], ['button_size', 'Fonte do botão da barra', 12, 24],
    ['button_height', 'Altura do botão da barra', 36, 80], ['button_width', 'Largura do botão da barra', 100, 360], ['button_radius', 'Arredondamento do botão da barra', 0, 40],
    ['height', 'Altura mínima da barra', 60, 160], ['padding_x', 'Espaçamento lateral da barra', 8, 40], ['padding_y', 'Espaçamento vertical da barra', 4, 32], ['gap', 'Espaço entre preço e botão', 4, 32],
  ] as const;
  return <section className="space-y-4 border-t border-border pt-4" aria-label="Barra Fixa de Compra">
    <h3 className="text-xs font-semibold">Barra Fixa de Compra</h3>
    {toggle('enabled', 'Ativar barra fixa')}
    {c.enabled && <>
      {toggle('mobile', 'Exibir barra no celular')}{toggle('desktop', 'Exibir barra no desktop')}
      <label className="block space-y-2 text-xs"><span>Texto do botão da barra</span><Input aria-label="Texto do botão da barra" value={c.text} maxLength={40} onChange={e => set({text: e.target.value})}/></label>
      <div className="space-y-2 text-xs"><span>Ação do botão da barra</span><div className="grid grid-cols-2 gap-1">{([['cart', 'Adicionar ao Carrinho'], ['buy', 'Comprar Agora']] as const).map(([action, label]) => <Button key={action} variant={c.action === action ? 'default' : 'outline'} className="h-auto min-h-9 whitespace-normal text-xs" aria-pressed={c.action === action} onClick={() => set({action})}>{label}</Button>)}</div></div>
      {colors.map(([key, label]) => <label key={key} className="block space-y-2 text-xs"><span>{label}</span><div className="flex gap-2"><input type="color" aria-label={label} value={c[key].startsWith('#') ? c[key] : '#ffffff'} onChange={e => set({[key]: e.target.value})} className="size-8 rounded border border-input"/><HexColorInput label={label} value={c[key].startsWith('#') ? c[key] : '#ffffff'} onChange={v => set({[key]: v})} className="min-w-0 flex-1"/></div></label>)}
      {toggle('compare_show', 'Exibir preço anterior na barra')}{toggle('price_show', 'Exibir preço atual na barra')}
      {numbers.map(([key, label, min, max]) => <div key={key} className="space-y-2 text-xs"><span>{label} · {c[key]}px</span><Slider aria-label={label} min={min} max={max} step={1} value={[c[key]]} onValueChange={v => set({[key]: v[0] ?? c[key]})}/></div>)}
      {([['price_weight', 'Peso do preço atual'], ['compare_weight', 'Peso do preço anterior'], ['button_weight', 'Peso do botão da barra']] as const).map(([key, label]) => <label key={key} className="block space-y-2 text-xs"><span>{label}</span><select aria-label={label} className="h-9 w-full rounded-md border border-input bg-background px-2" value={c[key]} onChange={e => set({[key]: Number(e.target.value)})}>{[[400, 'Normal'], [500, 'Médio'], [600, 'Seminegrito'], [700, 'Negrito'], [800, 'Extra negrito']].map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select></label>)}
    </>}
  </section>;
}