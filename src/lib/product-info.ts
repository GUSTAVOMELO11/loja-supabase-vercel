/**
 * Página de produto > "Informações e Garantias": seção opcional em `home.product_info`.
 * Ausente (ou sem `added`) = página exatamente como hoje. Arquivo seguro para navegador e servidor.
 * Itens vinculados (descrição, especificações, garantia, políticas) são lidos na hora de exibir:
 * nada é copiado nem alterado no cadastro do produto ou da loja.
 */
import { z } from 'zod';
import { BadgeCheck, CircleCheck, ClipboardList, Clock, CreditCard, FileText, Gift, Headset, Heart, LayoutGrid, Leaf, ListChecks, Lock, MapPin, Maximize2, Package, PackageSearch, Percent, RefreshCw, Ruler, ScanFace, ShieldCheck, Shirt, Sparkles, Star, Tag, Timer, Truck, Undo2, Wrench, type LucideIcon } from 'lucide-react';
import { COLLECTION_ICONS } from './collection-icons';
import { EcoLeafA, FastTimer, QuietSpeaker, WasherPrograms } from './product-feature-icons';
import { BENEFIT_ICON_STYLES, type BenefitIconStyle } from './benefit-icons';
import { purchaseModel, purchaseModelActive, resolveVisionCards, type ProductPurchaseConfig } from './product-purchase';

const hex = z.string().regex(/^#[0-9a-f]{6}$/i);
const int = (min: number, max: number) => z.number().int().min(min).max(max);

/** Posições possíveis: a seção fica logo depois do bloco indicado (mesma ordem da barra lateral). */
export const INFO_ANCHORS = ['gallery', 'title', 'rating', 'quantity', 'price', 'benefits', 'description', 'reviews'] as const;
export type InfoAnchor = (typeof INFO_ANCHORS)[number];
export const INFO_SECTION_ID = 'product-info';

export const INFO_SOURCES = ['custom', 'product_description', 'product_specs', 'product_warranty', 'policy_refund', 'policy_shipping', 'policy_terms'] as const;
export type InfoSource = (typeof INFO_SOURCES)[number];
export const INFO_SOURCE_LABELS: Record<InfoSource, string> = {
  custom: 'Texto próprio',
  product_description: 'Descrição do produto (cadastro)',
  product_specs: 'Especificações do produto (cadastro)',
  product_warranty: 'Garantia do produto (cadastro)',
  policy_refund: 'Política de reembolso da loja',
  policy_shipping: 'Política de entrega da loja',
  policy_terms: 'Termos de uso da loja',
};

export const INFO_CARD_MODELS = ['legacy', 'minimalist', 'highlight'] as const;
export const infoCardSchema = z.object({
  model: z.enum(INFO_CARD_MODELS).optional(),
  id: z.string().min(1).max(40),
  enabled: z.boolean(),
  icon: z.string().max(40),
  title: z.string().max(120),
  description: z.string().max(400),
  bg: hex.optional(),
  title_color: hex.optional(),
  desc_color: hex.optional(),
  icon_color: hex.optional(),
  /** Opcional: cor da borda só deste cartão (ausente = cor geral). */
  border_color: hex.optional(),
  radius: int(0, 40).optional(),
  padding: int(8, 40).optional(),
  min_height: int(0, 240).optional(),
  width: int(50, 100).optional(),
});
export const infoItemSchema = z.object({
  id: z.string().min(1).max(40),
  enabled: z.boolean(),
  icon: z.string().max(40),
  title: z.string().max(120),
  source: z.enum(INFO_SOURCES),
  content: z.string().max(6000).optional(),
  title_color: hex.optional(),
  text_color: hex.optional(),
  icon_color: hex.optional(),
  divider_color: hex.optional(),
});
/** "match" = mesmo estilo de ícone da seção Compra e pagamento. */
export const INFO_ICON_STYLES = ['match', ...BENEFIT_ICON_STYLES] as const;
export type InfoIconStyle = (typeof INFO_ICON_STYLES)[number];
export const infoCardStyleSchema = z.object({
  radius: int(0, 40), padding: int(8, 40), gap: int(0, 40), inner_gap: int(4, 32), text_gap: int(0, 24),
  icon_size: int(16, 48), title_size: int(12, 28), desc_size: int(11, 22), title_weight: z.enum(['400', '500', '600', '700']),
  min_height: int(0, 240), width: int(50, 100), border_width: int(0, 4), border_color: hex,
  // "Estilo dos Cards" (padrão premium de Compra e pagamento). Todos opcionais; desligado = visual atual.
  premium: z.boolean(), bg: hex, icon_color: hex, icon_style: z.enum(INFO_ICON_STYLES), badge_bg: hex,
}).partial();
export const infoAccordionStyleSchema = z.object({
  title_color: hex, text_color: hex, icon_color: hex, divider_color: hex, bg: hex,
  divider_width: int(0, 4), row_height: int(40, 96), spacing: int(0, 32), radius: int(0, 24),
  title_size: int(12, 24), text_size: int(11, 20), icon_size: int(16, 36), single_open: z.boolean(),
  // "Abas em cards": cada aba vira um card individual (mesma linguagem de Compra e pagamento). Todos opcionais; desligado = lista atual.
  cards: z.boolean(), card_bg: hex, card_border_color: hex, card_border_width: int(0, 4), card_radius: int(0, 32),
  card_gap: int(0, 32), card_padding: int(8, 28), card_shadow: z.boolean(), card_icon_style: z.enum(INFO_ICON_STYLES),
  card_badge_bg: hex, card_title_weight: z.enum(['400', '500', '600', '700']),
}).partial();
export const infoLayoutSchema = z.object({
  section_top: int(0, 100), section_bottom: int(0, 100), cards_to_accordion: int(0, 60),
  width: int(50, 100), align: z.enum(['left', 'center', 'right']), desktop_columns: int(1, 2),
}).partial();

export const productInfoSchema = z.object({
  added: z.boolean().optional(),
  hidden: z.boolean().optional(),
  position: z.enum(INFO_ANCHORS).optional(),
  show_cards: z.boolean().optional(),
  show_accordion: z.boolean().optional(),
  cards: z.array(infoCardSchema).max(12).optional(),
  items: z.array(infoItemSchema).max(20).optional(),
  card_style: infoCardStyleSchema.optional(),
  accordion_style: infoAccordionStyleSchema.optional(),
  layout: infoLayoutSchema.optional(),
});

export type InfoCard = z.infer<typeof infoCardSchema>;
export type InfoItem = z.infer<typeof infoItemSchema>;
export type ProductInfoConfig = z.infer<typeof productInfoSchema>;
type Full<T> = { [K in keyof T]-?: NonNullable<T[K]> };
export type InfoCardStyle = Full<z.infer<typeof infoCardStyleSchema>>;
export type InfoAccordionStyle = Full<z.infer<typeof infoAccordionStyleSchema>>;
export type InfoLayout = Full<z.infer<typeof infoLayoutSchema>>;

/** Medidas padrão seguem a referência mobile enviada. */
export const INFO_CARD_STYLE_DEFAULTS: InfoCardStyle = {
  radius: 16, padding: 18, gap: 12, inner_gap: 12, text_gap: 6, icon_size: 24, title_size: 16, desc_size: 14,
  title_weight: '500', min_height: 0, width: 100, border_width: 0, border_color: '#e5e5e5',
  premium: false, bg: '#ffffff', icon_color: '#440125', icon_style: 'match', badge_bg: '#ffffff',
};
/** Padrões do "Estilo dos Cards" quando ligado (mesmo acabamento dos cards de Compra e pagamento). */
export const INFO_PREMIUM_DEFAULTS = { bg: '#ffffff', border_color: '#eadcf0', border_width: 1, icon_color: '#440125' } as const;
export const INFO_ACCORDION_STYLE_DEFAULTS: InfoAccordionStyle = {
  title_color: '#111111', text_color: '#4b4b4b', icon_color: '#111111', divider_color: '#e5e5e5', bg: '#ffffff',
  divider_width: 1, row_height: 56, spacing: 14, radius: 0, title_size: 16, text_size: 14, icon_size: 22, single_open: true,
  cards: false, card_bg: '#fbf8fd', card_border_color: '#eadcf0', card_border_width: 1, card_radius: 16, card_gap: 12,
  card_padding: 14, card_shadow: true, card_icon_style: 'match', card_badge_bg: '#f3e8fb', card_title_weight: '600',
};
export const INFO_LAYOUT_DEFAULTS: InfoLayout = { section_top: 24, section_bottom: 0, cards_to_accordion: 24, width: 100, align: 'left', desktop_columns: 1 };

/** Cores rápidas: identidade da loja (roxo, vinho, lilás) e os fundos da referência. */
export const INFO_SWATCHES = ['#8815b2', '#652541', '#f3e8fb', '#e4ecd8', '#f1f1f1', '#ffffff', '#111111'] as const;

/** Ícones da seção: curadoria principal + biblioteca de ícones já usada nas coleções. Todos em traço fino uniforme. */
export const INFO_ICONS: Record<string, { label: string; Icon: LucideIcon }> = {
  package: { label: 'Embalagem', Icon: Package },
  'package-search': { label: 'Rastreio (caixa com lupa)', Icon: PackageSearch },
  truck: { label: 'Caminhão', Icon: Truck },
  lock: { label: 'Cadeado', Icon: Lock },
  shield: { label: 'Escudo', Icon: ShieldCheck },
  clock: { label: 'Relógio', Icon: Clock },
  document: { label: 'Documento', Icon: ClipboardList },
  file: { label: 'Documento (folha)', Icon: FileText },
  return: { label: 'Seta de devolução', Icon: Undo2 },
  warranty: { label: 'Garantia', Icon: BadgeCheck },
  headset: { label: 'Atendimento', Icon: Headset },
  'credit-card': { label: 'Cartão', Icon: CreditCard },
  percent: { label: 'Desconto', Icon: Percent },
  gift: { label: 'Presente', Icon: Gift },
  star: { label: 'Destaque', Icon: Star },
  heart: { label: 'Favorito', Icon: Heart },
  sparkles: { label: 'Novidade', Icon: Sparkles },
  'map-pin': { label: 'Localização', Icon: MapPin },
  wrench: { label: 'Assistência', Icon: Wrench },
  tag: { label: 'Etiqueta', Icon: Tag },
  // Ficha técnica (ex.: Praxis Petit). `shirt` reaproveita o mesmo id/ícone já usado nas coleções.
  shirt: { label: 'Camiseta (capacidade)', Icon: Shirt },
  'list-checks': { label: 'Lista (programas)', Icon: ListChecks },
  timer: { label: 'Cronômetro (tempo)', Icon: Timer },
  'rotate-both': { label: 'Setas circulares (rotação)', Icon: RefreshCw },
  leaf: { label: 'Folha (eficiência)', Icon: Leaf },
  compact: { label: 'Setas diagonais (compacto)', Icon: Maximize2 },
  'scan-face': { label: 'Espelho e rosto', Icon: ScanFace },
  'layout-grid': { label: 'Divisórias e organização', Icon: LayoutGrid },
  ruler: { label: 'Régua (medidas)', Icon: Ruler },
  'circle-check': { label: 'Check em círculo', Icon: CircleCheck },
  // Desenhos próprios (SVG) para características de eletroportáteis.
  'washer-programs': { label: 'Máquina de lavar (programas)', Icon: WasherPrograms },
  'fast-timer': { label: 'Cronômetro rápido (lavagem rápida)', Icon: FastTimer },
  'quiet-speaker': { label: 'Alto-falante (silencioso)', Icon: QuietSpeaker },
  'eco-leaf-a': { label: 'Folha nota A (economia)', Icon: EcoLeafA },
};
export const INFO_ICON_STROKE = 1.6;
export function infoIcon(key: string): LucideIcon {
  return INFO_ICONS[key]?.Icon ?? COLLECTION_ICONS[key]?.Icon ?? Package;
}
/** Lista para o seletor: curadoria primeiro, depois os ícones extras da biblioteca existente. */
export function infoIconChoices(): Array<{ id: string; label: string; Icon: LucideIcon }> {
  const main = Object.entries(INFO_ICONS).map(([id, v]) => ({ id, ...v }));
  const seen = new Set(main.map(i => i.Icon));
  const extra = Object.entries(COLLECTION_ICONS).filter(([id, v]) => !(id in INFO_ICONS) && !seen.has(v.Icon) && (seen.add(v.Icon), true)).map(([id, v]) => ({ id, ...v }));
  return [...main, ...extra];
}

const uid = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `i${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`).slice(0, 40);

export function newInfoCard(): InfoCard {
  return { id: uid(), enabled: true, icon: 'shield', title: 'Novo cartão', description: '', bg: '#f1f1f1', title_color: '#111111', desc_color: '#222222', icon_color: '#111111' };
}
/** Changes presentation only; merchant titles, descriptions and icon choices stay intact. */
export function applyInfoCardModel(card: InfoCard, model: typeof INFO_CARD_MODELS[number], tone: 'wine' | 'green' = 'wine'): InfoCard {
  if (model === 'legacy') return { ...card, model };
  const accent = tone === 'green' ? '#2f8b45' : '#652541';
  return { ...card, model, bg: model === 'minimalist' ? '#ffffff' : tone === 'green' ? '#f0faf1' : '#fbf0f4',
    border_color: model === 'minimalist' ? '#d9dce1' : tone === 'green' ? '#bfe2c5' : '#e7bdcc',
    title_color: model === 'minimalist' ? '#171717' : tone === 'green' ? '#205b2d' : accent,
    desc_color: '#262626', icon_color: accent, radius: 10, padding: 14, min_height: 76 };
}

export function newInfoItem(): InfoItem {
  return { id: uid(), enabled: true, icon: 'document', title: 'Nova informação', source: 'custom', content: '' };
}
/** Instância nova (ao adicionar a seção). Textos são exemplos de layout e devem ser revisados antes de publicar. */
export function createProductInfo(): ProductInfoConfig {
  return {
    added: true,
    position: 'price',
    cards: [
      { id: uid(), enabled: true, icon: 'package', title: 'Envio rápido', description: 'Pedidos enviados em até 24h úteis.', bg: '#e4ecd8', title_color: '#1f3b17', desc_color: '#2f4527', icon_color: '#2f4527' },
      { id: uid(), enabled: true, icon: 'lock', title: 'Compra segura', description: 'Site protegido e pagamento seguro.', bg: '#f1f1f1', title_color: '#111111', desc_color: '#222222', icon_color: '#111111' },
    ],
    items: [
      { id: uid(), enabled: true, icon: 'document', title: 'Descrição', source: 'product_description' },
      { id: uid(), enabled: true, icon: 'return', title: 'Devolução', source: 'policy_refund' },
    ],
  };
}

export function productInfoActive(cfg: ProductInfoConfig | undefined): boolean {
  return !!cfg?.added && !cfg.hidden;
}
export function infoPosition(cfg: ProductInfoConfig | undefined): InfoAnchor {
  return cfg?.position ?? 'price';
}
export function resolveInfoStyles(cfg: ProductInfoConfig | undefined) {
  return {
    card: { ...INFO_CARD_STYLE_DEFAULTS, ...cfg?.card_style } as InfoCardStyle,
    accordion: { ...INFO_ACCORDION_STYLE_DEFAULTS, ...cfg?.accordion_style } as InfoAccordionStyle,
    layout: { ...INFO_LAYOUT_DEFAULTS, ...cfg?.layout } as InfoLayout,
  };
}

/** Estilo de ícone usado na seção Compra e pagamento (Tema Vision); outros modelos usam o traço simples. */
export function purchaseIconStyle(purchase: ProductPurchaseConfig | undefined): BenefitIconStyle {
  if (!purchaseModelActive(purchase) || purchaseModel(purchase) !== 'vision') return 'line';
  return resolveVisionCards(purchase.vision?.cards).benefits_icon_style;
}

export type InfoCardLook = {
  premium: boolean; background: string; border: string | undefined; borderColor: string; radius: number; padding: number;
  iconColor: string; iconStyle: BenefitIconStyle; badgeBg: string;
};
/**
 * Aparência final de um cartão. Desligado = exatamente o visual anterior. Ligado: a cor própria do cartão
 * vence a cor geral do "Estilo dos Cards", que vence o padrão premium.
 */
export function resolveInfoCardLook(card: InfoCard, raw: z.infer<typeof infoCardStyleSchema> | undefined, matched: BenefitIconStyle = 'line'): InfoCardLook {
  const cs = { ...INFO_CARD_STYLE_DEFAULTS, ...raw } as InfoCardStyle;
  const radius = card.radius ?? cs.radius, padding = card.padding ?? cs.padding;
  if (card.model === 'minimalist' || card.model === 'highlight') return {
    premium: true, background: card.bg ?? '#ffffff', radius, padding,
    border: `${raw?.border_width ?? 1}px solid ${card.border_color ?? '#d9dce1'}`,
    borderColor: card.border_color ?? '#d9dce1', iconColor: card.icon_color ?? '#652541', iconStyle: 'line', badgeBg: '#ffffff',
  };
  if (!cs.premium) {
    return {
      premium: false, background: card.bg ?? raw?.bg ?? '#f1f1f1', radius, padding,
      border: cs.border_width ? `${cs.border_width}px solid ${card.border_color ?? cs.border_color}` : undefined,
      borderColor: card.border_color ?? cs.border_color,
      iconColor: card.icon_color ?? raw?.icon_color ?? '#111111', iconStyle: 'line', badgeBg: cs.badge_bg,
    };
  }
  const width = raw?.border_width ?? INFO_PREMIUM_DEFAULTS.border_width;
  const borderColor = card.border_color ?? raw?.border_color ?? INFO_PREMIUM_DEFAULTS.border_color;
  return {
    premium: true, background: card.bg ?? raw?.bg ?? INFO_PREMIUM_DEFAULTS.bg, radius, padding,
    border: width ? `${width}px solid ${borderColor}` : undefined, borderColor,
    iconColor: card.icon_color ?? raw?.icon_color ?? INFO_PREMIUM_DEFAULTS.icon_color,
    iconStyle: cs.icon_style === 'match' ? matched : cs.icon_style, badgeBg: cs.badge_bg,
  };
}

export type InfoTabCardLook = {
  background: string; border: string | undefined; radius: number; padding: number; shadow: string | undefined;
  iconColor: string; iconStyle: BenefitIconStyle; badgeBg: string; titleWeight: number;
};
/**
 * "Abas em cards": aparência de cada aba quando exibida como card. Cor do ícone: a da própria aba vence a cor
 * geral das abas, que vence a cor dos ícones do "Estilo dos Cards" e, por fim, o vinho padrão.
 * O estilo "match" acompanha o estilo de ícones de Compra e pagamento na hora de exibir.
 */
export function resolveInfoTabCardLook(item: InfoItem, cfg: ProductInfoConfig | undefined, matched: BenefitIconStyle = 'line'): InfoTabCardLook {
  const raw = cfg?.accordion_style;
  const as = { ...INFO_ACCORDION_STYLE_DEFAULTS, ...raw } as InfoAccordionStyle;
  return {
    background: as.card_bg,
    border: as.card_border_width ? `${as.card_border_width}px solid ${as.card_border_color}` : undefined,
    radius: as.card_radius, padding: as.card_padding,
    shadow: as.card_shadow ? '0 8px 20px -16px rgba(68, 1, 37, 0.35)' : undefined,
    iconColor: item.icon_color ?? raw?.icon_color ?? cfg?.card_style?.icon_color ?? INFO_PREMIUM_DEFAULTS.icon_color,
    iconStyle: as.card_icon_style === 'match' ? matched : as.card_icon_style,
    badgeBg: as.card_badge_bg, titleWeight: Number(as.card_title_weight),
  };
}

/** Ordem da barra lateral com a seção inserida logo após sua posição. */
export function productSectionOrder(baseIds: string[], cfg: ProductInfoConfig | undefined): string[] {
  const ids = baseIds.filter(id => id !== INFO_SECTION_ID);
  if (!cfg?.added) return ids;
  const at = ids.indexOf(infoPosition(cfg));
  ids.splice(at < 0 ? ids.length : at + 1, 0, INFO_SECTION_ID);
  return ids;
}
/** Depois de arrastar: a nova posição é o bloco imediatamente acima (limitado às posições suportadas). */
export function anchorFromOrder(order: string[]): InfoAnchor {
  const index = order.indexOf(INFO_SECTION_ID);
  if (index <= 0) return INFO_ANCHORS[0];
  for (let i = index - 1; i >= 0; i--) {
    const id = order[i] as InfoAnchor;
    if ((INFO_ANCHORS as readonly string[]).includes(id)) return id;
  }
  return INFO_ANCHORS[0];
}
export function moveInfoAnchor(position: InfoAnchor, offset: -1 | 1): InfoAnchor {
  const i = INFO_ANCHORS.indexOf(position) + offset;
  return INFO_ANCHORS[Math.max(0, Math.min(INFO_ANCHORS.length - 1, i))] as InfoAnchor;
}

export function moveById<T extends { id: string }>(list: T[], id: string, offset: number): T[] {
  const from = list.findIndex(x => x.id === id), to = from + offset;
  if (from < 0 || to < 0 || to >= list.length) return list;
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item as T);
  return next;
}
export function reorderById<T extends { id: string }>(list: T[], fromId: string, toId: string): T[] {
  const to = list.findIndex(x => x.id === toId), from = list.findIndex(x => x.id === fromId);
  if (from < 0 || to < 0) return list;
  return moveById(list, fromId, to - from);
}
export function duplicateById<T extends { id: string; title: string }>(list: T[], id: string, max: number): T[] {
  const index = list.findIndex(x => x.id === id);
  if (index < 0 || list.length >= max) return list;
  const next = [...list];
  next.splice(index + 1, 0, { ...(list[index] as T), id: uid() });
  return next;
}

/* ---------- Formatação básica (parágrafos, **negrito**, listas com "- ") sem HTML ---------- */
export type InlinePart = { text: string; bold: boolean };
export type TextBlock = { type: 'p'; lines: InlinePart[][] } | { type: 'ul'; items: InlinePart[][] };
export function parseInline(text: string): InlinePart[] {
  const parts: InlinePart[] = [];
  text.split(/(\*\*[^*]+\*\*)/g).forEach(chunk => {
    if (!chunk) return;
    const bold = /^\*\*[^*]+\*\*$/.test(chunk);
    parts.push({ text: bold ? chunk.slice(2, -2) : chunk, bold });
  });
  return parts;
}
export function parseBasicText(text: string): TextBlock[] {
  const blocks: TextBlock[] = [];
  let current: TextBlock | null = null;
  for (const raw of text.replace(/\r\n?/g, '\n').split('\n')) {
    const line = raw.trim();
    if (!line) { current = null; continue; }
    const bullet = /^[-•*]\s+(.*)$/.exec(line);
    if (bullet) {
      if (current?.type !== 'ul') { current = { type: 'ul', items: [] }; blocks.push(current); }
      current.items.push(parseInline(bullet[1] ?? ''));
    } else {
      if (current?.type !== 'p') { current = { type: 'p', lines: [] }; blocks.push(current); }
      current.lines.push(parseInline(line));
    }
  }
  return blocks;
}

/* ---------- Conteúdo de cada aba (lido do cadastro na hora; vazio = aba oculta) ---------- */
type DescBlock = { type: string } & Record<string, unknown>;
export type InfoContext = {
  product: { catalog?: { description_html?: string | null } | null; description?: DescBlock[] | null; specs?: Array<{ label: string; value: string }> | null; warranty?: string | null };
  policies?: { refund?: string; shipping?: string; terms?: string } | null;
};
export type InfoContent =
  | { kind: 'html'; html: string }
  | { kind: 'blocks'; blocks: DescBlock[] }
  | { kind: 'specs'; specs: Array<{ label: string; value: string }> }
  | { kind: 'text'; text: string };
export function resolveInfoContent(item: InfoItem, ctx: InfoContext): InfoContent | null {
  const text = (value: string | null | undefined): InfoContent | null => (value && value.trim() ? { kind: 'text', text: value } : null);
  switch (item.source) {
    case 'custom': return text(item.content);
    case 'product_description': {
      const html = ctx.product.catalog?.description_html;
      if (html && html.trim()) return { kind: 'html', html };
      return ctx.product.description?.length ? { kind: 'blocks', blocks: ctx.product.description } : null;
    }
    case 'product_specs': return ctx.product.specs?.length ? { kind: 'specs', specs: ctx.product.specs } : null;
    case 'product_warranty': return text(ctx.product.warranty);
    case 'policy_refund': return text(ctx.policies?.refund);
    case 'policy_shipping': return text(ctx.policies?.shipping);
    case 'policy_terms': return text(ctx.policies?.terms);
  }
}
export function visibleInfoCards(cfg: ProductInfoConfig | undefined): InfoCard[] {
  if (!cfg || cfg.show_cards === false) return [];
  return (cfg.cards ?? []).filter(c => c.enabled && (c.title.trim() || c.description.trim()));
}
/** `includeEmpty` só na prévia do editor: mostra abas sem conteúdo (com aviso) para o lojista ver o layout. */
export function visibleInfoItems(cfg: ProductInfoConfig | undefined, ctx: InfoContext, includeEmpty = false): Array<{ item: InfoItem; content: InfoContent | null }> {
  if (!cfg || cfg.show_accordion === false) return [];
  return (cfg.items ?? []).flatMap(item => {
    if (!item.enabled || !item.title.trim()) return [];
    const content = resolveInfoContent(item, ctx);
    return content || includeEmpty ? [{ item, content }] : [];
  });
}
