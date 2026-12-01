import { z } from 'zod';
import { installmentPlan, pixDiscountCents, type PaymentMethodsConfig } from './payment-methods';
import { ROOT_STOREFRONT_ID } from './storefront-urls';

const color = z.string().regex(/^#[0-9a-f]{6}$/i).optional();
const num = (min: number, max: number) => z.number().min(min).max(max).optional();
const text = z.string().max(300).optional();
const flag = z.boolean().optional();
const icon = z.enum(['card', 'pix', 'wallet', 'banknote', 'shield', 'none']).optional();
const shadow = z.enum(['none', 'soft', 'raised']).optional();
export const productPaymentOptionsSchema = z.object({
 enabled:flag, trigger_show:flag, modal_show:flag, trigger_text:text, trigger_icon:icon,
 position:z.enum(['after_price','after_conditions']).optional(), align:z.enum(['left','center','right']).optional(), width:z.enum(['auto','full','custom']).optional(), width_px:num(100,800), top:num(0,80), bottom:num(0,80),
 trigger_bg:color, trigger_border:color, trigger_color:color, trigger_icon_color:color, trigger_hover_bg:color, trigger_radius:num(0,40), trigger_border_width:num(0,6), trigger_size:num(10,28), trigger_weight:num(400,800), trigger_padding:num(0,48), trigger_height:num(32,100), trigger_shadow:shadow,
 modal_bg:color, modal_border:color, overlay_color:color, overlay_opacity:num(0,95), modal_radius:num(0,32), modal_width:num(280,720), modal_padding:num(12,48), modal_shadow:shadow, gap:num(4,40), close_color:color, close_size:num(16,36),
 title:text, title_color:color, title_size:num(12,32), title_weight:num(400,800), title_bottom:num(0,40),
 card_show:flag, pix_show:flag, order:z.enum(['card_pix','pix_card']).optional(), tab_icon_color:color, tab_active_icon_color:color, tab_border:color, tab_active_bg:color, tab_bg:color, tab_active_color:color, tab_color:color, card_icon:icon, pix_icon:icon, card_icon_url:z.string().url().or(z.literal('')).optional(), pix_icon_url:z.string().url().or(z.literal('')).optional(), tab_icon_size:num(16,40), tab_radius:num(0,24), tab_gap:num(0,40),
 max_installments:num(1,12), cash_show:flag, total_show:flag, total_text:text, list_font:z.string().max(40).optional(), list_color:color, list_size:num(10,24), row_padding:num(4,24), row_bg:color, row_selected_bg:color, row_selectable:flag,
 pix_value_show:flag, pix_discount_show:flag, pix_promo:text, pix_aux:text, pix_value_color:color, pix_promo_color:color, pix_aux_color:color, pix_value_size:num(16,40), pix_text_size:num(10,24), pix_weight:num(400,800),
});
export type ProductPaymentOptionsConfig = z.infer<typeof productPaymentOptionsSchema>;
export const PAYMENT_OPTIONS_DEFAULTS = {
 enabled:true, trigger_show:true, modal_show:true, trigger_text:'Opções de pagamento', trigger_icon:'banknote', position:'after_conditions', align:'left', width:'auto', width_px:260, top:4, bottom:0,
 trigger_bg:'var(--po-surface)', trigger_border:'var(--po-border)', trigger_color:'var(--po-ink)', trigger_icon_color:'var(--po-accent)', trigger_hover_bg:'var(--po-stripe)', trigger_radius:4, trigger_border_width:1, trigger_size:14, trigger_weight:500, trigger_padding:12, trigger_height:38, trigger_shadow:'none',
 modal_bg:'var(--po-surface)', modal_border:'var(--po-border)', overlay_color:'var(--po-overlay)', overlay_opacity:55, modal_radius:8, modal_width:380, modal_padding:20, modal_shadow:'raised', gap:12, close_color:'var(--po-ink)', close_size:24,
 title:'FORMAS DE PAGAMENTO', title_color:'var(--po-ink)', title_size:20, title_weight:700, title_bottom:12,
 card_show:true, pix_show:true, order:'card_pix', tab_icon_color:'var(--po-muted)', tab_active_icon_color:'var(--po-accent)', tab_border:'var(--po-ink)', tab_active_bg:'var(--po-surface)', tab_bg:'var(--po-surface)', tab_active_color:'var(--po-ink)', tab_color:'var(--po-muted)', card_icon:'card', pix_icon:'pix', card_icon_url:'', pix_icon_url:'', tab_icon_size:28, tab_radius:4, tab_gap:12,
 max_installments:12, cash_show:true, total_show:true, total_text:'Total:', list_font:'inherit', list_color:'var(--po-ink)', list_size:12, row_padding:8, row_bg:'var(--po-stripe)', row_selected_bg:'var(--po-selected)', row_selectable:false,
 pix_value_show:true, pix_discount_show:true, pix_promo:'À vista no PIX', pix_aux:'', pix_value_color:'var(--po-ink)', pix_promo_color:'var(--po-ink)', pix_aux_color:'var(--po-muted)', pix_value_size:24, pix_text_size:13, pix_weight:700,
} as const;
type ResolvedPaymentOptions = {[K in keyof ProductPaymentOptionsConfig]-?: Exclude<ProductPaymentOptionsConfig[K],undefined>};
export function resolvePaymentOptions(raw?: ProductPaymentOptionsConfig): ResolvedPaymentOptions {
 const defined=Object.fromEntries(Object.entries(raw??{}).filter(([,value])=>value!==undefined));
 return {...PAYMENT_OPTIONS_DEFAULTS, ...defined} as ResolvedPaymentOptions;
}
export function referencePaymentOptions(storeId: string, raw?: ProductPaymentOptionsConfig) { return storeId === ROOT_STOREFRONT_ID || storeId === 'eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8' || !!raw; }
/** Display limits may only reduce the real plan; these fields never enable a payment gateway. */
export function paymentOptionMethods(pay: PaymentMethodsConfig, raw?: ProductPaymentOptionsConfig): ('card'|'pix')[] {
 const c=resolvePaymentOptions(raw); const methods: ('card'|'pix')[]=c.order==='pix_card'?['pix','card']:['card','pix'];
 return methods.filter(m=>m==='card'?pay.card.enabled&&c.card_show:pay.pix.enabled&&c.pix_show);
}
export function paymentOptionRows(priceCents:number, pay:PaymentMethodsConfig, raw?:ProductPaymentOptionsConfig) {
 const c=resolvePaymentOptions(raw);
 return pay.card.enabled&&c.card_show?installmentPlan(priceCents,pay).filter(p=>p.n<=c.max_installments&&(p.n!==1||c.cash_show)):[];
}
export function paymentOptionPix(priceCents:number,pay:PaymentMethodsConfig) {
 const saving=pixDiscountCents(priceCents,pay);
 return {priceCents:priceCents-saving, saving, discount: saving>0?(pay.pix.discount_type==='percent'?`${pay.pix.discount_value.toLocaleString('pt-BR')}% OFF`:`R$ ${(saving/100).toFixed(2).replace('.',',')} OFF`):''};
}
