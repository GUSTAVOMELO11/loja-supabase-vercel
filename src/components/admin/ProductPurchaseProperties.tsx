import { HexColorInput } from '@/components/admin/HexColorInput';
import type { ReactNode } from 'react';
import { Info, RotateCcw } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Slider } from '@/components/ui/slider';
import { PURCHASE_MODEL_LABELS, PURCHASE_MODELS, methodsRadiusPx, modelSlice, patchPurchaseModel, purchaseModel, purchaseModelActive, purchaseOuterPatch, purchaseOuterSpacing, resolvePurchase, resolveVision, selectPurchaseModel, type PurchaseModel, type VisionPurchaseConfig } from '@/lib/product-purchase';
import type { HomeSettings } from '@/lib/product-types';
import { VisionCardsProperties } from '@/components/admin/VisionCardsProperties';
import { StickyPurchaseProperties } from './StickyPurchaseProperties';

function Field({label, children}: {label: string; children: ReactNode}) {return <label className="block space-y-2 text-xs font-medium"><span>{label}</span>{children}</label>;}
function Toggle({label, value, onChange}: {label: string; value: boolean; onChange: (v: boolean) => void}) {return <div className="flex items-center justify-between gap-2 text-xs"><span>{label}</span><Switch aria-label={label} checked={value} onCheckedChange={onChange}/></div>;}
function Num({label, value, min, max, onChange, unit = 'px', zero}: {label: string; value: number; min: number; max: number; onChange: (v: number) => void; unit?: string; zero?: string}) {return <Field label={`${label} · ${value === 0 && zero ? zero : `${value}${unit}`}`}><Slider aria-label={label} value={[value]} min={min} max={max} step={1} onValueChange={v => onChange(v[0] ?? value)}/></Field>;}
function Color({label, value, onChange}: {label: string; value: string; onChange: (v: string) => void}) {
  return <Field label={label}><div className="flex gap-2"><input type="color" aria-label={label} value={value} onChange={e => onChange(e.target.value)} className="size-8 cursor-pointer rounded border border-input bg-background"/><HexColorInput label={label} value={value} onChange={onChange} className="flex-1"/></div></Field>;
}
function Choice<T extends string>({label, value, options, onChange}: {label: string; value: T; options: Array<[T, string]>; onChange: (v: T) => void}) {
  return <Field label={label}><div className="grid gap-1 rounded-md border border-border p-1" style={{gridTemplateColumns: `repeat(${options.length},minmax(0,1fr))`}}>{options.map(([id, text]) => <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)} className={`rounded px-2 py-1.5 text-[11px] ${value === id ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-secondary'}`}>{text}</button>)}</div></Field>;
}
function Group({title, children}: {title: string; children: ReactNode}) {return <section className="space-y-4 border-t border-border pt-4"><h3 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{title}</h3>{children}</section>;}

/** Miniatura ilustrativa de cada modelo (só desenho, sem dados). */
function ModelThumb({model}: {model: PurchaseModel}) {
  const bar = (w: string, cls = 'bg-muted-foreground/40', h = 'h-1') => <span className={`block ${h} rounded-sm ${cls}`} style={{width: w}}/>;
  return <span aria-hidden className="flex h-14 w-12 shrink-0 flex-col gap-[3px] rounded border border-border bg-background p-1.5">
    {model === 'drop_meta' ? <>
      {bar('85%', 'bg-foreground/70')}
      <span className="flex items-center gap-0.5">{bar('45%', 'bg-foreground/70', 'h-1.5')}<span className="h-1.5 w-3 rounded-full bg-primary/60"/></span>
      <span className="h-2.5 w-[80%] rounded-sm bg-primary/20"/>
      <span className="mt-auto flex gap-0.5"><span className="h-2 w-2.5 rounded-sm border border-border"/><span className="h-2 flex-1 rounded-sm bg-muted"/></span>
      <span className="h-2 w-full rounded-sm bg-primary/70"/>
    </> : <>
      {bar('70%', 'bg-foreground/70')}
      <span className="block h-px w-full bg-border"/>
      <span className="flex items-center gap-0.5">{bar('40%', 'bg-foreground/80', 'h-1.5')}<span className="h-1.5 w-2.5 rounded-sm bg-destructive/80"/></span>
      {bar('60%')}
      <span className="h-2 w-3 rounded-sm border border-foreground/60"/>
      <span className="block h-[3px] w-full overflow-hidden rounded-full bg-muted-foreground/30"><span className="block h-full w-1/4 bg-destructive/80"/></span>
      <span className="flex gap-0.5"><span className="h-2.5 w-3 rounded-sm border border-border"/><span className="h-2.5 flex-1 rounded-sm bg-foreground"/></span>
    </>}
  </span>;
}

type StockInfo = {tracked: boolean; stock: number};

/** Painel "Compra e pagamento" (Página de produto). Só aparência; preços, Pix e parcelas vêm das regras da loja. */
export function ProductPurchaseProperties({home, setHome, productTitle, stockInfo}: {home: HomeSettings; setHome: (patch: Partial<HomeSettings>) => void; productTitle: string; stockInfo?: StockInfo | undefined}) {
  const raw = home.product_purchase;
  const on = purchaseModelActive(raw);
  const model = purchaseModel(raw);
  const vision = model === 'vision' ? resolveVision(raw) : null;
  const c = vision ?? resolvePurchase(raw);
  const set = (patch: Partial<VisionPurchaseConfig>) => setHome({product_purchase: patchPurchaseModel(raw, model, patch)});
  const outer = purchaseOuterSpacing(raw, model);
  const restoreOuter = () => {
    const slice = {...(modelSlice(raw, model) ?? {})}; delete slice.section_top; delete slice.section_bottom; delete slice.padding_top; delete slice.padding_bottom;
    const base = selectPurchaseModel(raw, model);
    setHome({product_purchase: model === 'vision' ? {...base, vision: slice} : {...slice, enabled: true, model, ...(raw?.vision ? {vision: raw.vision} : {})}});
  };
  const widths: Array<['auto' | 'full' | 'custom', string]> = [['auto', 'Ajustada'], ['full', 'Preencher'], ['custom', 'Personalizada']];
  const weights: Array<['400' | '500' | '600' | '700' | '800', string]> = [['400', 'Normal'], ['500', 'Médio'], ['600', 'Semi'], ['700', 'Negrito'], ['800', 'Extra']];
  const weight = (label: string, value: number, key: 'title_weight' | 'price_weight' | 'buy_weight' | 'methods_weight' | 'cart_weight') => <Choice label={label} value={String(value) as '400'} options={weights} onChange={v => set({[key]: Number(v)})}/>;

  return <div className="space-y-5">
    <div><h2 className="text-sm font-semibold">Compra e pagamento</h2><p className="mt-1 text-xs text-muted-foreground">Personalize a exibição, textos, cores e estilos do bloco de compra do produto.</p></div>
    <div className="space-y-2 rounded-md border border-border p-3">
      <p className="text-xs font-semibold">Modelo de compra</p>
      <div role="radiogroup" aria-label="Modelo de compra" className="space-y-2">
        {PURCHASE_MODELS.map(id => {
          const active = on && model === id;
          return <button key={id} type="button" role="radio" aria-checked={active} onClick={() => setHome({product_purchase: selectPurchaseModel(raw, id)})}
            className={`flex w-full items-center gap-3 rounded-md border p-2 text-left text-xs transition-colors ${active ? 'border-primary bg-primary/5' : 'border-border hover:bg-secondary'}`}>
            <span className={`grid size-4 shrink-0 place-items-center rounded-full border ${active ? 'border-primary' : 'border-muted-foreground/50'}`}>{active && <span className="size-2 rounded-full bg-primary"/>}</span>
            <ModelThumb model={id}/>
            <span className="font-semibold">{PURCHASE_MODEL_LABELS[id]}</span>
          </button>;
        })}
      </div>
      <div className="flex gap-2 pt-1 text-[11px] text-muted-foreground"><Info size={13} className="mt-px shrink-0"/><p>{on ? 'O modelo escolhido vale para todas as páginas de produto desta loja quando você publicar. Cada modelo guarda as próprias cores e ajustes.' : 'Esta loja ainda usa o bloco de compra antigo. Escolha um modelo para substituí-lo em todas as páginas de produto.'}</p></div>
    </div>
    {on && <>
      <div className="flex gap-2 rounded-md bg-secondary p-3 text-[11px] text-muted-foreground"><Info size={14} className="shrink-0"/><p>Preços, desconto Pix, parcelas{vision ? ', variantes e estoque' : ''} vêm do cadastro do produto e das formas de pagamento da loja. Aqui muda só a aparência do {PURCHASE_MODEL_LABELS[model]}.</p></div>

      <Group title="Espaçamento da seção">
        <Num label="Espaçamento superior" value={outer.top} min={0} max={100} onChange={v => set(purchaseOuterPatch(raw, 'top', v, model))}/>
        <Num label="Espaçamento inferior" value={outer.bottom} min={0} max={100} onChange={v => set(purchaseOuterPatch(raw, 'bottom', v, model))}/>
        <p className="text-[11px] text-muted-foreground">Move a seção inteira; o espaço entre os elementos internos não muda.</p>
        <button type="button" onClick={restoreOuter} className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"><RotateCcw size={12}/>Restaurar espaçamentos</button>
      </Group>

      <Group title="Nome do produto">
        <Field label="Título do produto"><Input value={productTitle} readOnly aria-readonly className="h-8 bg-muted text-xs"/></Field>
        <p className="-mt-2 text-[11px] text-muted-foreground">Vem do cadastro. Para trocar o nome, edite o produto.</p>
        <Color label="Cor do título" value={c.title_color} onChange={v => set({title_color: v})}/>
        <Num label="Tamanho do título" value={c.title_size} min={16} max={48} onChange={v => set({title_size: v})}/>
        {weight('Peso do título', c.title_weight, 'title_weight')}
        <Choice label="Alinhamento" value={c.title_align} options={[['left', 'Esquerda'], ['center', 'Centro']]} onChange={v => set({title_align: v})}/>
        <Num label="Espaço abaixo do título" value={c.title_spacing} min={0} max={40} onChange={v => set({title_spacing: v})}/>
        {vision && <>
          <Toggle label="Mostrar linha divisória" value={vision.divider_show} onChange={v => set({divider_show: v})}/>
          {vision.divider_show && <Color label="Cor da linha divisória" value={vision.divider_color} onChange={v => set({divider_color: v})}/>}
          <p className="-mt-2 text-[11px] text-muted-foreground">Se a linha da seção "Nome do produto" estiver ligada, ela é usada no lugar desta, sem repetir.</p>
          <Toggle label="Mostrar resumo das avaliações" value={vision.rating_show} onChange={v => set({rating_show: v})}/>
        </>}
      </Group>

      <Group title="Apresentação dos preços">
        <Toggle label="Mostrar selo de economia" value={c.badge_show} onChange={v => set({badge_show: v})}/>
        {c.badge_show && <Choice label="Posição do selo de economia" value={c.badge_position} options={[['above', 'Acima dos preços'], ['beside', 'Ao lado do preço riscado']]} onChange={v => set({badge_position: v})}/>}
        {c.badge_show && <>
          <Field label="Texto do selo"><Input maxLength={40} value={c.badge_text} onChange={e => set({badge_text: e.target.value})} className="h-8 text-xs"/></Field>
          <p className="-mt-2 text-[11px] text-muted-foreground">{'{desconto}'} vira o percentual real. Sem desconto no produto, o selo não aparece.</p>
          <Color label="Cor do selo de economia" value={c.badge_bg} onChange={v => set({badge_bg: v})}/>
          <Color label="Cor do texto do selo" value={c.badge_color} onChange={v => set({badge_color: v})}/>
          <Choice label="Formato do selo" value={c.badge_shape} options={[['pill', 'Pílula'], ['rounded', 'Suave'], ['square', 'Reto']]} onChange={v => set({badge_shape: v})}/>
          <Num label="Tamanho do selo" value={c.badge_size} min={10} max={18} onChange={v => set({badge_size: v})}/>
        </>}
        <Color label="Cor do preço" value={c.price_color} onChange={v => set({price_color: v})}/>
        <Num label="Tamanho do preço" value={c.price_size} min={18} max={48} onChange={v => set({price_size: v})}/>
        {weight('Peso do preço', c.price_weight, 'price_weight')}
        <Toggle label="Mostrar preço riscado" value={c.compare_show} onChange={v => set({compare_show: v})}/>
        {c.compare_show && <><Color label="Cor do preço riscado" value={c.compare_color} onChange={v => set({compare_color: v})}/><Num label="Tamanho do preço riscado" value={c.compare_size} min={12} max={40} onChange={v => set({compare_size: v})}/></>}
        <Toggle label="Mostrar parcelamento" value={c.installments_show} onChange={v => set({installments_show: v})}/>
        {c.installments_show && <Color label="Cor do parcelamento" value={c.installments_color} onChange={v => set({installments_color: v})}/>}
        {vision && vision.installments_show && <>
          <Color label="Cor do valor da parcela" value={vision.installments_value_color} onChange={v => set({installments_value_color: v})}/>
          <Num label="Tamanho do parcelamento" value={vision.installments_size} min={11} max={22} onChange={v => set({installments_size: v})}/>
          <Toggle label="Mostrar ícone de cartão" value={vision.installments_icon_show} onChange={v => set({installments_icon_show: v})}/>
        </>}
      </Group>

      <Group title={vision ? 'Opções de pagamento' : 'Formas de pagamento'}>
        <Toggle label={vision ? 'Exibir botão Opções de pagamento' : 'Exibir formas de pagamento'} value={c.methods_show} onChange={v => set({methods_show: v})}/>
        {c.methods_show && <>
          <Field label="Texto do botão"><Input maxLength={40} value={c.methods_text} onChange={e => set({methods_text: e.target.value})} className="h-8 text-xs"/></Field>
          {vision && <Toggle label="Mostrar ícone no botão" value={vision.methods_icon_show} onChange={v => set({methods_icon_show: v})}/>}
          <Color label="Cor do fundo" value={c.methods_bg} onChange={v => set({methods_bg: v})}/>
          <Color label="Cor do texto" value={c.methods_color} onChange={v => set({methods_color: v})}/>
          <Color label="Cor da borda" value={c.methods_border} onChange={v => set({methods_border: v})}/>
          <Num label="Tamanho da fonte" value={c.methods_font_size} min={10} max={20} onChange={v => set({methods_font_size: v})}/>
          {weight('Peso da fonte', c.methods_weight, 'methods_weight')}
          <Choice label="Formato" value={c.methods_radius === undefined ? c.methods_shape : ('' as 'pill')} options={[['pill', 'Pílula'], ['rounded', 'Suave'], ['square', 'Reto']]} onChange={v => set({methods_shape: v, methods_radius: undefined})}/>
          <Num label="Arredondamento" value={Math.min(30, methodsRadiusPx(c))} min={0} max={30} onChange={v => set({methods_radius: v})}/>
          <Num label="Espaçamento interno" value={c.methods_padding} min={4} max={32} onChange={v => set({methods_padding: v})}/>
          <Num label="Altura" value={c.methods_height} min={24} max={60} onChange={v => set({methods_height: v})}/>
          <Choice label="Largura" value={c.methods_width} options={widths} onChange={v => set({methods_width: v})}/>
          {c.methods_width === 'custom' && <Num label="Largura do botão" value={c.methods_width_px} min={80} max={420} onChange={v => set({methods_width_px: v})}/>}
          <Num label="Tamanho geral" value={c.methods_scale} min={60} max={140} unit="%" onChange={v => set({methods_scale: v})}/>
          <p className="-mt-2 text-[11px] text-muted-foreground">Diminui ou aumenta fonte, altura, espaçamento e cantos juntos.</p>
        </>}
      </Group>

      {vision ? <Group title="Desconto Pix">
        <Toggle label="Exibir preço no Pix" value={vision.pix_show} onChange={v => set({pix_show: v})}/>
        {vision.pix_show && <>
          <p className="-mt-2 text-[11px] text-muted-foreground">Mostra "ou R$ … no Pix" com o valor real calculado pelas regras de desconto da loja.</p>
          <Color label="Cor do texto" value={vision.pix_text} onChange={v => set({pix_text: v})}/>
          <Color label="Cor do valor no Pix" value={vision.pix_price_color} onChange={v => set({pix_price_color: v})}/>
          <Color label="Cor do ícone" value={vision.pix_icon} onChange={v => set({pix_icon: v})}/>
          <Num label="Tamanho do texto" value={vision.pix_title_size} min={12} max={28} onChange={v => set({pix_title_size: v})}/>
          <Num label="Tamanho do ícone Pix" value={vision.pix_icon_size} min={16} max={56} onChange={v => set({pix_icon_size: v})}/>
          <Toggle label='Mostrar selo "% OFF"' value={vision.pix_badge_show} onChange={v => set({pix_badge_show: v})}/>
          {vision.pix_badge_show && <>
            <Color label="Cor do selo" value={vision.pix_badge_bg} onChange={v => set({pix_badge_bg: v})}/>
            <Color label="Cor do texto do selo" value={vision.pix_badge_color} onChange={v => set({pix_badge_color: v})}/>
            <Num label="Tamanho do selo" value={vision.pix_badge_size} min={9} max={18} onChange={v => set({pix_badge_size: v})}/>
            <Toggle label="Ativar pulsação suave" value={vision.pix_badge_pulse} onChange={v => set({pix_badge_pulse: v})}/>
          </>}
          <p className="text-[11px] text-muted-foreground">Sem desconto Pix configurado, aparece só o valor real, sem selo.</p>
        </>}
      </Group> : <Group title="Desconto Pix">
        <Toggle label="Exibir card Pix" value={c.pix_show} onChange={v => set({pix_show: v})}/>
        {c.pix_show && <>
          <p className="-mt-2 text-[11px] text-muted-foreground">Sem desconto Pix configurado, o card mostra só o valor real, sem economia.</p>
          <Color label="Cor da faixa/card Pix" value={c.pix_bg} onChange={v => set({pix_bg: v})}/>
          <Color label="Cor do texto principal" value={c.pix_text} onChange={v => set({pix_text: v})}/>
          <Color label="Cor do texto secundário" value={c.pix_secondary} onChange={v => set({pix_secondary: v})}/>
          <Color label="Cor do desconto" value={c.pix_badge_bg} onChange={v => set({pix_badge_bg: v})}/>
          <Color label="Cor do texto do desconto" value={c.pix_badge_color} onChange={v => set({pix_badge_color: v})}/>
          <Color label="Cor do ícone" value={c.pix_icon} onChange={v => set({pix_icon: v})}/>
          <Num label="Arredondamento do card" value={c.pix_radius} min={0} max={40} onChange={v => set({pix_radius: v})}/>
          <Num label="Espaçamento interno" value={c.pix_padding} min={6} max={32} onChange={v => set({pix_padding: v})}/>
          <Choice label="Largura do card Pix" value={c.pix_width} options={widths} onChange={v => set({pix_width: v})}/>
          {c.pix_width === 'auto' && <Num label="Largura máxima" value={c.pix_max_px} min={180} max={640} onChange={v => set({pix_max_px: v})}/>}
          {c.pix_width === 'custom' && <Num label="Largura" value={c.pix_width_px} min={160} max={640} onChange={v => set({pix_width_px: v})}/>}
          <p className="-mt-2 text-[11px] text-muted-foreground">O card nunca passa da largura da tela.</p>
          {c.pix_width !== 'full' && <Choice label="Alinhamento do card" value={c.pix_align} options={[['left', 'Esquerda'], ['center', 'Centro'], ['right', 'Direita']]} onChange={v => set({pix_align: v})}/>}
          <Num label="Altura do card Pix" value={c.pix_height} min={0} max={160} zero="Automática" onChange={v => set({pix_height: v})}/>
          <Num label="Tamanho do ícone Pix" value={c.pix_icon_size} min={16} max={56} onChange={v => set({pix_icon_size: v})}/>
          <Num label="Tamanho do texto principal" value={c.pix_title_size} min={12} max={28} onChange={v => set({pix_title_size: v})}/>
          <Num label="Tamanho do texto secundário" value={c.pix_secondary_size} min={10} max={20} onChange={v => set({pix_secondary_size: v})}/>
          <Num label="Tamanho do selo de desconto" value={c.pix_badge_size} min={9} max={18} onChange={v => set({pix_badge_size: v})}/>
          <Num label="Espaço entre ícone e textos" value={c.pix_icon_gap} min={4} max={28} onChange={v => set({pix_icon_gap: v})}/>
          <Num label="Espaço entre texto e selo" value={c.pix_badge_gap} min={4} max={32} onChange={v => set({pix_badge_gap: v})}/>
          <div className="space-y-2 border-t border-border pt-3">
            <p className="text-xs font-semibold">Animação do selo de desconto</p>
            <Toggle label="Ativar pulsação suave" value={c.pix_badge_pulse} onChange={v => set({pix_badge_pulse: v})}/>
            <p className="text-[11px] text-muted-foreground">Só o selo "% OFF" pulsa, de leve. Fica parado para quem pediu menos movimento no aparelho.</p>
          </div>
        </>}
      </Group>}

      {vision && <Group title="Estoque">
        <Toggle label="Mostrar aviso e barra de estoque" value={vision.stock_show} onChange={v => set({stock_show: v})}/>
        {vision.stock_show && <>
          <p className="-mt-2 text-[11px] text-muted-foreground">Usa a quantidade real. Só aparece em produtos com "Estoque rastreado" ligado no cadastro e com estoque até o limite abaixo.</p>
          {stockInfo && <p className="rounded-md border border-border p-2 text-[11px] text-muted-foreground">{stockInfo.tracked ? `Produto aberto: ${stockInfo.stock} unidade(s) em estoque${stockInfo.stock > vision.stock_limit ? ' — acima do limite, o aviso fica oculto.' : '.'}` : 'Produto aberto: estoque não rastreado, o aviso fica oculto.'}</p>}
          <Num label="Mostrar quando restarem até" value={vision.stock_limit} min={1} max={999} unit=" un." onChange={v => set({stock_limit: v})}/>
          <p className="-mt-2 text-[11px] text-muted-foreground">A barra fica cheia nesse limite e diminui conforme o estoque real.</p>
          <Field label="Texto do aviso"><Input maxLength={80} value={vision.stock_text} onChange={e => set({stock_text: e.target.value})} className="h-8 text-xs"/></Field>
          <p className="-mt-2 text-[11px] text-muted-foreground">{'{quantidade}'} vira o número real de unidades.</p>
          <Color label="Cor do texto" value={vision.stock_text_color} onChange={v => set({stock_text_color: v})}/>
          <Color label="Cor do número" value={vision.stock_number_color} onChange={v => set({stock_number_color: v})}/>
          <Num label="Tamanho do texto" value={vision.stock_text_size} min={10} max={18} onChange={v => set({stock_text_size: v})}/>
          <Color label="Cor da barra" value={vision.stock_bar_color} onChange={v => set({stock_bar_color: v})}/>
          <Color label="Cor do fundo da barra" value={vision.stock_track_color} onChange={v => set({stock_track_color: v})}/>
          <Num label="Altura da barra" value={vision.stock_bar_height} min={4} max={20} onChange={v => set({stock_bar_height: v})}/>
        </>}
      </Group>}

      <Group title="Quantidade">
        <Color label="Fundo" value={c.qty_bg} onChange={v => set({qty_bg: v})}/>
        <Color label="Cor dos números" value={c.qty_color} onChange={v => set({qty_color: v})}/>
        <Color label="Cor dos botões" value={c.qty_buttons} onChange={v => set({qty_buttons: v})}/>
        <Color label="Cor da borda" value={c.qty_border} onChange={v => set({qty_border: v})}/>
      </Group>

      <Group title="Botões">
        <Toggle label="Mostrar opção Adicionar ao carrinho" value={c.cart_show} onChange={v => set({cart_show: v})}/>
        {c.cart_show && <>
          <Field label="Texto do botão carrinho"><Input maxLength={40} value={c.cart_text} onChange={e => set({cart_text: e.target.value})} className="h-8 text-xs"/></Field>
          <Color label="Fundo do carrinho" value={c.cart_bg} onChange={v => set({cart_bg: v})}/>
          <Color label="Texto do carrinho" value={c.cart_color} onChange={v => set({cart_color: v})}/>
          {vision && <Toggle label="Mostrar ícone do carrinho" value={vision.cart_icon_show} onChange={v => set({cart_icon_show: v})}/>}
          {(!vision || vision.cart_icon_show) && <Color label="Ícone do carrinho" value={c.cart_icon} onChange={v => set({cart_icon: v})}/>}
          <Choice label="Largura do carrinho" value={c.cart_width} options={[['full', 'Preencher'], ['auto', 'Ajustada']]} onChange={v => set({cart_width: v})}/>
          <Num label="Fonte do carrinho" value={c.cart_font_size} min={12} max={20} onChange={v => set({cart_font_size: v})}/>
          {vision && weight('Peso da fonte do carrinho', vision.cart_weight, 'cart_weight')}
        </>}
        <Toggle label="Mostrar botão Finalizar compra" value={c.buy_show} onChange={v => set({buy_show: v})}/>
        {c.buy_show && <>
          <Field label="Texto do botão"><Input maxLength={40} value={c.buy_text} onChange={e => set({buy_text: e.target.value})} className="h-8 text-xs"/></Field>
          <Color label="Cor do botão" value={c.buy_bg} onChange={v => set({buy_bg: v})}/>
          <Color label="Cor do texto do botão" value={c.buy_color} onChange={v => set({buy_color: v})}/>
          {weight('Peso da fonte', c.buy_weight, 'buy_weight')}
          <Choice label="Largura" value={c.buy_width} options={[['full', 'Preencher'], ['auto', 'Ajustada']]} onChange={v => set({buy_width: v})}/>
          <Num label="Fonte do botão" value={c.buy_font_size} min={12} max={22} onChange={v => set({buy_font_size: v})}/>
        </>}
        {!c.cart_show && !c.buy_show && <p className="rounded-md border border-destructive/40 p-2 text-[11px] text-destructive">Com os dois botões desligados, o cliente só consegue comprar pela barra fixa no rodapé.</p>}
      </Group>

      {vision && <VisionCardsProperties value={raw?.vision?.cards} textColor={vision.installments_color} onChange={cards => set({cards})}/>}

      <Group title="Estilo">
        <Choice label="Formato dos botões" value={c.button_shape} options={[['default', 'Padrão'], ['rounded', 'Arredondado'], ['square', 'Quadrado']]} onChange={v => set({button_shape: v})}/>
        {c.button_shape === 'rounded' && <Num label="Raio das bordas" value={c.radius} min={0} max={40} onChange={v => set({radius: v})}/>}
        <Num label="Altura dos botões" value={c.button_height} min={40} max={68} onChange={v => set({button_height: v})}/>
        <Num label="Espaçamento" value={c.gap} min={6} max={32} onChange={v => set({gap: v})}/>
        <Num label="Espaço superior" value={c.padding_top} min={0} max={64} onChange={v => set({padding_top: v})}/>
        <Num label="Espaço inferior" value={c.padding_bottom} min={0} max={64} onChange={v => set({padding_bottom: v})}/>
        <p className="text-[11px] text-muted-foreground">As fontes seguem a Central de Fontes.</p>
      </Group>
    </>}
    <StickyPurchaseProperties home={home} setHome={setHome}/>
  </div>;
}
