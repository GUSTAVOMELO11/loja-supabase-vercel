import { HexColorInput } from '@/components/admin/HexColorInput';
import { Switch } from '@/components/ui/switch';
import { Slider } from '@/components/ui/slider';
import { Textarea } from '@/components/ui/textarea';
import type { HomeDraftPatch } from '@/lib/checkout-editor-draft';
import type { HomeSettings } from '@/lib/product-types';
import { resolveCartLook, type CartDrawerConfig, type ContinueStyle } from '@/lib/cart-drawer';

function Num({label, value, min, max, onChange}: {label: string; value: number; min: number; max: number; onChange: (v: number) => void}) {
  return <label className="block space-y-2 text-xs font-medium"><span>{`${label} · ${value}px`}</span><Slider aria-label={label} value={[value]} min={min} max={max} step={1} onValueChange={v => onChange(v[0] ?? value)}/></label>;
}

function Color({label, value, onChange}: {label: string; value: string; onChange: (v: string) => void}) {
  return <label className="block space-y-2 text-xs font-medium"><span>{label}</span>
    <div className="flex gap-2">
      <input type="color" aria-label={label} value={value} onChange={e => onChange(e.target.value)} className="size-8 cursor-pointer rounded border border-input bg-background"/>
      <HexColorInput label={label} value={value} onChange={onChange} className="flex-1"/>
    </div>
  </label>;
}

function Toggle({label, checked, onChange}: {label: string; checked: boolean; onChange: (v: boolean) => void}) {
  return <div className="flex items-center justify-between gap-2 text-xs"><span>{label}</span><Switch aria-label={label} checked={checked} onCheckedChange={onChange}/></div>;
}

function Choice<T extends string>({label, value, options, onChange}: {label: string; value: T; options: Array<[T, string]>; onChange: (v: T) => void}) {
  return <div role="radiogroup" aria-label={label} className="grid gap-1 rounded-md border border-border p-1" style={{gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))`}}>
    {options.map(([id, text]) => <button key={id} type="button" role="radio" aria-checked={value === id} onClick={() => onChange(id)} className={`rounded px-2 py-1.5 text-[11px] ${value === id ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-secondary'}`}>{text}</button>)}
  </div>;
}

function ButtonShape({name, value, onChange}: {name: string; value: number; onChange: (v: number) => void}) {
  return <>
    <Choice<'square' | 'round'> label={`Formato das bordas de ${name}`} value={value === 0 ? 'square' : 'round'} options={[['square', 'Quadradas'], ['round', 'Arredondadas']]} onChange={v => onChange(v === 'square' ? 0 : value || 16)}/>
    <Num label={`Arredondamento de ${name}`} value={value} min={0} max={32} onChange={onChange}/>
  </>;
}

/** Página "Carrinho": escolha do modelo e aparência do Carrinho Lateral Clean. Itens e valores vêm do carrinho real. */
export function CartDrawerProperties({home, setHome}: {home: HomeSettings; setHome: (patch: HomeDraftPatch) => void}) {
  const raw = home.cart_drawer;
  const set = (patch: Partial<CartDrawerConfig>) => setHome(current => ({cart_drawer: {...current.cart_drawer, ...patch}}));
  const l = resolveCartLook(raw);
  const sec = 'space-y-4 border-t border-border pt-4';
  const h3 = 'text-[11px] font-semibold uppercase tracking-wide text-muted-foreground';
  return <div className="space-y-5">
    <div><h2 className="text-sm font-semibold">Carrinho</h2><p className="mt-1 text-xs text-muted-foreground">Os produtos, variantes, quantidades e valores vêm do carrinho real da loja. Aqui você ajusta a aparência do Carrinho Lateral Clean.</p></div>
    <>
      <section className={sec}>
        <h3 className={h3}>Mensagem no topo</h3>
        <Toggle label="Exibir mensagem no topo do carrinho" checked={l.notice_enabled} onChange={v => set({notice_enabled: v})}/>
        <label className="block space-y-2 text-xs font-medium"><span>Texto da mensagem</span>
          <Textarea aria-label="Texto da mensagem" rows={3} maxLength={300} value={l.notice_text} onChange={e => set({notice_text: e.currentTarget.value})}/>
        </label>
        <Toggle label="Mostrar somente com frete grátis" checked={l.notice_free_shipping_only} onChange={v => set({notice_free_shipping_only: v})}/>
        <p className="text-[11px] text-muted-foreground">Para uma mensagem geral, desative a condição de frete grátis. Ocultar a mensagem mantém o texto salvo.</p>
      </section>
      <section className={sec}>
        <h3 className={h3}>Oferta no Pix</h3>
        <Toggle label="Exibir oferta de desconto no Pix" checked={l.show_pix_offer} onChange={v => set({show_pix_offer: v})}/>
        <p className="text-[11px] text-muted-foreground">Mostra ou oculta a faixa com o valor no Pix. O desconto e as condições de pagamento continuam os mesmos.</p>
      </section>
      <section className={sec}>
        <h3 className={h3}>Cores</h3>
        <Color label="Fundo do painel" value={l.panel_bg} onChange={v => set({panel_bg: v})}/>
        <Color label="Fundo dos cards" value={l.card_bg} onChange={v => set({card_bg: v})}/>
        <Color label="Títulos" value={l.title_color} onChange={v => set({title_color: v})}/>
        <Color label="Textos" value={l.text_color} onChange={v => set({text_color: v})}/>
        <Color label="Botão Finalizar compra" value={l.button_bg} onChange={v => set({button_bg: v})}/>
        <Color label="Texto do botão" value={l.button_text} onChange={v => set({button_text: v})}/>
      </section>
      <section className={sec}>
        <h3 className={h3}>Cards dos produtos</h3>
        <Num label="Arredondamento" value={l.card_radius} min={0} max={28} onChange={v => set({card_radius: v})}/>
        <Num label="Espessura da borda" value={l.border_width} min={0} max={3} onChange={v => set({border_width: v})}/>
        {l.border_width > 0 && <Color label="Cor da borda" value={l.border_color} onChange={v => set({border_color: v})}/>}
        <Num label="Espaçamento interno" value={l.card_padding} min={8} max={24} onChange={v => set({card_padding: v})}/>
        <Num label="Espaço entre foto e textos" value={l.card_gap} min={6} max={24} onChange={v => set({card_gap: v})}/>
      </section>
      <section className={sec}>
        <h3 className={h3}>Textos e frete</h3>
        <Toggle label="Exibir texto descritivo" checked={l.show_description} onChange={v => set({show_description: v})}/>
        <Toggle label="Exibir informação de frete" checked={l.show_shipping} onChange={v => set({show_shipping: v})}/>
        {l.show_shipping && <Color label="Cor do frete grátis" value={l.shipping_color} onChange={v => set({shipping_color: v})}/>}
        <p className="text-[11px] text-muted-foreground">O frete segue a regra da loja. "Frete grátis" só aparece quando a entrega não é cobrada.</p>
      </section>
      <section className={sec}>
        <h3 className={h3}>Botão Finalizar compra</h3>
        <ButtonShape name="Finalizar compra" value={l.button_radius} onChange={v => set({button_radius: v})}/>
      </section>
      <section className={sec}>
        <h3 className={h3}>Botão Continuar comprando</h3>
        <Toggle label="Exibir botão Continuar comprando" checked={l.continue_enabled} onChange={v => set({continue_enabled: v})}/>
        {l.continue_enabled && <>
          <Choice<ContinueStyle> label="Aparência do botão Continuar comprando" value={l.continue_style === 'hidden' ? 'link' : l.continue_style} options={[['link', 'Texto'], ['outline', 'Contorno']]} onChange={v => set({continue_style: v})}/>
          <Color label="Cor do botão Continuar comprando" value={l.continue_color} onChange={v => set({continue_color: v})}/>
          <ButtonShape name="Continuar comprando" value={l.continue_radius} onChange={v => set({continue_radius: v})}/>
          {l.continue_style === 'outline' && <Num label="Espessura da borda de Continuar comprando" value={l.continue_border_width} min={0} max={6} onChange={v => set({continue_border_width: v})}/>}
        </>}
        <p className="text-[11px] text-muted-foreground">Desativar oculta o botão também no carrinho vazio. Os ajustes ficam salvos para quando você reativar.</p>
      </section>
    </>
  </div>;
}
