import { BENEFIT_ICON_STYLES } from './benefit-icons';
import { z } from 'zod';
import { stickyPurchaseSchema } from './sticky-purchase';
import { productVariantsLookSchema } from './product-variants-look';
import { cardAvailable, installmentPlan, pixDiscountCents, type PaymentMethodsConfig } from './payment-methods';

/**
 * Modelo visual "Compra e pagamento" da Página de produto (Editor Visual).
 * Fica opcional em `home.product_purchase`: sem essa configuração a página mantém
 * o layout de compra já publicado. Só aparência — preços, Pix e parcelas vêm das
 * regras reais da loja e do produto, nunca deste objeto.
 */
const hex = z.string().regex(/^#[0-9a-f]{6}$/i);
const int = (min: number, max: number) => z.number().int().min(min).max(max);

/** Campos visuais comuns aos dois modelos (Drop Meta guarda na raiz; Tema Vision em `vision`). */
const purchaseStyleSchema = z.object({
  // Nome do produto (visual)
  title_color: hex.optional(), title_size: int(16, 48).optional(), title_weight: int(400, 800).optional(),
  title_align: z.enum(['left', 'center']).optional(), title_spacing: int(0, 40).optional(),
  // Selo de economia
  badge_show: z.boolean().optional(), badge_text: z.string().max(40).optional(), badge_bg: hex.optional(), badge_color: hex.optional(),
  badge_shape: z.enum(['pill', 'rounded', 'square']).optional(), badge_size: int(10, 18).optional(),
  badge_position: z.enum(['above', 'beside']).optional(),
  // Preços
  price_color: hex.optional(), price_size: int(18, 48).optional(), price_weight: int(400, 800).optional(),
  compare_show: z.boolean().optional(), compare_color: hex.optional(), compare_size: int(12, 40).optional(),
  installments_show: z.boolean().optional(), installments_color: hex.optional(),
  // Formas de pagamento
  methods_show: z.boolean().optional(), methods_text: z.string().max(40).optional(), methods_color: hex.optional(), methods_bg: hex.optional(),
  methods_shape: z.enum(['pill', 'rounded', 'square']).optional(), methods_radius: int(0, 40).optional(),
  methods_border: hex.optional(), methods_font_size: int(10, 20).optional(), methods_weight: int(400, 800).optional(),
  methods_padding: int(4, 32).optional(), methods_height: int(24, 60).optional(),
  methods_width: z.enum(['auto', 'full', 'custom']).optional(), methods_width_px: int(80, 420).optional(), methods_scale: int(60, 140).optional(),
  // Card Pix
  pix_show: z.boolean().optional(), pix_bg: hex.optional(), pix_text: hex.optional(), pix_secondary: hex.optional(),
  pix_badge_bg: hex.optional(), pix_badge_color: hex.optional(), pix_icon: hex.optional(), pix_radius: int(0, 40).optional(), pix_padding: int(6, 32).optional(),
  pix_width: z.enum(['auto', 'full', 'custom']).optional(), pix_width_px: int(160, 640).optional(), pix_height: int(0, 160).optional(),
  pix_icon_size: int(16, 56).optional(), pix_title_size: int(12, 28).optional(), pix_secondary_size: int(10, 20).optional(),
  pix_badge_size: int(9, 18).optional(), pix_icon_gap: int(4, 28).optional(), pix_badge_gap: int(4, 32).optional(),
  pix_max_px: int(180, 640).optional(), pix_align: z.enum(['left', 'center', 'right']).optional(), pix_badge_pulse: z.boolean().optional(),
  // Quantidade
  qty_bg: hex.optional(), qty_color: hex.optional(), qty_buttons: hex.optional(), qty_border: hex.optional(),
  // Adicionar ao carrinho
  cart_show: z.boolean().optional(), cart_text: z.string().max(40).optional(), cart_bg: hex.optional(), cart_color: hex.optional(),
  cart_icon: hex.optional(), cart_width: z.enum(['auto', 'full']).optional(), cart_font_size: int(12, 20).optional(),
  // Finalizar compra
  buy_show: z.boolean().optional(), buy_text: z.string().max(40).optional(), buy_bg: hex.optional(), buy_color: hex.optional(),
  buy_weight: int(400, 800).optional(), buy_width: z.enum(['auto', 'full']).optional(), buy_font_size: int(12, 22).optional(),
  // Formato e espaçamentos
  button_shape: z.enum(['default', 'rounded', 'square']).optional(), radius: int(0, 40).optional(), button_height: int(40, 68).optional(),
  gap: int(6, 32).optional(), padding_top: int(0, 64).optional(), padding_bottom: int(0, 64).optional(),
  // Espaçamento externo efetivo da seção inteira (px). Ausente = espaçamento atual da página.
  section_top: int(0, 100).optional(), section_bottom: int(0, 100).optional(),
});

/** Benefício do card horizontal: texto livre do lojista (nada é preenchido automaticamente). */
export const visionBenefitSchema = z.object({
  id: z.string().max(40), icon: z.string().max(40), title: z.string().max(40), subtitle: z.string().max(60).optional(),
  // Opcionais: ausente = benefício visível com a cor geral dos ícones.
  enabled: z.boolean().optional(), color: hex.optional(),
});
export const VISION_MAX_BENEFITS = 4;
/** "Estilo dos Cards" do Tema Vision. Ausente ou desligado = layout atual do bloco. */
export const visionCardsSchema = z.object({
  enabled: z.boolean().optional(),
  price_show: z.boolean().optional(), benefits_show: z.boolean().optional(), methods_show: z.boolean().optional(),
  bg: hex.optional(), border_color: hex.optional(), border_width: int(0, 4).optional(), radius: int(0, 32).optional(),
  padding: int(8, 32).optional(), gap: int(6, 32).optional(), icon_color: hex.optional(),
  benefits: z.array(visionBenefitSchema).max(VISION_MAX_BENEFITS).optional(),
  // Aparência do Card de benefícios (todos opcionais; ausentes = visual atual).
  benefits_layout: z.enum(['inline', 'stacked']).optional(),
  benefits_icon_style: z.enum(BENEFIT_ICON_STYLES).optional(),
  benefits_icon_size: int(16, 44).optional(),
  benefits_badge_bg: hex.optional(),
  benefits_title_color: hex.optional(), benefits_text_color: hex.optional(),
  benefits_title_size: int(10, 18).optional(), benefits_text_size: int(9, 16).optional(),
  benefits_uppercase: z.boolean().optional(), benefits_title_line: z.boolean().optional(),
  benefits_dividers: z.boolean().optional(), benefits_mobile_cols: z.enum(['all', '2']).optional(),
});
export type VisionCardsConfig = z.infer<typeof visionCardsSchema>;
export type VisionBenefit = z.infer<typeof visionBenefitSchema>;
/** Campos sem padrão fixo: ausentes mantêm o comportamento atual (tamanho responsivo e cores herdadas). */
type VisionCardsOptional = 'benefits_icon_size' | 'benefits_title_color' | 'benefits_text_color' | 'benefits_title_size' | 'benefits_text_size';
export type VisionCards = { [K in Exclude<keyof VisionCardsConfig, 'benefits' | VisionCardsOptional>]-?: NonNullable<VisionCardsConfig[K]> }
  & Pick<VisionCardsConfig, VisionCardsOptional> & { benefits: VisionBenefit[] };
export const VISION_CARDS_DEFAULTS: VisionCards = {
  enabled: false, price_show: true, benefits_show: true, methods_show: true,
  bg: '#fbf7fd', border_color: '#eadcf0', border_width: 1, radius: 16, padding: 16, gap: 14, icon_color: '#440125', benefits: [],
  benefits_layout: 'inline', benefits_icon_style: 'line', benefits_badge_bg: '#ffffff',
  benefits_uppercase: false, benefits_title_line: false, benefits_dividers: true, benefits_mobile_cols: 'all',
};
const VISION_CARDS_KEYS = new Set<string>([...Object.keys(VISION_CARDS_DEFAULTS), 'benefits_icon_size', 'benefits_title_color', 'benefits_text_color', 'benefits_title_size', 'benefits_text_size']);
export function resolveVisionCards(cfg: VisionCardsConfig | undefined): VisionCards {
  const out = { ...VISION_CARDS_DEFAULTS } as Record<string, unknown>;
  for (const [k, v] of Object.entries(cfg ?? {})) if (v !== undefined && VISION_CARDS_KEYS.has(k)) out[k] = v;
  return out as VisionCards;
}
/** Estilo inline comum aos cards. */
export function visionCardStyle(c: VisionCards): { background: string; border: string; borderRadius: number; padding: number } {
  return { background: c.bg, border: c.border_width > 0 ? `${c.border_width}px solid ${c.border_color}` : 'none', borderRadius: c.radius, padding: c.padding };
}
/** Benefícios exibidos: só os que o lojista escreveu (título preenchido). */
export function visibleBenefits(c: VisionCards): VisionBenefit[] {
  return c.benefits.filter((b) => b.enabled !== false && b.title.trim().length > 0).slice(0, VISION_MAX_BENEFITS);
}
/** Colunas do Card de benefícios: todos lado a lado ou 2 por linha (celular), nunca mais que os itens visíveis. */
export function benefitColumns(count: number, mobileCols: VisionCards['benefits_mobile_cols']): { mobile: number; desktop: number } {
  const desktop = Math.max(1, Math.min(count, VISION_MAX_BENEFITS));
  return { desktop, mobile: mobileCols === '2' && count > 2 ? 2 : desktop };
}

/** Menor fonte aceita para os textos do Card de benefícios (px): reduzir mais prejudica a leitura no celular. */
export const BENEFIT_TEXT_MIN_PX = 10;
/**
 * Escala única para um grupo de linhas do Card de benefícios (todos os títulos ou todas as descrições), para que
 * cada texto caiba em uma linha sem cortar palavras. Todas as linhas do grupo recebem a mesma escala (mesmo
 * tamanho), nunca acima do tamanho escolhido nem abaixo de BENEFIT_TEXT_MIN_PX; se nem assim couber, `wrap`
 * libera a quebra em vez de cortar ou vazar da tela.
 */
export function benefitTextScale(lines: { natural: number; avail: number }[], basePx: number, minPx = BENEFIT_TEXT_MIN_PX): { scale: number; wrap: boolean } {
  const floor = basePx > 0 ? Math.min(1, minPx / basePx) : 1;
  let need = 1;
  for (const l of lines) if (l.natural > 0 && l.avail > 0) need = Math.min(need, l.avail / l.natural);
  const scale = Math.max(floor, Math.min(1, Math.floor(need * 1000) / 1000));
  return { scale, wrap: need < floor };
}

/** Opções exclusivas do Tema Vision (além de todas as do Drop Meta). */
export const visionPurchaseSchema = purchaseStyleSchema.extend({
  cards: visionCardsSchema.optional(),
  divider_show: z.boolean().optional(), divider_color: hex.optional(),
  rating_show: z.boolean().optional(),
  installments_icon_show: z.boolean().optional(), installments_value_color: hex.optional(), installments_size: int(11, 22).optional(),
  pix_price_color: hex.optional(), pix_badge_show: z.boolean().optional(),
  methods_icon_show: z.boolean().optional(),
  cart_icon_show: z.boolean().optional(), cart_weight: int(400, 800).optional(),
  variants_show: z.boolean().optional(), variant_label_color: hex.optional(), variant_label_size: int(11, 22).optional(),
  variant_bg: hex.optional(), variant_text: hex.optional(), variant_border: hex.optional(), variant_selected_border: hex.optional(),
  variant_radius: int(0, 24).optional(), variant_height: int(32, 72).optional(), variant_font_size: int(11, 22).optional(),
  stock_show: z.boolean().optional(), stock_limit: int(1, 999).optional(), stock_text: z.string().max(80).optional(),
  stock_text_color: hex.optional(), stock_number_color: hex.optional(), stock_bar_color: hex.optional(), stock_track_color: hex.optional(),
  stock_bar_height: int(4, 20).optional(), stock_text_size: int(10, 18).optional(),
});
export type VisionPurchaseConfig = z.infer<typeof visionPurchaseSchema>;

export const PURCHASE_MODELS = ['drop_meta', 'vision'] as const;
export type PurchaseModel = (typeof PURCHASE_MODELS)[number];
export const PURCHASE_MODEL_LABELS: Record<PurchaseModel, string> = { drop_meta: 'Drop Meta', vision: 'Tema Vision' };

export const productPurchaseSchema = purchaseStyleSchema.extend({
  variants: productVariantsLookSchema.optional(),
  sticky_bar: stickyPurchaseSchema.optional(),
  enabled: z.boolean().optional(),
  /** Modelo usado em todas as páginas de produto da loja. Ausente = Drop Meta (configurações salvas antes da escolha). */
  model: z.enum(PURCHASE_MODELS).optional(),
  vision: visionPurchaseSchema.optional(),
});
export type ProductPurchaseConfig = z.infer<typeof productPurchaseSchema>;
type StyleConfig = z.infer<typeof purchaseStyleSchema>;

/** Campos sem padrão fixo: ausentes, seguem outra opção (ex.: arredondamento segue o formato escolhido). */
type Unfilled = 'methods_radius' | 'section_top' | 'section_bottom';
type Filled = { [K in Exclude<keyof StyleConfig, Unfilled>]-?: NonNullable<StyleConfig[K]> };
export const PRODUCT_PURCHASE_DEFAULTS: Filled = {
  title_color: '#111111', title_size: 30, title_weight: 700, title_align: 'left', title_spacing: 12,
  badge_show: true, badge_text: 'ECONOMIZE {desconto}', badge_bg: '#8815b2', badge_color: '#ffffff', badge_shape: 'pill', badge_size: 13, badge_position: 'above',
  price_color: '#111111', price_size: 28, price_weight: 600, compare_show: true, compare_color: '#a6a6a6', compare_size: 26,
  installments_show: true, installments_color: '#222222',
  methods_show: true, methods_text: '+ formas de pagamento', methods_color: '#222222', methods_bg: '#f1f1f3', methods_shape: 'pill',
  methods_border: '#f1f1f3', methods_font_size: 13, methods_weight: 400, methods_padding: 12, methods_height: 30,
  methods_width: 'auto', methods_width_px: 200, methods_scale: 100,
  pix_show: true, pix_bg: '#f5ebfa', pix_text: '#3d0a52', pix_secondary: '#6b4a78', pix_badge_bg: '#8815b2', pix_badge_color: '#ffffff', pix_icon: '#8815b2', pix_radius: 16, pix_padding: 12,
  pix_width: 'auto', pix_width_px: 300, pix_height: 0, pix_icon_size: 28, pix_title_size: 17, pix_secondary_size: 13,
  pix_badge_size: 11, pix_icon_gap: 10, pix_badge_gap: 8, pix_max_px: 300, pix_align: 'left', pix_badge_pulse: false,
  qty_bg: '#ffffff', qty_color: '#111111', qty_buttons: '#555555', qty_border: '#e5e5e5',
  cart_show: true, cart_text: 'Adicionar ao carrinho', cart_bg: '#f1f1f3', cart_color: '#222222', cart_icon: '#222222', cart_width: 'full', cart_font_size: 15,
  buy_show: true, buy_text: 'Finalizar compra', buy_bg: '#5b0f7a', buy_color: '#ffffff', buy_weight: 600, buy_width: 'full', buy_font_size: 17,
  button_shape: 'rounded', radius: 28, button_height: 56, gap: 16, padding_top: 8, padding_bottom: 8,
};

export type ResolvedPurchase = Filled & Pick<StyleConfig, 'methods_radius'>;

type VisionOnly = Exclude<keyof VisionPurchaseConfig, keyof StyleConfig>;
type VisionFilled = { [K in VisionOnly]-?: NonNullable<VisionPurchaseConfig[K]> };
/** Padrões do Tema Vision: aparência minimalista da referência Relógio Vision. Valores de preço nunca ficam aqui. */
export const VISION_PURCHASE_DEFAULTS: Filled & VisionFilled = {
  ...PRODUCT_PURCHASE_DEFAULTS,
  title_color: '#333333', title_size: 20, title_weight: 700, title_spacing: 10,
  badge_text: '{desconto} OFF', badge_bg: '#d0393e', badge_color: '#ffffff', badge_shape: 'rounded', badge_size: 11, badge_position: 'beside',
  price_color: '#111111', price_size: 26, price_weight: 700, compare_color: '#9a9a9a', compare_size: 15,
  installments_color: '#222222',
  methods_text: 'Opções de pagamento', methods_color: '#222222', methods_bg: '#ffffff', methods_border: '#dcdcdc', methods_shape: 'rounded',
  methods_font_size: 14, methods_weight: 400, methods_padding: 10, methods_height: 34,
  pix_text: '#222222', pix_icon: '#222222', pix_icon_size: 18, pix_title_size: 16, pix_badge_bg: '#1aa260',
  qty_bg: '#ffffff', qty_color: '#111111', qty_buttons: '#333333', qty_border: '#e2e2e2',
  cart_text: 'Adicionar ao carrinho', cart_bg: '#000000', cart_color: '#ffffff', cart_icon: '#ffffff', cart_width: 'full', cart_font_size: 16,
  buy_show: false, buy_bg: '#000000', buy_color: '#ffffff',
  button_shape: 'rounded', radius: 4, button_height: 56, gap: 14, padding_top: 14, padding_bottom: 8,
  divider_show: true, divider_color: '#e3e3e3', rating_show: false,
  installments_icon_show: true, installments_value_color: '#111111', installments_size: 16,
  pix_price_color: '#1aa260', pix_badge_show: false,
  methods_icon_show: true, cart_icon_show: false, cart_weight: 700,
  variants_show: true, variant_label_color: '#555555', variant_label_size: 15, variant_bg: '#ffffff', variant_text: '#111111',
  variant_border: '#d6d6d6', variant_selected_border: '#111111', variant_radius: 6, variant_height: 52, variant_font_size: 15,
  stock_show: true, stock_limit: 50, stock_text: 'Restam apenas {quantidade} unidades desse produto',
  stock_text_color: '#333333', stock_number_color: '#d10a0a', stock_bar_color: '#d10a0a', stock_track_color: '#b5b5b5',
  stock_bar_height: 10, stock_text_size: 13,
  cards: {},
};
export type ResolvedVision = Filled & VisionFilled & Pick<StyleConfig, 'methods_radius'>;

/** Ativo só quando o lojista escolheu um modelo; ausência preserva o bloco antigo nas lojas que nunca o escolheram. */
export function purchaseModelActive(cfg: ProductPurchaseConfig | undefined): cfg is ProductPurchaseConfig {
  return !!cfg && cfg.enabled !== false;
}

/** Modelo da loja inteira: só um por vez. Configurações sem escolha explícita continuam no Drop Meta. */
export function purchaseModel(cfg: ProductPurchaseConfig | undefined): PurchaseModel {
  return cfg?.model === 'vision' ? 'vision' : 'drop_meta';
}

function merge<T extends object>(defaults: T, cfg: object | undefined): T {
  const out = { ...defaults } as Record<string, unknown>;
  for (const [k, v] of Object.entries(cfg ?? {})) if (v !== undefined && (k in out || k === 'methods_radius')) out[k] = v;
  return out as T;
}

/** Configurações do Drop Meta (raiz de `product_purchase`). */
export function resolvePurchase(cfg: ProductPurchaseConfig | StyleConfig | undefined): ResolvedPurchase {
  return merge(PRODUCT_PURCHASE_DEFAULTS, cfg) as ResolvedPurchase;
}

/** Configurações do Tema Vision, independentes das do Drop Meta. */
export function resolveVision(cfg: ProductPurchaseConfig | undefined): ResolvedVision {
  return merge(VISION_PURCHASE_DEFAULTS, cfg?.vision) as ResolvedVision;
}

/** Campos visuais guardados do modelo indicado (para espaçamentos e painel). */
export function modelSlice(cfg: ProductPurchaseConfig | undefined, model: PurchaseModel): StyleConfig | undefined {
  return model === 'vision' ? cfg?.vision : cfg;
}

/** Escolher um modelo: ativa o bloco e mantém as configurações dos dois modelos. */
export function selectPurchaseModel(cfg: ProductPurchaseConfig | undefined, model: PurchaseModel): ProductPurchaseConfig {
  return { ...(cfg ?? {}), enabled: true, model };
}

/** Aplica uma alteração só no modelo indicado; o outro modelo nunca é tocado. */
export function patchPurchaseModel(cfg: ProductPurchaseConfig | undefined, model: PurchaseModel, patch: Partial<VisionPurchaseConfig>): ProductPurchaseConfig {
  const base = selectPurchaseModel(cfg, model);
  return model === 'vision' ? { ...base, vision: { ...(cfg?.vision ?? {}), ...patch } } : { ...base, ...patch };
}

/** Valores do modelo ativo, usados pela página (título, espaçamentos). */
export function resolveActivePurchase(cfg: ProductPurchaseConfig | undefined): ResolvedPurchase | ResolvedVision {
  return purchaseModel(cfg) === 'vision' ? resolveVision(cfg) : resolvePurchase(cfg);
}

/** Margem que a página já aplica acima do bloco e acima da seção seguinte (Tailwind mt-6). */
export const PURCHASE_PAGE_GAP = 24;

/**
 * Espaçamento externo da seção "Compra e pagamento". O total efetivo é margem do bloco + espaço
 * interno (padding_top/bottom), nunca somado duas vezes: com o controle definido, a margem cobre só
 * o que falta e a seção seguinte deixa de somar a própria margem. Sem controle, mantém o layout atual.
 */
export function purchaseOuterSpacing(cfg: ProductPurchaseConfig | undefined, model: PurchaseModel = purchaseModel(cfg)) {
  const c = model === 'vision' ? resolveVision(cfg) : resolvePurchase(cfg);
  const slice = modelSlice(cfg, model);
  const customTop = typeof slice?.section_top === 'number';
  const customBottom = typeof slice?.section_bottom === 'number';
  // Tema Vision encosta na divisória do título (referência); o Drop Meta mantém a margem de sempre.
  const marginTop = customTop ? Math.max(0, (slice?.section_top ?? 0) - c.padding_top) : model === 'vision' ? 0 : PURCHASE_PAGE_GAP;
  const marginBottom = customBottom ? Math.max(0, (slice?.section_bottom ?? 0) - c.padding_bottom) : 0;
  return {
    marginTop, marginBottom, customBottom,
    top: marginTop + c.padding_top,
    bottom: marginBottom + c.padding_bottom + (customBottom ? 0 : PURCHASE_PAGE_GAP),
  };
}

/** Patch para levar o espaçamento externo efetivo a `value`, reduzindo o espaço interno só se ele passar do valor. */
export function purchaseOuterPatch(cfg: ProductPurchaseConfig | undefined, side: 'top' | 'bottom', value: number, model: PurchaseModel = 'drop_meta'): Partial<StyleConfig> {
  const c = model === 'vision' ? resolveVision(cfg) : resolvePurchase(cfg);
  const v = Math.max(0, Math.min(100, Math.round(value)));
  return side === 'top'
    ? { section_top: v, ...(v < c.padding_top ? { padding_top: v } : {}) }
    : { section_bottom: v, ...(v < c.padding_bottom ? { padding_bottom: v } : {}) };
}

/** Raio efetivo dos botões conforme o formato escolhido. */
export function buttonRadius(c: Pick<ResolvedPurchase, 'button_shape' | 'radius'>): number {
  return c.button_shape === 'square' ? 0 : c.button_shape === 'default' ? 10 : c.radius;
}
export function shapeRadius(shape: 'pill' | 'rounded' | 'square'): string {
  return shape === 'square' ? '0px' : shape === 'rounded' ? '8px' : '999px';
}

/** Arredondamento de "formas de pagamento": valor ajustado manualmente ou o do formato escolhido. */
export function methodsRadiusPx(c: Pick<ResolvedPurchase, 'methods_radius' | 'methods_shape'>): number {
  if (c.methods_radius !== undefined) return c.methods_radius;
  return c.methods_shape === 'square' ? 0 : c.methods_shape === 'rounded' ? 8 : 999;
}

/** Medidas finais de "formas de pagamento" com o tamanho geral aplicado (sem transform, para não sobrepor nada). */
export function methodsMetrics(c: ResolvedPurchase) {
  const s = c.methods_scale / 100;
  const r = methodsRadiusPx(c);
  return {
    fontSize: Math.round(c.methods_font_size * s * 10) / 10,
    height: Math.round(c.methods_height * s),
    paddingX: Math.round(c.methods_padding * s),
    radius: r >= 999 ? 999 : Math.round(r * s),
  };
}

/** Percentual de economia real (preço de comparação > preço atual); null quando não há desconto. */
export function savingsPercent(price: number, compare: number): number | null {
  if (!(compare > price) || !(price > 0)) return null;
  const pct = Math.round(((compare - price) / compare) * 100);
  return pct >= 1 ? pct : null;
}

export type PixOffer = { pixCents: number; savingCents: number; label: string | null; text: string };

/** Valor no Pix calculado pelas regras configuradas da loja; null se o Pix estiver desativado. */
export function pixOffer(priceCents: number, cfg: PaymentMethodsConfig): PixOffer | null {
  if (!cfg.pix.enabled || priceCents <= 0) return null;
  const savingCents = pixDiscountCents(priceCents, cfg);
  let label: string | null = null;
  if (savingCents > 0) {
    label = cfg.pix.discount_type === 'percent'
      ? `${cfg.pix.discount_value.toLocaleString('pt-BR')}% OFF`
      : `-${(savingCents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}`;
  }
  return { pixCents: priceCents - savingCents, savingCents, label, text: cfg.pix.text };
}

export type InstallmentSummary = { n: number; installmentCents: number; free: boolean };

/** Maior parcelamento sem juros configurado; sem ele, o maior parcelamento com juros. null se cartão off ou só 1x. */
export function installmentSummary(priceCents: number, cfg: PaymentMethodsConfig): InstallmentSummary | null {
  if (!cardAvailable(cfg) || priceCents <= 0 || cfg.card.max_installments < 2) return null;
  const plan = installmentPlan(priceCents, cfg);
  const free = [...plan].reverse().find(p => p.free && p.n > 1);
  const pick = free ?? plan[plan.length - 1];
  if (!pick || pick.n < 2) return null;
  return { n: pick.n, installmentCents: pick.installmentCents, free: pick.free };
}

/** Largura do card Pix: compacto por padrão (ajustado ao conteúdo, até o limite), nunca maior que a tela. */
export function pixCardWidth(c: Pick<ResolvedPurchase, 'pix_width' | 'pix_width_px' | 'pix_max_px'>): { width: string; maxWidth: string } {
  if (c.pix_width === 'full') return { width: '100%', maxWidth: '100%' };
  if (c.pix_width === 'custom') return { width: `${c.pix_width_px}px`, maxWidth: '100%' };
  return { width: 'fit-content', maxWidth: `min(100%, ${c.pix_max_px}px)` };
}

/** Estoque exibido no Tema Vision: só com estoque rastreado no cadastro, quantidade real > 0 e até o limite escolhido. */
export function stockNotice(stock: number, tracked: boolean, limit: number): { units: number; percent: number } | null {
  const units = Math.max(0, Math.floor(Number(stock) || 0));
  if (!tracked || units <= 0 || units > limit) return null;
  return { units, percent: Math.max(2, Math.min(100, Math.round((units / limit) * 100))) };
}

export function stockText(template: string): { before: string; after: string } {
  const [before = '', ...rest] = (template.includes('{quantidade}') ? template : `${template} {quantidade}`).split('{quantidade}');
  return { before, after: rest.join('{quantidade}') };
}

/** Texto do selo de economia com o percentual real. */
export function badgeLabel(text: string, pct: number): string {
  return text.includes('{desconto}') ? text.replace('{desconto}', `${pct}%`) : `${text} ${pct}%`.trim();
}
