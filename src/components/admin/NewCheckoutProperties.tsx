import { useEffect, useId, useState } from "react";
import { Info, Upload, X } from "lucide-react";
import { HexColorInput } from "@/components/admin/HexColorInput";
import { StoreCouponsManager } from "@/components/admin/StoreCouponsManager";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { FONT_OPTIONS } from "@/lib/store-fonts";
import { resolvePaymentMethods } from '@/lib/payment-methods';
import { withCheckoutCardFailure } from '@/lib/new-checkout';
import { NC_TYPE_ROLES, ncTypography, type NcTypeRole, type NcTypeRule, NC_CORNER_SHAPES, updateCheckoutStyle, NC_EDITOR_SECTIONS, ncAdvanced, resolveNewCheckout, type NcResolved, type NcSectionKey, type NewCheckoutConfig } from "@/lib/new-checkout";
import { CheckoutFooterProperties } from "./CheckoutFooterProperties";
import { HeaderGradientProperties } from "./HeaderGradientProperties";
import { CheckoutShippingProperties } from "./CheckoutShippingProperties";
import type { HomeDraftPatch } from "@/lib/checkout-editor-draft";
import type { StoreSettings, HomeSettings } from "@/lib/product-types";

type P = { id: string; slug: string; title: string; price: number | string; stock?: number; variants?: unknown[] };
type Tab = "content" | "style" | "advanced";

function Num({ label, value, min, max, onChange, unit = "px" }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void; unit?: string }) {
  return <label className="block space-y-2 text-xs font-medium"><span>{`${label} · ${value}${unit}`}</span><Slider aria-label={label} value={[value]} min={min} max={max} step={1} onValueChange={v => onChange(v[0] ?? value)} /></label>;
}
function Color({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return <label className="block space-y-2 text-xs font-medium"><span>{label}</span><div className="flex gap-2"><input type="color" aria-label={label} value={value} onChange={e => onChange(e.target.value)} className="size-8 cursor-pointer rounded border border-input bg-background" /><HexColorInput label={label} value={value} onChange={onChange} className="flex-1" /></div></label>;
}
function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return <div className="flex items-center justify-between gap-2 text-xs"><span>{label}</span><Switch aria-label={label} checked={checked} onCheckedChange={onChange} /></div>;
}
function NativeToggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return <label className="flex cursor-pointer items-center justify-between gap-2 text-xs">
    <span>{label}</span>
    <span className="relative block h-5 w-9 shrink-0">
      <input data-nc-native-toggle="" type="checkbox" role="switch" aria-label={label} checked={checked}
        onChange={event => onChange(event.currentTarget.checked)}
        className="peer absolute inset-0 m-0 h-5 w-9 cursor-pointer appearance-none rounded-full border-2 border-transparent bg-input shadow-sm transition-colors checked:bg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2" />
      <span aria-hidden="true" className="pointer-events-none absolute left-0.5 top-0.5 size-4 rounded-full bg-background shadow-lg transition-transform peer-checked:translate-x-4" />
    </span>
  </label>;
}
function Text({ label, value, onChange, max = 80, area }: { label: string; value: string; onChange: (v: string) => void; max?: number; area?: boolean }) {
  return <label className="block space-y-1 text-xs font-medium"><span>{label}</span>{area ? <Textarea aria-label={label} value={value} maxLength={max} rows={3} onChange={e => onChange(e.target.value)} /> : <Input aria-label={label} value={value} maxLength={max} onChange={e => onChange(e.target.value)} />}</label>;
}
function Font({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return <label className="block space-y-1 text-xs font-medium"><span>{label}</span><select value={value} onChange={e => onChange(e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm">{FONT_OPTIONS.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}</select></label>;
}
function Pick({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: Array<[string, string]> }) {
  return <label className="block space-y-1 text-xs font-medium"><span>{label}</span><select value={value} onChange={e => onChange(e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm">{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>;
}
function ImageField({ label, value, onChange, uploadImage }: { label: string; value: string; onChange: (v: string) => void; uploadImage: (apply: (url: string) => void, file?: File) => Promise<void> }) {
  return <div className="space-y-1.5 text-xs font-medium"><span>{label}</span>
    {value ? <div className="relative overflow-hidden rounded-md border border-border"><img src={value} alt="" className="max-h-28 w-full object-contain bg-secondary" /><button type="button" aria-label={`Remover ${label}`} onClick={() => onChange("")} className="absolute right-1 top-1 grid size-6 place-items-center rounded-full bg-background/90"><X size={13} /></button></div> : null}
    <label className="flex cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed border-border py-2 text-muted-foreground hover:bg-secondary"><Upload size={14} /> {value ? "Trocar imagem" : "Enviar imagem"}<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="sr-only" onChange={e => void uploadImage(onChange, e.target.files?.[0])} /></label>
  </div>;
}
const Note = ({ children }: { children: React.ReactNode }) => <p className="flex gap-2 rounded-md border border-border p-2.5 text-[11px] leading-snug text-muted-foreground"><Info size={13} className="mt-0.5 shrink-0" /><span>{children}</span></p>;

/** Painel de uma seção do Novo Checkout (Conteúdo / Estilo / Avançado). Tudo grava no rascunho do editor. */
export function NewCheckoutProperties({ sectionId, home, setHome, storeId, store, products, uploadImage }: {
  sectionId: string; home: HomeSettings; setHome: (patch: HomeDraftPatch) => void; storeId: string; store?: StoreSettings; products: P[];
  uploadImage: (apply: (url: string) => void, file?: File) => Promise<void>;
}) {
  const key = sectionId.replace(/^nc-/, "") as NcSectionKey;
  const meta = NC_EDITOR_SECTIONS.find(s => s.key === key);
  const raw: NewCheckoutConfig = home.new_checkout ?? {};
  const cfg = resolveNewCheckout(raw);
  const cardFailure = withCheckoutCardFailure(resolvePaymentMethods(store?.checkout?.payment_methods), raw.card_decline).provider_error;
  const pixNoticeId = useId();
  const [tab, setTab] = useState<Tab>(key === "style" ? "style" : "content");
  const editCheckout = (edit: (current: NewCheckoutConfig) => NewCheckoutConfig) => setHome(current => ({ new_checkout: edit(current.new_checkout ?? {}) }));
  const setSec = <K extends Exclude<keyof NcResolved, "advanced">>(k: K, patch: Partial<NcResolved[K]>) => editCheckout(current => ({ ...current, [k]: { ...(current[k] ?? {}), ...patch } } as NewCheckoutConfig));
  // Ativa a nova preferência só no rascunho que está sendo editado; lojas publicadas não mudam.
  useEffect(() => {
    if (key === "summary" && raw.summary?.highlight_pix_initially === undefined) setSec("summary", { highlight_pix_initially: true });
  }, [key, raw.summary?.highlight_pix_initially]);
  const st = (patch: import("@/lib/new-checkout").NcSharedStyle) => editCheckout(current => updateCheckoutStyle(current, patch));
  const adv = ncAdvanced(cfg, key);
  const setAdv = (patch: Partial<typeof adv>) => editCheckout(current => ({ ...current, advanced: { ...(current.advanced ?? {}), [key]: { ...(current.advanced?.[key] ?? {}), ...patch } } }));
  const sec = "space-y-4";
  const shared = cfg.style.shared ?? {};
  const typography = ncTypography(cfg.style);
  const typeLabels: Record<NcTypeRole, string> = { title: 'Títulos principais', content: 'Conteúdo', secondary: 'Informações secundárias', auxiliary: 'Informações auxiliares', value: 'Preços e valores', total: 'Totais destacados', product: 'Produtos e métodos de pagamento', button: 'Botões', field_label: 'Rótulos dos campos', field_input: 'Textos preenchidos' };
  const setType = (role: NcTypeRole, patch: Partial<NcTypeRule>) => st({ typography: { ...shared.typography, [role]: { ...shared.typography?.[role], ...patch } } });
  const paymentLook = cfg.payment.custom_style ? cfg.payment : {
    ...cfg.payment,
    card_border_color: shared.border ?? cfg.payment.card_border_color,
    card_border_width: shared.card_border_width ?? cfg.payment.card_border_width,
    card_border_style: shared.card_border_style ?? cfg.payment.card_border_style,
    ...(shared.radius !== undefined ? { corner_shape: "custom" as const, corner_radius: shared.radius } : {}),
    card_bg: shared.card_bg ?? cfg.payment.card_bg, card_shadow: shared.shadow ?? cfg.payment.card_shadow,
    card_padding: shared.card_padding ?? cfg.payment.card_padding, card_gap: shared.section_gap ?? cfg.payment.card_gap,
  };
  const setPaymentLook = (patch: Partial<NcResolved["payment"]>) => setSec("payment", { ...paymentLook, ...patch, custom_style: true });

  const content = (() => {
    switch (key) {
      case "header": return <div className={sec}>
        <Toggle label="Exibir cabeçalho" checked={cfg.header.visible} onChange={v => setSec("header", { visible: v })} />
        <ImageField label="Logo do checkout" value={cfg.header.logo_url ?? ""} onChange={v => setSec("header", { logo_url: v || null })} uploadImage={uploadImage} />
        <Note>Sem logo própria, usa a logo do checkout ou da loja.</Note>
        <h3 className="border-t border-border pt-4 text-xs font-semibold">Selo de compra segura</h3>
        <Toggle label="Exibir selo de compra segura" checked={cfg.header.security_visible} onChange={v=>setSec('header',{security_visible:v})}/>
        <Pick label="Ícone do selo" value={cfg.header.security_icon} options={[["shield","Escudo"],["lock","Cadeado"]]} onChange={v=>setSec('header',{security_icon:v as 'shield'|'lock'})}/>
        <Text label="Texto do selo" value={cfg.header.security_text} max={60} area onChange={v=>setSec('header',{security_text:v})}/>
        {cfg.header.security_icon==='lock'&&<Note>Use uma quebra de linha para separar o título em negrito do texto abaixo.</Note>}
      </div>;
      case 'notice': return <div className={sec}>
        <Toggle label="Exibir barra de aviso" checked={cfg.notice.visible} onChange={v=>setSec('notice',{visible:v})}/>
        <Text label="Texto da barra de aviso" value={cfg.notice.text} max={200} area onChange={v=>setSec('notice',{text:v})}/>
        <NativeToggle label="Usar toda a largura da barra" checked={cfg.notice.full_width} onChange={v=>setSec('notice',{full_width:v})}/>
        <Note>A barra aparece abaixo do cabeçalho. O banner superior fica guardado e volta a aparecer, se estiver ligado, ao desativar a barra.</Note>
        <h3 className="border-t border-border pt-4 text-xs font-semibold">Contador regressivo</h3>
        <NativeToggle label="Ativar contador regressivo" checked={cfg.notice.timer_enabled} onChange={v=>setSec('notice',{timer_enabled:v})}/>
        {!cfg.notice.timer_enabled&&<Note>O texto ocupa sozinho a barra. Ajuste seu tamanho, alinhamento e a altura da faixa na aba Estilo.</Note>}
        {cfg.notice.timer_enabled&&<>
          <Num label="Duração do contador" value={cfg.notice.timer_minutes} min={1} max={99} unit=" min" onChange={v=>setSec('notice',{timer_minutes:v})}/>
          <Toggle label="Reiniciar contador ao terminar" checked={cfg.notice.timer_repeat} onChange={v=>setSec('notice',{timer_repeat:v})}/>
          {!cfg.notice.timer_repeat&&<Text label="Mensagem ao terminar o tempo" value={cfg.notice.expired_text} max={200} area onChange={v=>setSec('notice',{expired_text:v})}/>}
          <Button type="button" variant="outline" size="sm" onClick={()=>setSec('notice',{timer_id:crypto.randomUUID()})}>Criar nova contagem</Button>
          <Note>{cfg.notice.timer_repeat ? `Na loja, o contador volta automaticamente para ${cfg.notice.timer_minutes} minutos ao zerar. A barra mantém o texto original, sem mensagem de encerramento.` : 'Na loja, o prazo continua ao atualizar a página e termina sem reiniciar sozinho.'} Na prévia, o relógio fica parado. As alterações passam a valer ao publicar.</Note>
        </>}
      </div>;
      case "banner": return <div className={sec}>
        <Toggle label="Exibir banner" checked={cfg.banner.visible} onChange={v => setSec("banner", { visible: v })} />
        {cfg.notice.visible&&<Note>A Barra de aviso está ativa e aparece no lugar desta imagem. Desative-a para exibir novamente o banner.</Note>}
        <ImageField label="Imagem para celular" value={cfg.banner.image_mobile} onChange={v => setSec("banner", { image_mobile: v })} uploadImage={uploadImage} />
        <ImageField label="Imagem para computador" value={cfg.banner.image_desktop} onChange={v => setSec("banner", { image_desktop: v })} uploadImage={uploadImage} />
        <Text label="Link ao clicar (opcional)" value={cfg.banner.link} onChange={v => setSec("banner", { link: v })} max={500} />
        <Text label="Descrição da imagem" value={cfg.banner.alt} onChange={v => setSec("banner", { alt: v })} max={120} />
      </div>;
      case "coupon": return <div className={sec}>
        <Toggle label="Exibir campo de cupom" checked={cfg.coupon.visible} onChange={v => setSec("coupon", { visible: v })} />
        <Text label="Título" value={cfg.coupon.title} onChange={v => setSec("coupon", { title: v })} max={60} />
        <Text label="Texto do campo" value={cfg.coupon.placeholder} onChange={v => setSec("coupon", { placeholder: v })} max={60} />
        <Text label="Texto do botão" value={cfg.coupon.button_label} onChange={v => setSec("coupon", { button_label: v })} max={30} />
        <div className="border-t border-border pt-4"><StoreCouponsManager storeId={storeId} /></div>
      </div>;
      case "summary": return <div className={sec}>
        <Toggle label="Exibir resumo" checked={cfg.summary.visible} onChange={v => setSec("summary", { visible: v })} />
        <Text label="Título" value={cfg.summary.title} onChange={v => setSec("summary", { title: v })} max={60} />
        <Text label="Texto da quantidade" value={cfg.summary.items_label} onChange={v => setSec("summary", { items_label: v })} max={60} />
        <Toggle label="Começar aberto" checked={cfg.summary.expanded} onChange={v => setSec("summary", { expanded: v })} />
        <Toggle label="Destacar desconto no Pix desde o início" checked={cfg.summary.highlight_pix_initially} onChange={v => setSec("summary", { highlight_pix_initially: v })} />
        <Toggle label="Mostrar parcelas sem juros" checked={cfg.summary.show_installments} onChange={v => setSec("summary", { show_installments: v })} />
        <Toggle label="Mostrar selo de economia" checked={cfg.summary.show_savings} onChange={v => setSec("summary", { show_savings: v })} />
        <Text label="Texto do selo de economia" value={cfg.summary.savings_text} onChange={v => setSec("summary", { savings_text: v })} max={80} />
        <Note>Produtos, quantidades, frete, cupom e descontos vêm do carrinho e das regras reais da loja.</Note>
      </div>;
      case "customer": return <div className={sec}>
        <Text label="Título da etapa" value={cfg.customer.title} onChange={v => setSec("customer", { title: v })} max={40} />
        <Text label="Nome completo" value={cfg.customer.name_label} onChange={v => setSec("customer", { name_label: v })} max={40} />
        <Text label="E-mail" value={cfg.customer.email_label} onChange={v => setSec("customer", { email_label: v })} max={40} />
        <Text label="Celular" value={cfg.customer.phone_label} onChange={v => setSec("customer", { phone_label: v })} max={40} />
        <Text label="CPF" value={cfg.customer.document_label} onChange={v => setSec("customer", { document_label: v })} max={40} />
        <Text label="Botão" value={cfg.customer.button_label} onChange={v => setSec("customer", { button_label: v })} max={40} />
        <Note>Todos os campos são obrigatórios e validados (e-mail, celular com DDD e CPF).</Note>
      </div>;
      case "delivery": return <div className={sec}>
        <Text label="Título da etapa" value={cfg.delivery.title} onChange={v => setSec("delivery", { title: v })} max={40} />
        <Toggle label="Exibir selo ao lado do título" checked={cfg.delivery.badge_visible} onChange={v => setSec("delivery", { badge_visible: v })} />
        {cfg.delivery.badge_visible && <Text label="Texto do selo" value={cfg.delivery.badge_text} onChange={v => setSec("delivery", { badge_text: v })} max={30} />}
        <Text label="Rótulo do CEP" value={cfg.delivery.cep_label} onChange={v => setSec("delivery", { cep_label: v })} max={40} />
        <Text label="Botão confirmar endereço" value={cfg.delivery.confirm_label} onChange={v => setSec("delivery", { confirm_label: v })} max={40} />
        <Text label="Botão continuar" value={cfg.delivery.continue_label} onChange={v => setSec("delivery", { continue_label: v })} max={40} />
      </div>;
      case "shipping": return <div className={sec}>
        <Text label="Título" value={cfg.shipping.title} onChange={v => setSec("shipping", { title: v })} max={40} />
        <Text label="Descrição" value={cfg.shipping.description} onChange={v => setSec("shipping", { description: v })} max={160} />
        <Toggle label="Mostrar prazo de entrega" checked={cfg.shipping.show_deadline} onChange={v => setSec("shipping", { show_deadline: v })} />
        <CheckoutShippingProperties home={home} setHome={setHome} />
      </div>;
      case "card_decline": return <div className={sec}>
        <Note>Este é o aviso mostrado quando não for possível processar o pagamento com cartão. Editar ou visualizar não realiza cobranças. Campos em branco mantêm o texto atual da loja.</Note>
        <Text label="Título do aviso" value={raw.card_decline?.title ?? cardFailure.title} onChange={v => setSec('card_decline', { title: v })} max={120} />
        <Text label="Mensagem do aviso" value={raw.card_decline?.message ?? cardFailure.message} onChange={v => setSec('card_decline', { message: v })} max={300} area />
        <Text label="Texto do botão para Pix" value={raw.card_decline?.pix_label ?? cardFailure.pix_label} onChange={v => setSec('card_decline', { pix_label: v })} max={40} />
        <Text label="Texto do botão de tentar novamente" value={raw.card_decline?.retry_label ?? cardFailure.retry_label} onChange={v => setSec('card_decline', { retry_label: v })} max={40} />
        <Note>O botão para Pix apenas seleciona essa forma de pagamento. O cliente confirma a geração do código no botão Finalizar compra.</Note>
      </div>;
      case "payment": return <div className={sec}>
        <Pick label="Modelo do formulário de cartão" value={cfg.payment.card_model} onChange={v => setSec("payment", { card_model: v as NcResolved["payment"]["card_model"] })} options={[["clean", "Clean — campos e botão no cartão"], ["classic", "Clássico"]]} />
        <Toggle label="Mostrar cabeçalho do cartão" checked={cfg.payment.card_notice_visible} onChange={v => setSec("payment", { card_notice_visible: v })} />
        <Text label="Texto do cabeçalho do cartão" value={cfg.payment.card_notice_text} onChange={v => setSec("payment", { card_notice_text: v })} max={240} area />
        <Color label="Fundo do cabeçalho do cartão" value={cfg.payment.card_notice_bg} onChange={v => setSec("payment", { card_notice_bg: v })} />
        <Color label="Cor do texto do cabeçalho" value={cfg.payment.card_notice_color} onChange={v => setSec("payment", { card_notice_color: v })} />
        <Note>Este cabeçalho é apenas um aviso editável. Os juros e os valores cobrados continuam seguindo Condições de Pagamento.</Note>
        <Pick label="Ordem dos métodos" value={cfg.payment.order} onChange={v => setSec("payment", { order: v as NcResolved["payment"]["order"] })} options={[["pix_first", "Pix primeiro"], ["card_first", "Cartão de crédito primeiro"]]} />
        <Pick label="Método selecionado inicialmente" value={cfg.payment.initial_method} onChange={v => setSec("payment", { initial_method: v as NcResolved["payment"]["initial_method"] })} options={[...(cfg.payment.initial_method === "legacy" ? [["legacy", "Comportamento atual (não alterado)"] as [string, string]] : []), ["pix", "Pix"], ["card", "Cartão de crédito"], ["none", "Nenhum — o cliente escolhe"]]} />
        <Text label="Título da etapa" value={cfg.payment.title} onChange={v => setSec("payment", { title: v })} max={40} />
        <Text label="Nome do Pix" value={cfg.payment.pix_label} onChange={v => setSec("payment", { pix_label: v })} max={40} />
        <Text label="Texto do Pix" value={cfg.payment.pix_text} onChange={v => setSec("payment", { pix_text: v })} max={240} area />
        <Text label="Nome do cartão" value={cfg.payment.card_label} onChange={v => setSec("payment", { card_label: v })} max={40} />
        <Text label="Texto do cartão" value={cfg.payment.card_text} onChange={v => setSec("payment", { card_text: v })} max={240} area />
        <Toggle label="Mostrar selo de desconto do Pix" checked={cfg.payment.show_pix_badge} onChange={v => setSec("payment", { show_pix_badge: v, show_card_badge: cfg.payment.show_card_badge })} />
        <Toggle label="Mostrar selo de parcelamento do cartão" checked={cfg.payment.show_card_badge} onChange={v => setSec("payment", { show_card_badge: v, show_pix_badge: cfg.payment.show_pix_badge })} />
        <Note>Só aparecem as formas ativas em Pagamentos. Descontos e parcelas seguem Condições de Pagamento.</Note>
      </div>;
      case "offer": {
        const eligible = products.filter(p => !(p.variants ?? []).length && Number(p.stock ?? 0) > 0);
        return <div className={sec}>
          <Toggle label="Ativar oferta adicional" checked={cfg.offer.enabled} onChange={v => setSec("offer", { enabled: v })} />
          <label className="block space-y-1 text-xs font-medium"><span>Produto oferecido</span>
            <select value={cfg.offer.product_id ?? ""} onChange={e => { const p = products.find(x => x.id === e.target.value); setSec("offer", { product_id: p?.id ?? null, product_slug: p?.slug ?? null }); }} className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm">
              <option value="">Escolha um produto</option>
              {eligible.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}
            </select>
          </label>
          <Text label="Título" value={cfg.offer.title} onChange={v => setSec("offer", { title: v })} max={80} />
          <Text label="Subtítulo (opcional)" value={cfg.offer.subtitle} onChange={v => setSec("offer", { subtitle: v })} max={200} />
          <Text label="Selo" value={cfg.offer.badge_text} onChange={v => setSec("offer", { badge_text: v })} max={30} />
          <Text label="Botão" value={cfg.offer.cta_label} onChange={v => setSec("offer", { cta_label: v })} max={40} />
          <Note>Só produtos desta loja, sem variações e com estoque. O preço é o do cadastro e é conferido no servidor. Para testar a cobrança com o produto extra, publique a aparência.</Note>
        </div>;
      }
      case "finish": return <div className={sec}>
        <Text label="Texto do botão" value={cfg.finish.label} onChange={v => setSec("finish", { label: v })} max={40} />
        <Toggle label="Mostrar economia" checked={cfg.finish.show_savings} onChange={v => setSec("finish", { show_savings: v })} />
        {cfg.finish.show_savings && <Text label="Texto da economia" value={cfg.finish.savings_text} onChange={v => setSec("finish", { savings_text: v })} max={80} />}
        <Toggle label="Mostrar texto de segurança" checked={cfg.finish.show_security} onChange={v => setSec("finish", { show_security: v })} />
        {cfg.finish.show_security && <Text label="Texto de segurança" value={cfg.finish.security_text} onChange={v => setSec("finish", { security_text: v })} max={120} />}
        <Note>A economia soma apenas cupom e desconto do Pix realmente aplicados.</Note>
      </div>;
      case "footer": return store ? <CheckoutFooterProperties store={store} raw={raw.footer} onChange={patch => setSec("footer", patch)} uploadImage={uploadImage} tab="content" /> : null;
      case "pix": return <div className={sec}>
        <Toggle label="Acabamento luminoso do Pix" checked={cfg.pix.visual_finish === "luminous"} onChange={v => setSec("pix", { visual_finish: v ? "luminous" : "standard" })} />
        <Pick label="Visual da tela Pix" value={cfg.pix.layout} onChange={v => setSec("pix", { layout: v as NcResolved["pix"]["layout"] })} options={[["clean", "Clean"], ["default", "Clássico"]]} />
        <Text label="Título" value={cfg.pix.title} onChange={v => setSec("pix", { title: v })} max={120} area />
        <Text label="Texto abaixo do cronômetro" value={cfg.pix.expire_text} onChange={v => setSec("pix", { expire_text: v })} max={60} />
        <Text label="Rótulo do valor" value={cfg.pix.amount_label} onChange={v => setSec("pix", { amount_label: v })} max={40} />
        <Text label="Botão copiar" value={cfg.pix.copy_label} onChange={v => setSec("pix", { copy_label: v })} max={40} />
        <Toggle label="Mostrar “Como pagar?”" checked={cfg.pix.show_how} onChange={v => setSec("pix", { show_how: v })} />
        {cfg.pix.show_how && <>
          <Text label="Título das instruções" value={cfg.pix.how_title} onChange={v => setSec("pix", { how_title: v })} max={60} />
          {[0, 1, 2].map(i => <Text key={i} label={`Passo ${i + 1} (use **texto** para negrito)`} value={cfg.pix.steps[i] ?? ""} onChange={v => { const steps = [...cfg.pix.steps]; steps[i] = v; setSec("pix", { steps }); }} max={200} />)}
        </>}
        <h3 className="border-t border-border pt-4 text-xs font-semibold">Abaixo do botão copiar Pix</h3>
        <Toggle label="Mostrar aguardando pagamento" checked={cfg.pix.show_pending} onChange={v => setSec("pix", { show_pending: v })} />
        {cfg.pix.show_pending && <Text label="Texto de aguardando pagamento" value={cfg.pix.pending_text} onChange={v => setSec("pix", { pending_text: v })} max={80} />}
        <Toggle label="Mostrar aviso abaixo do botão" checked={cfg.pix.show_notice} onChange={v => setSec("pix", { show_notice: v })} />
        {cfg.pix.show_notice && <div className="space-y-2">
          <label htmlFor={pixNoticeId} className="block text-xs font-medium">Texto do aviso (use **texto** para negrito)</label>
          <Textarea
            id={pixNoticeId}
            aria-describedby={`${pixNoticeId}-help ${pixNoticeId}-count`}
            value={cfg.pix.notice}
            onInput={event => setSec("pix", { notice: event.currentTarget.value })}
            onChange={event => setSec("pix", { notice: event.currentTarget.value })}
            placeholder="Digite aqui o texto do aviso que aparecerá na página Pix."
            maxLength={300}
            rows={6}
            className="min-h-36 resize-y bg-background text-foreground"
          />
          <p id={`${pixNoticeId}-help`} className="text-[11px] leading-relaxed text-muted-foreground">O texto aparece no quadro amarelo abaixo do botão Copiar código Pix. Você pode digitar, colar ou apagar a mensagem.</p>
          <p id={`${pixNoticeId}-count`} className="text-right text-[11px] text-muted-foreground">{cfg.pix.notice.length}/300 caracteres</p>
        </div>}
        <NativeToggle label="Mostrar ícone de informação no aviso" checked={cfg.pix.notice_icon} onChange={v => setSec("pix", { notice_icon: v })} />
        <NativeToggle label="Mostrar faixa de selos" checked={cfg.pix.show_seals} onChange={v => setSec("pix", { show_seals: v })} />
        {cfg.pix.show_seals && <>
          <NativeToggle label="Selo de pagamento" checked={cfg.pix.payment_seal_visible} onChange={v => setSec("pix", { payment_seal_visible: v })} />
          {cfg.pix.payment_seal_visible && <>
            <Text label="Título do selo de pagamento" value={cfg.pix.payment_seal_title} max={35} onChange={v => setSec("pix", { payment_seal_title: v })} />
            <Text label="Subtítulo do selo de pagamento" value={cfg.pix.payment_seal_subtitle} max={35} onChange={v => setSec("pix", { payment_seal_subtitle: v })} />
          </>}
          <NativeToggle label="Selo central / logo" checked={cfg.pix.brand_seal_visible} onChange={v => setSec("pix", { brand_seal_visible: v })} />
          {cfg.pix.brand_seal_visible && <>
            <ImageField label="Logo do selo central (opcional)" value={cfg.pix.brand_seal_logo} onChange={v => setSec("pix", { brand_seal_logo: v })} uploadImage={uploadImage} />
            <Text label="Nome do selo central" value={cfg.pix.brand_seal_title} max={35} onChange={v => setSec("pix", { brand_seal_title: v })} />
            <Text label="Subtítulo do selo central" value={cfg.pix.brand_seal_subtitle} max={35} onChange={v => setSec("pix", { brand_seal_subtitle: v })} />
          </>}
          <NativeToggle label="Selo de conexão protegida" checked={cfg.pix.connection_seal_visible} onChange={v => setSec("pix", { connection_seal_visible: v })} />
          {cfg.pix.connection_seal_visible && <>
            <Text label="Título do selo de conexão" value={cfg.pix.connection_seal_title} max={35} onChange={v => setSec("pix", { connection_seal_title: v })} />
            <Text label="Subtítulo do selo de conexão" value={cfg.pix.connection_seal_subtitle} max={35} onChange={v => setSec("pix", { connection_seal_subtitle: v })} />
          </>}
          <Note>Use o nome do favorecido que aparece na cobrança e apenas marcas ou certificações que sua loja possui.</Note>
        </>}
        <Note>Código, valor e prazo vêm da cobrança real do gateway. A prévia usa um código de exemplo.</Note>
      </div>;
      case "style": return <div className={sec}><Note>Use a aba Estilo para cores, fontes e espaçamentos de todo o checkout.</Note></div>;
    }
  })();

  const style = (() => {
    switch (key) {
      case "header": return <div className={sec}>
        <Pick label="Acabamento do cabeçalho" value={cfg.header.visual_finish} options={[["glass", "Vidro em degradê"], ["luminous", "Brilho dos ícones da home"], ["standard", "Clássico"]]} onChange={v => setSec("header", { visual_finish: v as "standard" | "luminous" | "glass" })} />
        <Color label={cfg.header.visual_finish === "luminous" ? "Cor de destaque do fundo" : "Fundo"} value={cfg.header.bg} onChange={v => setSec("header", { bg: v })} />
        {cfg.header.visual_finish === "luminous" && <Toggle label="Adaptar a logo ao fundo claro" checked={cfg.header.luminous_tint_logo} onChange={v => setSec("header", { luminous_tint_logo: v })} />}
        <Num label="Altura" value={cfg.header.height} min={44} max={96} onChange={v => setSec("header", { height: v })} />
        <Num label="Largura da logo · celular" value={cfg.header.logo_width_mobile} min={60} max={220} onChange={v => setSec("header", { logo_width_mobile: v })} />
        <Num label="Largura da logo · computador" value={cfg.header.logo_width_desktop} min={80} max={300} onChange={v => setSec("header", { logo_width_desktop: v })} />
        <label className="block space-y-1 text-xs font-medium"><span>Alinhamento</span><select value={cfg.header.align} onChange={e => setSec("header", { align: e.target.value as "center" | "left" })} className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm"><option value="center">Centralizado</option><option value="left">À esquerda</option></select></label>
        <HeaderGradientProperties value={cfg.header.gradient_line} onChange={patch => editCheckout(current => ({ ...current, header: { ...current.header, gradient_line: { ...cfg.header.gradient_line, ...current.header?.gradient_line, ...patch } } }))} />
        <h3 className="border-t border-border pt-4 text-xs font-semibold">Selo de compra segura</h3>
        <Color label="Cor do ícone do selo" value={cfg.header.visual_finish === "luminous" ? cfg.header.luminous_security_icon_color : cfg.header.security_icon_color} onChange={v=>setSec('header',cfg.header.visual_finish === "luminous" ? {luminous_security_icon_color:v} : {security_icon_color:v})}/>
        <Color label="Cor do texto do selo" value={cfg.header.visual_finish === "luminous" ? cfg.header.luminous_security_text_color : cfg.header.security_text_color} onChange={v=>setSec('header',cfg.header.visual_finish === "luminous" ? {luminous_security_text_color:v} : {security_text_color:v})}/>
        <Num label="Tamanho do ícone do selo" value={cfg.header.security_icon_size} min={14} max={32} onChange={v=>setSec('header',{security_icon_size:v})}/>
        <Num label="Tamanho do texto do selo" value={cfg.header.security_text_size} min={8} max={14} onChange={v=>setSec('header',{security_text_size:v})}/>
      </div>;
      case 'notice': return <div className={sec}>
        <Color label="Fundo da barra de aviso" value={cfg.notice.bg} onChange={v=>setSec('notice',{bg:v})}/>
        <Color label="Cor do texto da barra" value={cfg.notice.text_color} onChange={v=>setSec('notice',{text_color:v})}/>
        <Num label="Altura mínima da barra" value={cfg.notice.height} min={36} max={96} onChange={v=>setSec('notice',{height:v})}/>
        <Num label="Tamanho do texto da barra" value={cfg.notice.font_size} min={10} max={20} onChange={v=>setSec('notice',{font_size:v})}/>
        <Pick label="Espessura do texto da barra" value={String(cfg.notice.font_weight)} options={[["400","Normal"],["500","Médio"],["600","Seminegrito"],["700","Negrito"],["800","Forte"],["900","Muito forte"]]} onChange={v=>setSec('notice',{font_weight:Number(v)})}/>
        <Pick label="Alinhamento sem contador" value={cfg.notice.align} options={[["left","À esquerda"],["center","Centralizado"]]} onChange={v=>setSec('notice',{align:v as 'left'|'center'})}/>
        <h3 className="border-t border-border pt-4 text-xs font-semibold">Contador regressivo</h3>
        <Color label="Cor dos números do contador" value={cfg.notice.timer_color} onChange={v=>setSec('notice',{timer_color:v})}/>
        <Color label="Cor das bordas do contador" value={cfg.notice.timer_border_color} onChange={v=>setSec('notice',{timer_border_color:v})}/>
        <Num label="Tamanho dos números do contador" value={cfg.notice.timer_size} min={12} max={24} onChange={v=>setSec('notice',{timer_size:v})}/>
        <Num label="Arredondamento do contador" value={cfg.notice.timer_radius} min={0} max={16} onChange={v=>setSec('notice',{timer_radius:v})}/>
      </div>;
      case "banner": return <div className={sec}><Num label="Arredondamento" value={cfg.banner.radius} min={0} max={24} onChange={v => setSec("banner", { radius: v })} /></div>;
      case "coupon": return <div className={sec}><Color label="Cor do título" value={cfg.coupon.title_color} onChange={v => setSec("coupon", { title_color: v })} /><Color label="Botão aplicar" value={cfg.coupon.button_bg} onChange={v => setSec("coupon", { button_bg: v })} /></div>;
      case "summary": return <div className={sec}><Color label="Cor do valor" value={cfg.summary.price_color} onChange={v => setSec("summary", { price_color: v })} /></div>;
      case "delivery": return <div className={sec}><Color label="Fundo do selo" value={cfg.delivery.badge_bg} onChange={v => setSec("delivery", { badge_bg: v })} /></div>;
      case "offer": return <div className={sec}><Color label="Fundo do card" value={cfg.offer.bg} onChange={v => setSec("offer", { bg: v })} /><Color label="Borda do card" value={cfg.offer.border} onChange={v => setSec("offer", { border: v })} /></div>;
      case "payment": return <div className={sec}>
        <h3 className="text-sm font-semibold">Estilo dos métodos de pagamento</h3>
        <Color label="Cor da borda" value={paymentLook.card_border_color} onChange={v => setPaymentLook({ card_border_color: v })} />
        <Num label="Espessura da borda" value={paymentLook.card_border_width} min={0} max={4} onChange={v => setPaymentLook({ card_border_width: v })} />
        <Pick label="Estilo da borda" value={paymentLook.card_border_style} onChange={v => setPaymentLook({ card_border_style: v as NcResolved["payment"]["card_border_style"] })} options={[["solid", "Sólida"], ["dashed", "Tracejada"], ["dotted", "Pontilhada"], ["none", "Sem borda"]]} />
        <Pick label="Formato dos cantos" value={paymentLook.corner_shape} onChange={v => { const shape = NC_CORNER_SHAPES.find(s => s.id === v); if (shape) setPaymentLook({ corner_shape: shape.id, ...(shape.radius !== null ? { corner_radius: shape.radius } : {}) }); }} options={NC_CORNER_SHAPES.map(s => [s.id, s.radius === null ? s.label : `${s.label} — ${s.radius}px`] as [string, string])} />
        {paymentLook.corner_shape === "custom" && <Num label="Raio personalizado" value={paymentLook.corner_radius} min={0} max={32} onChange={v => setPaymentLook({ corner_radius: v })} />}
        <Color label="Fundo dos cards" value={paymentLook.card_bg} onChange={v => setPaymentLook({ card_bg: v })} />
        <Toggle label="Sombra nos cards" checked={paymentLook.card_shadow} onChange={v => setPaymentLook({ card_shadow: v })} />
        <Num label="Espaço interno dos cards" value={paymentLook.card_padding} min={8} max={28} onChange={v => setPaymentLook({ card_padding: v })} />
        <Num label="Espaço entre os cards" value={paymentLook.card_gap} min={4} max={32} onChange={v => setPaymentLook({ card_gap: v })} />
            <div className="border-t border-border pt-4"><div className={sec}><h3 className="text-xs font-semibold">Indicador circular de seleção</h3><Color label="Círculo selecionado" value={paymentLook.radio_color} onChange={v => setPaymentLook({ radio_color: v })} /><Color label="Círculo desmarcado" value={paymentLook.radio_unselected_color} onChange={v => setPaymentLook({ radio_unselected_color: v })} /><Color label="Preenchimento interno" value={paymentLook.radio_fill} onChange={v => setPaymentLook({ radio_fill: v })} /><Num label="Tamanho do círculo" value={paymentLook.radio_size} min={12} max={28} onChange={v => setPaymentLook({ radio_size: v })} /><Num label="Espessura do círculo" value={paymentLook.radio_border_width} min={1} max={4} onChange={v => setPaymentLook({ radio_border_width: v })} /><Num label="Espaço até o ícone do pagamento" value={paymentLook.radio_gap} min={4} max={16} onChange={v => setPaymentLook({ radio_gap: v })} /></div></div>
      </div>;
      case "footer": return store ? <CheckoutFooterProperties store={store} raw={raw.footer} onChange={patch => setSec("footer", patch)} uploadImage={uploadImage} tab="style" /> : null;
      case "pix": return <div className={sec}>
        <Color label="Cronômetro" value={cfg.pix.timer_color} onChange={v => setSec("pix", { timer_color: v })} />
        <Color label="Texto de aguardando pagamento" value={cfg.pix.pending_color} onChange={v => setSec("pix", { pending_color: v })} />
        <Color label="Círculo de aguardando pagamento" value={cfg.pix.pending_spinner_color} onChange={v => setSec("pix", { pending_spinner_color: v })} />
        <Color label="Botão copiar" value={cfg.pix.button_bg} onChange={v => setSec("pix", { button_bg: v })} />
        <h3 className="border-t border-border pt-4 text-xs font-semibold">Aviso e selos</h3>
        <Color label="Fundo do aviso e dos selos" value={cfg.pix.notice_bg} onChange={v => setSec("pix", { notice_bg: v })} />
        <Color label="Texto do aviso" value={cfg.pix.notice_color} onChange={v => setSec("pix", { notice_color: v })} />
        <Color label="Borda do aviso e dos selos" value={cfg.pix.notice_border} onChange={v => setSec("pix", { notice_border: v })} />
        <Color label="Cor dos selos" value={cfg.pix.seal_color} onChange={v => setSec("pix", { seal_color: v })} />
      </div>;
      default: return null;
    }
  })();

  const global = <div className={sec}>
    <h3 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Etapas do checkout</h3>
    <Toggle label="Brilho suave nos números e na linha" checked={cfg.style.step_finish === "luminous"} onChange={v => st({ step_finish: v ? "luminous" : "standard" })} />
    <p className="text-[11px] leading-relaxed text-muted-foreground">Desative para voltar ao acabamento original. As cores escolhidas são mantidas.</p>
    <h3 className="border-t border-border pt-4 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Cores do checkout</h3>
    <Color label="Destaque das etapas" value={cfg.style.accent} onChange={v => st({ accent: v })} />
    <Color label="Cor dos títulos" value={cfg.style.heading_color} onChange={v => st({ heading_color: v })} />
    <Color label="Rótulos dos campos" value={cfg.style.label_color} onChange={v => st({ label_color: v })} />
    <Color label="Botões principais" value={cfg.style.button_bg} onChange={v => st({ button_bg: v })} />
    <Color label="Texto dos botões" value={cfg.style.button_text} onChange={v => st({ button_text: v })} />
    <Color label="Fundo da página" value={cfg.style.page_bg} onChange={v => st({ page_bg: v })} />
    <Color label="Fundo dos cards" value={cfg.style.card_bg} onChange={v => st({ card_bg: v })} />
    <Color label="Bordas" value={cfg.style.border} onChange={v => st({ border: v })} />
    <Color label="Fundo dos campos" value={cfg.style.field_bg} onChange={v => st({ field_bg: v })} />
    <Color label="Bordas dos campos" value={cfg.style.field_border} onChange={v => st({ field_border: v })} />
    <Color label="Textos" value={cfg.style.text} onChange={v => st({ text: v })} />
    <Color label="Textos secundários" value={cfg.style.muted} onChange={v => st({ muted: v })} />
    <Color label="Sucesso / descontos" value={cfg.style.success} onChange={v => st({ success: v })} />
    <Color label="Erros" value={cfg.style.error} onChange={v => st({ error: v })} />
    <h3 className="border-t border-border pt-4 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Tipografia por função</h3>
    <Note>Referência: Resumo do pedido aprovado. Estes controles afetam as demais seções; o resumo permanece preservado.</Note>
    {([...NC_TYPE_ROLES.filter(r => r === 'field_label' || r === 'field_input'), ...NC_TYPE_ROLES.filter(r => r !== 'field_label' && r !== 'field_input')]).map(role => <div key={role} className="space-y-4 border-t border-border pt-4">
      <h4 className="text-xs font-semibold">{typeLabels[role]}</h4>
      <Font label={`Fonte · ${typeLabels[role]}`} value={typography[role].font} onChange={v => setType(role, { font: v })} />
      <Num label={`Tamanho · ${typeLabels[role]}`} value={typography[role].size} min={8} max={24} onChange={v => setType(role, { size: v })} />
      <Num label={`Peso · ${typeLabels[role]}`} value={typography[role].weight} min={100} max={900} unit="" onChange={v => setType(role, { weight: v })} />
      <label className="block space-y-2 text-xs font-medium"><span>Altura de linha · {typeLabels[role]} · {typography[role].line_height}</span><Slider aria-label={`Altura de linha · ${typeLabels[role]}`} value={[typography[role].line_height]} min={1} max={2} step={0.01} onValueChange={v => setType(role, { line_height: v[0] ?? typography[role].line_height })} /></label>
    </div>)}
    <h3 className="border-t border-border pt-4 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Formas e espaços</h3>
    <Num label="Espessura das bordas dos cards" value={cfg.style.card_border_width} min={0} max={4} onChange={v => st({ card_border_width: v })} />
    <Pick label="Estilo das bordas dos cards" value={cfg.style.card_border_style} onChange={v => st({ card_border_style: v as NcResolved["style"]["card_border_style"] })} options={[["solid", "Sólida"], ["dashed", "Tracejada"], ["dotted", "Pontilhada"], ["none", "Sem borda"]]} />
    <Num label="Arredondamento dos cards" value={cfg.style.radius} min={0} max={24} onChange={v => st({ radius: v })} />
    <Num label="Arredondamento dos botões" value={cfg.style.button_radius} min={0} max={32} onChange={v => st({ button_radius: v })} />
    <Num label="Arredondamento dos campos" value={cfg.style.field_radius} min={0} max={20} onChange={v => st({ field_radius: v })} />
    <Num label="Altura dos botões" value={cfg.style.button_height} min={40} max={64} onChange={v => st({ button_height: v })} />
    <Num label="Espaço interno dos cards" value={cfg.style.card_padding} min={8} max={28} onChange={v => st({ card_padding: v })} />
    <Num label="Espaço entre blocos" value={cfg.style.section_gap} min={4} max={32} onChange={v => st({ section_gap: v })} />
    <Num label="Espaço entre campos" value={cfg.style.field_gap} min={4} max={32} onChange={v => st({ field_gap: v })} />
    <Num label="Largura no celular" value={cfg.style.max_width} min={280} max={720} onChange={v => st({ max_width: v })} />
    <Num label="Largura no tablet" value={cfg.style.max_width_tablet} min={380} max={1000} onChange={v => st({ max_width_tablet: v })} />
    <Num label="Largura no computador" value={cfg.style.max_width_desktop} min={720} max={1600} onChange={v => st({ max_width_desktop: v })} />
    <Toggle label="Sombra nos cards" checked={cfg.style.shadow} onChange={v => st({ shadow: v })} />

  </div>;

  return <div className="space-y-4">
    <div><h2 className="text-sm font-semibold">{meta?.label ?? "Checkout Yever"}</h2><p className="mt-1 text-xs text-muted-foreground">As alterações ficam no rascunho até você publicar.</p></div>
    {key !== "style" && key !== "customer" && key !== "delivery" && key !== "card_decline" && <div role="tablist" className="grid grid-cols-3 gap-1 rounded-md border border-border p-1">
      {([["content", "Conteúdo"], ["style", "Estilo"], ["advanced", "Avançado"]] as Array<[Tab, string]>).map(([id, label]) => <Button key={id} variant="ghost" type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`rounded px-2 py-1.5 text-[11px] font-medium ${tab === id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-secondary"}`}>{label}</Button>)}
    </div>}
    {(tab === "content" || key === "customer" || key === "delivery" || key === "card_decline") && content}

    {key === "style" ? global : key !== "card_decline" && tab === "style" && (style ?? <Note>A aparência compartilhada fica em Estilo geral do checkout.</Note>)}
    {tab === "advanced" && key !== "card_decline" && <div className="space-y-4">
      {key === "style" ? <Note>Ajustes avançados ficam em cada seção.</Note> : <>
        <Toggle label="Ocultar no celular" checked={adv.hide_mobile} onChange={v => setAdv({ hide_mobile: v })} />
        <Toggle label="Ocultar no computador" checked={adv.hide_desktop} onChange={v => setAdv({ hide_desktop: v })} />
        <Num label="Espaço acima" value={adv.margin_top} min={0} max={48} onChange={v => setAdv({ margin_top: v })} />
        <Num label="Espaço abaixo" value={adv.margin_bottom} min={0} max={48} onChange={v => setAdv({ margin_bottom: v })} />
        {(key === "customer" || key === "delivery" || key === "payment" || key === "finish") && <Note>Etapas obrigatórias: ocultar em um dispositivo impede a compra nele. Use com cuidado.</Note>}
      </>}
    </div>}
  </div>;
}
