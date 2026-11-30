/**
 * Novo Checkout: aparência e textos em `home.new_checkout` (Editor Visual › Compra › Novo Checkout).
 * Só apresentação. Valores, frete, cupons e pagamentos vêm das regras reais da loja e são
 * recalculados no servidor. A ativação para clientes é feita por src/lib/checkout-route.ts.
 * Arquivo seguro para navegador e servidor.
 */
import { z } from 'zod';
import { headerGradientSchema } from './header-gradient';
import { checkoutFooterSchema, CHECKOUT_FOOTER_DEFAULTS } from './checkout-footer';
import { findFontOption, findFontFamily, FONT_FAMILIES } from './store-fonts';
import { resolveProviderError, type PaymentMethodsConfig } from './payment-methods';

const hex = z.string().regex(/^#[0-9a-f]{6}$/i);
const int = (min: number, max: number) => z.number().int().min(min).max(max);
const txt = (n: number) => z.string().max(n);
const url = z.string().max(1000);

export const NC_TYPE_ROLES = ['title', 'content', 'secondary', 'auxiliary', 'value', 'total', 'product', 'button', 'field_label', 'field_input'] as const;
export type NcTypeRole = (typeof NC_TYPE_ROLES)[number];
const ncTypeRule = z.object({ font: txt(40), size: int(8, 24), weight: int(100, 900), line_height: z.number().min(1).max(2) }).partial();
export const ncTypographySchema = z.object({ title: ncTypeRule.optional(), content: ncTypeRule.optional(), secondary: ncTypeRule.optional(), auxiliary: ncTypeRule.optional(), value: ncTypeRule.optional(), total: ncTypeRule.optional(), product: ncTypeRule.optional(), button: ncTypeRule.optional(), field_label: ncTypeRule.optional(), field_input: ncTypeRule.optional() });
export type NcTypeRule = { font: string; size: number; weight: number; line_height: number };
/** Exact rendered summary metrics; inherited weight remains the store's saved weight. */
export function ncTypography(style: NcResolved['style']): Record<NcTypeRole, NcTypeRule> {
  const weight = style.shared?.text_weight ?? ncFontWeight(style.font_body) ?? style.text_weight;
  const defaults: Record<NcTypeRole, NcTypeRule> = {
    title: { font: 'arial', size: 15, weight: 700, line_height: 1.3 },
    content: { font: 'arial', size: 14, weight, line_height: 1.45 },
    secondary: { font: 'arial', size: 12, weight, line_height: 1.4 },
    auxiliary: { font: 'arial', size: 10, weight, line_height: 1.4 },
    value: { font: 'arial', size: 12, weight, line_height: 1.4 },
    total: { font: 'arial', size: 17, weight: 800, line_height: 1.3 },
    product: { font: 'arial', size: 12, weight: 700, line_height: 1.4 },
    button: { font: 'arial', size: style.button_size, weight: style.button_weight, line_height: 1.5 },
    // Reference's public font is Inter; sizes are normalized from the enlarged
    // mobile image, not copied from its bitmap pixels. Input weight is independent.
    field_label: { font: 'inter', size: 11, weight: 700, line_height: 1.4 },
    field_input: { font: 'inter', size: 16, weight: 400, line_height: 1.4 },
  };
  for (const role of NC_TYPE_ROLES) Object.assign(defaults[role], style.shared?.typography?.[role]);
  return defaults;
}

export const ncSharedStyleSchema = z.object({
  step_finish: z.enum(['standard', 'luminous']),
  primary: hex, accent: hex, page_bg: hex, card_bg: hex, border: hex, text: hex, muted: hex, success: hex, error: hex,
  button_bg: hex, button_text: hex, field_bg: hex, field_border: hex, label_color: hex,
  typography: ncTypographySchema.optional(), font_heading: txt(40), font_body: txt(40), font_button: txt(40),
  radius: int(0, 24), button_radius: int(0, 32), field_radius: int(0, 20), card_padding: int(8, 28), section_gap: int(4, 32),
  max_width: int(280, 720), max_width_tablet: int(380, 1000), max_width_desktop: int(720, 1600),
  heading_color: hex, title_weight: int(100, 900), text_weight: int(100, 900), button_weight: int(100, 900), button_size: int(11, 22), field_gap: int(4, 32), card_border_width: int(0, 4), card_border_style: z.enum(['solid', 'dashed', 'dotted', 'none']),
  shadow: z.boolean(), button_height: int(40, 64), title_size: int(12, 22), text_size: int(11, 16),
}).partial();

// Saved legacy fields remain read-only fallbacks; all new shared edits have one home.
export const ncStyleSchema = ncSharedStyleSchema.extend({ shared: ncSharedStyleSchema.optional() });
export type NcSharedStyle = z.infer<typeof ncSharedStyleSchema>;

const sectionsShape = {
  header: z.object({ visible: z.boolean(), bg: hex, gradient_line: headerGradientSchema, bronze_version: txt(60), visual_finish: z.enum(['standard', 'luminous', 'glass']), luminous_tint_logo: z.boolean(), luminous_security_icon_color: hex, luminous_security_text_color: hex, logo_url: url.nullable(), logo_width_mobile: int(60, 220), logo_width_desktop: int(80, 300), height: int(44, 96), align: z.enum(['center', 'left']), security_visible:z.boolean(), security_text:txt(60), security_icon:z.enum(['shield','lock']), security_icon_color:hex, security_text_color:hex, security_icon_size:int(14,32), security_text_size:int(8,14) }).partial(),
  notice:z.object({ visible:z.boolean(), text:txt(200), bg:hex, text_color:hex, height:int(36,96), font_size:int(10,20), font_weight:int(400,900), align:z.enum(['left','center']), full_width:z.boolean(), timer_enabled:z.boolean(), timer_repeat:z.boolean(), timer_minutes:int(1,99), timer_id:txt(60), timer_color:hex, timer_border_color:hex, timer_size:int(12,24), timer_radius:int(0,16), expired_text:txt(200) }).partial(),
  banner: z.object({ visible: z.boolean(), image_mobile: url, image_desktop: url, link: txt(500), alt: txt(120), radius: int(0, 24) }).partial(),
  coupon: z.object({ visible: z.boolean(), title: txt(60), placeholder: txt(60), button_label: txt(30), title_color: hex, button_bg: hex }).partial(),
  summary: z.object({ visible: z.boolean(), title: txt(60), items_label: txt(60), expanded: z.boolean(), highlight_pix_initially: z.boolean(), show_installments: z.boolean(), price_color: hex, show_savings: z.boolean(), savings_text: txt(80) }).partial(),
  customer: z.object({ title: txt(40), name_label: txt(40), email_label: txt(40), phone_label: txt(40), document_label: txt(40), button_label: txt(40) }).partial(),
  delivery: z.object({ title: txt(40), badge_visible: z.boolean(), badge_text: txt(30), badge_bg: hex, cep_label: txt(40), confirm_label: txt(40), continue_label: txt(40) }).partial(),
  shipping: z.object({ title: txt(40), description: txt(160), show_deadline: z.boolean() }).partial(),
  payment: z.object({ order: z.enum(['pix_first', 'card_first']), initial_method: z.enum(['pix', 'card', 'none', 'legacy']), custom_style: z.boolean(), title: txt(40), pix_label: txt(40), pix_text: txt(240), card_label: txt(40), card_text: txt(240), show_badges: z.boolean(), show_pix_badge: z.boolean(), show_card_badge: z.boolean(),
    card_model: z.enum(['classic', 'clean']), card_notice_visible: z.boolean(), card_notice_text: txt(240), card_notice_bg: hex, card_notice_color: hex,
    card_border_color: hex, card_border_width: int(0, 4), card_border_style: z.enum(['solid', 'dashed', 'dotted', 'none']),
    corner_shape: z.enum(['square', 'soft', 'rounded', 'very', 'custom']), corner_radius: int(0, 32),
    card_bg: hex, card_shadow: z.boolean(), card_padding: int(8, 28), card_gap: int(4, 32),
    radio_size: int(12, 28), radio_border_width: int(1, 4), radio_color: hex, radio_fill: hex, radio_unselected_color: hex, radio_gap: int(4, 16) }).partial(),
  card_decline: z.object({ title: txt(120), message: txt(300), retry_label: txt(40), pix_label: txt(40) }).partial(),
  offer: z.object({ enabled: z.boolean(), product_id: z.string().uuid().nullable(), product_slug: txt(200).nullable(), title: txt(80), subtitle: txt(200), cta_label: txt(40), badge_text: txt(30), bg: hex, border: hex }).partial(),
  finish: z.object({ label: txt(40), show_savings: z.boolean(), savings_text: txt(80), show_security: z.boolean(), security_text: txt(120) }).partial(),
  footer: checkoutFooterSchema,
  pix: z.object({
    visual_finish: z.enum(['standard', 'luminous']),
    title: txt(120), expire_text: txt(60), amount_label: txt(40), copy_label: txt(40), copied_label: txt(40),
    layout: z.enum(['default', 'clean']), show_how: z.boolean(), how_title: txt(60), steps: z.array(txt(200)).max(5),
    show_notice: z.boolean(), notice: txt(300), notice_bg: hex, notice_color: hex, notice_border: hex,
    notice_icon: z.boolean(), show_pending: z.boolean(), pending_text: txt(80), pending_color: hex, pending_spinner_color: hex,
    show_seals: z.boolean(), seal_color: hex,
    payment_seal_visible: z.boolean(), payment_seal_title: txt(35), payment_seal_subtitle: txt(35),
    brand_seal_visible: z.boolean(), brand_seal_logo: url, brand_seal_title: txt(35), brand_seal_subtitle: txt(35),
    connection_seal_visible: z.boolean(), connection_seal_title: txt(35), connection_seal_subtitle: txt(35),
    timer_color: hex, button_bg: hex,
  }).partial(),
};

export const NC_SECTION_KEYS = ['header', 'notice', 'banner', 'coupon', 'summary', 'customer', 'delivery', 'shipping', 'payment', 'card_decline', 'offer', 'finish', 'footer', 'pix', 'style'] as const;
export type NcSectionKey = (typeof NC_SECTION_KEYS)[number];

export const ncAdvancedSchema = z.object({ hide_mobile: z.boolean(), hide_desktop: z.boolean(), margin_top: int(0, 48), margin_bottom: int(0, 48) }).partial();

export const newCheckoutSchema = z.object({
  reference_version: z.literal(1).optional(),
  header_notice_version:z.literal(1).optional(),
  pix_presentation_version: z.literal(1).optional(),
  pix_status_version: z.literal(1).optional(),
  card_presentation_version: z.literal(1).optional(),
  style: ncStyleSchema.optional(),
  ...Object.fromEntries(Object.entries(sectionsShape).map(([k, v]) => [k, v.optional()])) as { [K in keyof typeof sectionsShape]: z.ZodOptional<(typeof sectionsShape)[K]> },
  advanced: z.record(z.string().max(20), ncAdvancedSchema).optional(),
});
export type NewCheckoutConfig = z.infer<typeof newCheckoutSchema>;

type Full<T> = { [K in keyof T]-?: Exclude<T[K], undefined> };
export type NcResolved = { [K in keyof typeof sectionsShape]: Full<z.infer<(typeof sectionsShape)[K]>> } & { style: Full<NcSharedStyle> & { shared?: NcSharedStyle }; advanced: NewCheckoutConfig['advanced'] };

export const NC_DEFAULTS: NcResolved = {
  style: {
    step_finish: 'standard',
    primary: '#440125', accent: '#8815b2', page_bg: '#f3f3f5', card_bg: '#ffffff', border: '#e5e7eb', text: '#1f2937', muted: '#6b7280',
    success: '#16a34a', error: '#dc2626', button_bg: '#16a34a', button_text: '#ffffff', field_bg: '#ffffff', field_border: '#d1d5db', label_color: '#8815b2',
    typography: {}, font_heading: 'current', font_body: 'current', font_button: 'current',
    heading_color: '#1f2937', title_weight: 600, text_weight: 400, button_weight: 700, button_size: 15, field_gap: 18, card_border_width: 1, card_border_style: 'solid', max_width_tablet: 480, max_width_desktop: 1266,
    radius: 10, button_radius: 8, field_radius: 6, card_padding: 14, section_gap: 12, max_width: 480, shadow: true, button_height: 48, title_size: 15, text_size: 13,
  },
  header: { visible: true, bg: '#440125', gradient_line: {}, bronze_version: '', visual_finish: 'standard', luminous_tint_logo: true, luminous_security_icon_color: '#b35309', luminous_security_text_color: '#b35309', logo_url: null, logo_width_mobile: 130, logo_width_desktop: 170, height: 58, align: 'center', security_visible:false, security_text:'Compra segura', security_icon:'shield', security_icon_color:'#62626b', security_text_color:'#ffffff', security_icon_size:24, security_text_size:9 },
  notice:{visible:false,text:'Oferta por tempo limitado.',bg:'#e32636',text_color:'#ffffff',height:56,font_size:13,font_weight:700,align:'center',full_width:false,timer_enabled:false,timer_repeat:false,timer_minutes:15,timer_id:'1',timer_color:'#ffffff',timer_border_color:'#ffffff',timer_size:18,timer_radius:7,expired_text:'Continue sua compra com segurança.'},
  banner: { visible: false, image_mobile: '', image_desktop: '', link: '', alt: 'Banner do checkout', radius: 10 },
  coupon: { visible: true, title: 'Adicione seu cupom', placeholder: 'Código do cupom', button_label: 'Aplicar', title_color: '#8815b2', button_bg: '#8815b2' },
  summary: { visible: true, title: 'Resumo do pedido', items_label: 'Produtos no carrinho', expanded: false, highlight_pix_initially: false, show_installments: true, price_color: '#16a34a', show_savings: true, savings_text: 'Você economizou' },
  customer: { title: 'Seus dados', name_label: 'Nome completo', email_label: 'E-mail', phone_label: 'Celular / WhatsApp', document_label: 'CPF', button_label: 'Continuar' },
  delivery: { title: 'Entrega', badge_visible: false, badge_text: 'Envio rápido', badge_bg: '#dc2626', cep_label: 'CEP', confirm_label: 'Confirmar endereço', continue_label: 'Continuar' },
  shipping: { title: 'Opções de frete', description: 'Selecione o método de entrega desejado', show_deadline: true },
  payment: { order: 'card_first', initial_method: 'legacy', custom_style: false, title: 'Pagamento', pix_label: 'Pix', pix_text: 'A forma mais rápida e segura de pagar. A confirmação acontece em poucos minutos.', card_label: 'Cartão de crédito', card_text: 'Pagamento processado em ambiente seguro. Os dados do cartão não ficam salvos na loja.', show_badges: true, show_pix_badge: true, show_card_badge: false,
    card_border_color: '#d1d5db', card_border_width: 1, card_border_style: 'solid', corner_shape: 'rounded', corner_radius: 12,
    card_bg: '#ffffff', card_shadow: false, card_padding: 16, card_gap: 12,
    radio_size: 18, radio_border_width: 2, radio_color: '#440125', radio_fill: '#440125', radio_unselected_color: '#cbd5e1', radio_gap: 12,
    card_model: 'classic', card_notice_visible: false, card_notice_text: '', card_notice_bg: '#fce8eb', card_notice_color: '#e32636' },
  card_decline: { title: '', message: '', retry_label: '', pix_label: '' },
  offer: { enabled: false, product_id: null, product_slug: null, title: 'Aproveite e leve também', subtitle: '', cta_label: 'Adicionar ao pedido', badge_text: 'Oferta', bg: '#fdf8ff', border: '#e9d5ff' },
  finish: { label: 'Finalizar compra', show_savings: true, savings_text: 'Você está economizando', show_security: true, security_text: 'Pagamento 100% seguro · Seus dados protegidos' },
  footer: CHECKOUT_FOOTER_DEFAULTS,
  pix: {
    visual_finish: 'standard',
    title: 'Pix gerado! Pague agora para confirmar seu pedido.', expire_text: 'O código Pix irá expirar', amount_label: 'Valor do pedido', copy_label: 'Copiar código Pix', copied_label: 'Código copiado!',
    show_how: true, how_title: 'Como pagar?',
    steps: ['Acesse seu **Internet Banking** ou app de pagamentos.', 'Acesse a área do **Pix**.', 'Escolha a opção **Pix Copia e Cola** e cole o código.'],
    layout: 'default', show_notice: false, notice: '', notice_bg: '#fffbea', notice_color: '#76612c', notice_border: '#eee5c6',
    notice_icon: false, show_pending: false, pending_text: 'Aguardando pagamento...', pending_color: '#667085', pending_spinner_color: '#ff365e',
    show_seals: false, seal_color: '#76612c',
    payment_seal_visible: true, payment_seal_title: 'Pagamento', payment_seal_subtitle: 'via Pix',
    brand_seal_visible: true, brand_seal_logo: '', brand_seal_title: 'Pix', brand_seal_subtitle: 'Copia e Cola',
    connection_seal_visible: true, connection_seal_title: 'Conexão protegida', connection_seal_subtitle: 'HTTPS',
    timer_color: '#ef4444', button_bg: '#16a34a',
  },
  advanced: undefined,
};

export function resolveNewCheckout(raw: NewCheckoutConfig | undefined | null): NcResolved {
  const out = structuredClone(NC_DEFAULTS) as NcResolved;
  if (!raw) return out;
  for (const key of Object.keys(out) as Array<keyof NcResolved>) {
    if (key === 'advanced') continue;
    const src = (raw as Record<string, unknown>)[key];
    if (!src || typeof src !== 'object') continue;
    for (const [k, v] of Object.entries(src)) if (v !== undefined && k in (out[key] as object)) (out[key] as Record<string, unknown>)[k] = v;
  }
  if (raw.style?.shared) out.style.shared = raw.style.shared;
  if (raw.style?.shared) Object.assign(out.style, raw.style.shared);
  if (!raw.style?.heading_color && !raw.style?.shared?.heading_color) out.style.heading_color = out.style.text;
  if (!raw.style?.max_width_tablet && !raw.style?.shared?.max_width_tablet) out.style.max_width_tablet = out.style.max_width;
  out.advanced = raw.advanced;
  if (raw.header?.security_text_color === undefined) {
    const rgb = out.header.bg.slice(1).match(/.{2}/g)!.map(v=>parseInt(v,16));
    out.header.security_text_color = (rgb[0]!*299+rgb[1]!*587+rgb[2]!*114)/1000 > 150 ? '#62626b' : '#ffffff';
  }
  return out;
}

/** Optional checkout copy overrides the existing provider-failure notice only.
 * Empty/unset fields retain the store's current messages and payment rules. */
export function withCheckoutCardFailure(methods: PaymentMethodsConfig, raw: NewCheckoutConfig['card_decline']): PaymentMethodsConfig {
  const texts = Object.fromEntries(Object.entries(raw ?? {}).filter(([, value]) => typeof value === 'string' && value.trim()));
  if (!Object.keys(texts).length) return methods;
  return { ...methods, provider_error: resolveProviderError({ ...methods.provider_error, ...texts }) };
}

/** Shared editor writes never mutate section content or operational settings. */
export function updateCheckoutStyle(raw: NewCheckoutConfig, patch: NcSharedStyle): NewCheckoutConfig {
  const style = { ...raw.style, shared: { ...raw.style?.shared, ...patch } };
  // Retire overwritten legacy values instead of storing competing configurations.
  for (const key of Object.keys(patch) as Array<keyof NcSharedStyle>) delete style[key];
  const payment = { ...raw.payment };
  const retired: Partial<Record<keyof NcSharedStyle, Array<keyof NonNullable<NewCheckoutConfig['payment']>>>> = {
    border: ['card_border_color'], card_border_width: ['card_border_width'], card_border_style: ['card_border_style'],
    radius: ['corner_shape', 'corner_radius'], card_bg: ['card_bg'], shadow: ['card_shadow'], card_padding: ['card_padding'], section_gap: ['card_gap'],
  };
  if (!payment.custom_style) {
    for (const key of Object.keys(patch) as Array<keyof NcSharedStyle>) for (const old of retired[key] ?? []) delete payment[old];
  }
  return { ...raw, style, ...(raw.payment ? { payment } : {}) };
}

export type NcPaymentMethod = 'pix' | 'card';
export function ncPaymentOrder(order: NcResolved['payment']['order'], pix: boolean, card: boolean): NcPaymentMethod[] {
  const methods: NcPaymentMethod[] = order === 'pix_first' ? ['pix', 'card'] : ['card', 'pix'];
  return methods.filter(method => method === 'pix' ? pix : card);
}
export function ncInitialMethod(initial: NcResolved['payment']['initial_method'], pix: boolean, card: boolean): NcPaymentMethod | null {
  if (initial === 'legacy') return !pix && card ? 'card' : null;
  if (initial === 'none') return null;
  if (initial === 'pix' && pix) return 'pix';
  if (initial === 'card' && card) return 'card';
  return pix !== card ? (pix ? 'pix' : 'card') : null;
}
export function ncAvailableSelection(selected: NcPaymentMethod | null, pix: boolean, card: boolean): NcPaymentMethod | null {
  if (!selected) return null;
  if (selected === 'pix' ? pix : card) return selected;
  return pix !== card ? (pix ? 'pix' : 'card') : null;
}

/** Formatos de canto dos cards de pagamento: os 4 primeiros fixam o raio; "custom" usa o raio livre. */
export const NC_CORNER_SHAPES = [
  { id: 'square', label: 'Quadrado', radius: 0 },
  { id: 'soft', label: 'Levemente arredondado', radius: 6 },
  { id: 'rounded', label: 'Arredondado', radius: 12 },
  { id: 'very', label: 'Muito arredondado', radius: 20 },
  { id: 'custom', label: 'Personalizado', radius: null },
] as const;
export type NcCornerShape = (typeof NC_CORNER_SHAPES)[number]['id'];

/** Raio realmente usado nos cards de pagamento (Pix e cartão usam o mesmo valor). */
export function ncPaymentRadius(cfg: NcResolved): number {
  const shape = NC_CORNER_SHAPES.find(s => s.id === cfg.payment.corner_shape);
  return shape?.radius ?? cfg.payment.corner_radius;
}

/** Ajustes da aba Avançado (ocultar por dispositivo e espaços extras) de uma seção. */
export function ncAdvanced(cfg: NcResolved, key: NcSectionKey): { hide_mobile: boolean; hide_desktop: boolean; margin_top: number; margin_bottom: number } {
  const a = cfg.advanced?.[key] ?? {};
  return { hide_mobile: !!a.hide_mobile, hide_desktop: !!a.hide_desktop, margin_top: a.margin_top ?? 0, margin_bottom: a.margin_bottom ?? 0 };
}

/** Pilha CSS da fonte escolhida ("current" = herda a fonte da loja). */
export function ncFontStack(id: string): string | undefined {
  const fam = findFontFamily(findFontOption(id).family);
  return fam?.stack;
}
export function ncFontWeight(id: string): number | undefined { return findFontOption(id).weight; }

/** Um link do Google Fonts só com as famílias web escolhidas no checkout. */
export function ncFontsHref(style: NcResolved['style']): string | null {
  const ids = new Set([...Object.values(ncTypography(style)).map(r => r.font), style.font_heading, style.font_body, style.font_button].map(id => findFontOption(id).family).filter(Boolean) as string[]);
  const fams = FONT_FAMILIES.filter(f => ids.has(f.id) && f.google);
  return fams.length ? `https://fonts.googleapis.com/css2?${fams.map(f => `family=${f.google}`).join('&')}&display=swap` : null;
}

/** Seções do editor (ordem do documento). `step` diz em qual etapa a prévia precisa estar para mostrar a seção. */
export const NC_EDITOR_SECTIONS: Array<{ key: NcSectionKey; label: string; step?: 1 | 2 | 3 | 'shipping' | 'pix' }> = [
  { key: 'style', label: 'Estilo geral do checkout' },
  { key: 'header', label: 'Cabeçalho do checkout' },
  { key: 'notice', label: 'Barra de aviso' },
  { key: 'banner', label: 'Banner superior' },
  { key: 'coupon', label: 'Cupom de desconto' },
  { key: 'summary', label: 'Resumo do pedido' },
  { key: 'customer', label: 'Etapa 1 · Seus dados', step: 1 },
  { key: 'delivery', label: 'Etapa 2 · Entrega', step: 2 },
  { key: 'shipping', label: 'Opções de frete', step: 'shipping' },
  { key: 'payment', label: 'Etapa 3 · Pagamento', step: 3 },
  { key: 'card_decline', label: 'Recusa de pagamento de um cartão', step: 3 },
  { key: 'offer', label: 'Oferta adicional', step: 3 },
  { key: 'finish', label: 'Botão Finalizar compra', step: 3 },
  { key: 'footer', label: 'Rodapé do checkout' },
  { key: 'pix', label: 'Página de pagamento Pix', step: 'pix' },
];

/** "Texto **negrito**" → partes para renderizar sem HTML cru. */
export function boldParts(text: string): Array<{ text: string; bold: boolean }> {
  return text.split(/(\*\*[^*]+\*\*)/g).filter(Boolean).map(p => p.startsWith('**') && p.endsWith('**') ? { text: p.slice(2, -2), bold: true } : { text: p, bold: false });
}
