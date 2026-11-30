import { orderCartItems } from './order-extras';
import { z } from 'zod';
import { videoPlaybackSchema } from './product-video-playback';
import { createLocatorBlock, productLocatorActive, productLocatorBlockSchema, type ProductLocatorConfig } from './product-locator';

/**
 * Página Personalizada por produto (Editor Visual > Produtos > Editar produto).
 * Fica em `home.product_pages[productId]` — mesmo rascunho/publicação do Editor Visual.
 * Só ACRESCENTA conteúdo: cabeçalho, galeria, preços, compra, Informações e Garantias e rodapé
 * continuam vindo do modelo padrão da loja.
 */
export const CUSTOM_TYPES = ['highlight', 'benefits', 'image_text', 'gallery', 'videos', 'comparison', 'faq', 'before_after', 'value_cards', 'steps', 'reviews', 'service_locator'] as const;
export type CustomSectionType = (typeof CUSTOM_TYPES)[number];

/** Pontos de inserção entre os blocos padrão da página de produto. */
export const CUSTOM_ANCHORS = ['after_purchase', 'after_info', 'before_description', 'description_start', 'after_description', 'before_reviews'] as const;
export type CustomAnchor = (typeof CUSTOM_ANCHORS)[number];
export const ANCHOR_LABELS: Record<CustomAnchor, string> = {
  after_purchase: 'Após Compra e pagamento',
  after_info: 'Após Informações e Garantias',
  before_description: 'Antes de Detalhes do produto',
  description_start: 'Dentro de Detalhes do produto, antes da descrição',
  after_description: 'Após Detalhes do produto',
  before_reviews: 'Antes de Avaliações e destaques',
};

export const LAYOUTS = ['image_top', 'text_top', 'overlay', 'vertical', 'grid', 'row', 'carousel', 'stack', 'cards', 'columns', 'left', 'right', 'image_bottom', 'plans', 'list'] as const;
export type CustomLayout = (typeof LAYOUTS)[number];
export const TYPE_LAYOUTS: Record<CustomSectionType, Array<{ id: CustomLayout; label: string }>> = {
  highlight: [{ id: 'image_top', label: 'Imagem acima do texto' }, { id: 'text_top', label: 'Texto acima da imagem' }, { id: 'overlay', label: 'Texto sobre a imagem' }],
  benefits: [{ id: 'grid', label: 'Conjunto integrado com divisórias' }, { id: 'vertical', label: 'Conjunto integrado em uma coluna' }, { id: 'cards', label: 'Cartões separados' }, { id: 'row', label: 'Cartões deslizantes' }],
  image_text: [{ id: 'image_top', label: 'Imagem acima' }, { id: 'image_bottom', label: 'Imagem abaixo' }, { id: 'left', label: 'Imagem à esquerda (computador)' }, { id: 'right', label: 'Imagem à direita (computador)' }],
  gallery: [{ id: 'grid', label: 'Grade' }, { id: 'carousel', label: 'Carrossel' }, { id: 'stack', label: 'Uma abaixo da outra' }],
  videos: [{ id: 'stack', label: 'Um abaixo do outro' }, { id: 'carousel', label: 'Carrossel' }, { id: 'grid', label: 'Grade' }],
  comparison: [{ id: 'cards', label: 'Cartões de diferenciais' }, { id: 'plans', label: 'Cartões comparativos (lista de itens)' }, { id: 'columns', label: 'Tabela' }],
  faq: [],
  before_after: [],
  value_cards: [{ id: 'stack', label: 'Um abaixo do outro' }, { id: 'grid', label: 'Grade no computador' }],
  steps: [{ id: 'stack', label: 'Linha do tempo' }, { id: 'list', label: 'Lista numerada com divisórias (01, 02…)' }, { id: 'grid', label: 'Cartões em grade' }],
  reviews: [{ id: 'carousel', label: 'Carrossel' }, { id: 'list', label: 'Lista vertical' }],
  service_locator: [],
};
export const RATIOS = ['auto', '1:1', '4:3', '3:4', '16:9', '9:16'] as const;
export type CustomRatio = (typeof RATIOS)[number];
export function ratioCss(r: CustomRatio | undefined): string | undefined {
  return !r || r === 'auto' ? undefined : r.replace(':', ' / ');
}

const hex = z.string().regex(/^#[0-9a-f]{6}$/i);
const hexOrNone = z.union([hex, z.literal('')]);
/** Só links http(s) ou caminhos do próprio site — nada de javascript:/data:. */
export const SAFE_MEDIA = /^(https?:\/\/|\/(?!\/))/i;
const media = z.string().max(1000).refine(v => v === '' || SAFE_MEDIA.test(v), 'Link de mídia inválido.');
const int = (min: number, max: number) => z.number().int().min(min).max(max);

export const customStyleSchema = z.object({
  bg: hexOrNone, title_color: hex, text_color: hex, accent_color: hex,
  font: z.enum(['display', 'body', 'poppins', 'outfit']), title_size: int(14, 48), text_size: int(11, 24),
  font_size_mode: z.enum(['compact', 'custom']).optional(),
  align: z.enum(['left', 'center', 'right']), radius: int(0, 40), padding: int(0, 64),
  spacing_top: int(0, 120), spacing_bottom: int(0, 120),
  /** Acabamento do bloco (opcionais: seções antigas não guardam e continuam iguais). */
  border_color: hexOrNone.optional(), border_width: int(0, 6).optional(), block_radius: int(0, 48).optional(),
  /** Largura máxima do conteúdo dentro do bloco (0/vazio = toda a largura). */
  max_width: int(0, 1200).optional(),
});
export type CustomStyle = z.infer<typeof customStyleSchema>;

export const customItemSchema = z.object({
  id: z.string().min(1).max(80), hidden: z.boolean().optional(),
  icon: z.string().max(40).optional(), title: z.string().max(200).optional(), text: z.string().max(2000).optional(),
  url: media.optional(), thumb: media.optional(), orientation: z.enum(['vertical', 'horizontal']).optional(),
  /** Texto introdutório (Argumentos de valor) ou rótulo pequeno do cartão (Comparativo). */
  kicker: z.string().max(200).optional(),
  /** Vídeo opcional de uma etapa (Como utilizar). */
  video: media.optional(),
  /** Optional silent playback, speed and source-file excerpt for this video's item. */
  video_playback: videoPlaybackSchema.optional(),
  /** Cores próprias do cartão (Argumentos de valor). Vazio = cores da seção. */
  bg: hexOrNone.optional(), color: hexOrNone.optional(),
  /** Avaliações de Clientes: nome, nota (1–5), data opcional e tipo da mídia (url). */
  name: z.string().max(80).optional(), rating: int(1, 5).optional(), date: z.string().max(40).optional(),
  media_type: z.enum(['image', 'video']).optional(),
  /**
   * Selo de compra verificada (Avaliações de Clientes). `source` preserva a origem real do depoimento
   * (vazio = desta loja). `purchase_verified` só é aceito quando o pedido `purchase_order_id` existe,
   * está pago, é desta loja e deste produto, e o primeiro nome confere — revalidado na publicação.
   */
  source: z.enum(['store', 'shopee']).optional(),
  purchase_order_id: z.string().uuid().optional(), purchase_verified: z.boolean().optional(),
});
export type CustomItem = z.infer<typeof customItemSchema>;

const weight = z.union([z.literal(300), z.literal(400), z.literal(500), z.literal(600), z.literal(700), z.literal(800)]);
const align2 = z.enum(['left', 'center']);
/** Cards individuais da Grade 2 colunas: cada cor é independente (card, círculo do ícone e ícone). */
export const gridCardsSchema = z.object({
  bg: hex, border_color: hexOrNone, border_width: int(0, 4), radius: int(0, 32),
  icon_bg_on: z.boolean(), icon_bg: hex, icon_color: hex, icon_size: int(14, 48), icon_box: int(24, 80), icon_radius: int(0, 50),
  title_color: hex, title_size: int(12, 24), title_weight: weight, title_align: align2,
  text_color: hex, text_size: int(10, 18), text_weight: weight, text_align: align2,
  align: align2, gap: int(0, 24), padding: int(8, 32), icon_gap: int(0, 24), text_gap: int(0, 16), min_height: int(0, 320),
  /** Espessura do traço dos ícones (não salvo = traço fino padrão da biblioteca). */
  icon_stroke: z.number().min(1.2).max(2.6),
});
export type GridCards = z.infer<typeof gridCardsSchema>;

/** Destaque curto da seção de vídeo ("5 modos de lavagem"). Vazio/oculto não aparece. */
export const videoHighlightSchema = z.object({ id: z.string().min(1).max(80), text: z.string().max(80), hidden: z.boolean().optional() });
export type VideoHighlight = z.infer<typeof videoHighlightSchema>;
export const MAX_VIDEO_HIGHLIGHTS = 6;
/**
 * Visual da seção "Vídeos demonstrativos" (todos opcionais: seções antigas não guardam e continuam iguais).
 * size = largura do vídeo em % (Um abaixo do outro); full_bleed = fundo de ponta a ponta no celular;
 * badge_bg = selo em formato de etiqueta (vazio = linha de texto simples).
 */
export const videoCardSchema = z.object({
  size: int(30, 100), full_bleed: z.boolean(),
  badge_bg: hexOrNone, badge_color: hex,
  highlights: z.array(videoHighlightSchema).max(MAX_VIDEO_HIGHLIGHTS),
  hl_bg: hexOrNone, hl_border: hexOrNone, hl_icon: hex, hl_text: hex,
  play_color: hexOrNone, video_border_color: hexOrNone, video_border_width: int(0, 6),
});
export type VideoCard = z.infer<typeof videoCardSchema>;

/** Visual da seção "Avaliações de Clientes" (todos opcionais). */
export const MAX_REVIEWS = 10;
export const REVIEW_MEDIA_RATIOS = ['1/1', '4/5', '4/3', '3/4'] as const;
export type ReviewMediaRatio = (typeof REVIEW_MEDIA_RATIOS)[number];
export const reviewsLookSchema = z.object({
  card_bg: hex, border_color: hexOrNone, border_width: int(0, 4), radius: int(0, 32), gap: int(0, 32), padding: int(8, 32),
  name_color: hex, star_color: hex, verified_color: hex, arrow_color: hex, badge_bg: hexOrNone, badge_color: hex,
  dots: z.boolean(), full_bleed: z.boolean(),
  /** Selo "Comprador verificado" (verified_color = cor do texto). */
  verified_bg: hexOrNone, verified_icon_color: hex, verified_size: int(10, 16), verified_icon_size: int(10, 22),
  verified_radius: int(0, 30), verified_padding: int(4, 16),
  /** Mostra o selo em todas as avaliações SOMENTE na prévia do editor (para ver o visual). Nunca vai para a loja. */
  preview_badge: z.boolean(),
  /** Selo "Avaliação de cliente" em todas as avaliações, visível na loja. Não afirma compra comprovada. */
  customer_badge: z.boolean(), customer_badge_text: z.string().max(40),
  /** Exibição compacta: cards na altura do conteúdo, mídia com proporção única e depoimento longo resumido com "Ler mais". */
  compact: z.boolean(), media_ratio: z.enum(REVIEW_MEDIA_RATIOS), read_more: z.boolean(), text_lines: int(2, 10), item_gap: int(2, 16),
});
export type ReviewsLook = z.infer<typeof reviewsLookSchema>;

/** Composição opcional de detalhes: fotos com legenda, ficha e destaque, todos editáveis. */
export const editorialContentSchema = z.object({
  enabled: z.boolean().optional(),
  title_mobile: int(14, 48).optional(),
  image_alt: z.string().max(300).optional(),
  media: z.array(customItemSchema).max(4).optional(),
  facts: z.array(customItemSchema).max(12).optional(),
  facts_position: z.enum(['text', 'below']).optional(),
  note: z.string().max(400).optional(),
  note_icon: z.string().max(40).optional(),
});
export type EditorialContent = z.infer<typeof editorialContentSchema>;

export const customSectionSchema = z.object({
  id: z.string().min(1).max(80), type: z.enum(CUSTOM_TYPES), hidden: z.boolean().optional(), anchor: z.enum(CUSTOM_ANCHORS),
  title: z.string().max(200).optional(), subtitle: z.string().max(400).optional(), text: z.string().max(3000).optional(), image: media.optional(),
  layout: z.enum(LAYOUTS).optional(), desktop_side: z.boolean().optional(), columns: int(1, 4).optional(), ratio: z.enum(RATIOS).optional(),
  gap: int(0, 40).optional(), icon_size: int(16, 64).optional(), icon_color: hex.optional(), icon_bg: hexOrNone.optional(),
  loop: z.boolean().optional(), autoplay: z.boolean().optional(), controls: z.boolean().optional(),
  col_label_1: z.string().max(60).optional(), col_label_2: z.string().max(60).optional(),
  /** Linha pequena acima do título e segunda parte do título na cor de destaque. */
  eyebrow: z.string().max(80).optional(), title_highlight: z.string().max(200).optional(),
  /** Cartões (Benefícios, Comparativo, Argumentos, Etapas, FAQ). Vazio = branco com borda suave. */
  card_bg: hexOrNone.optional(), card_border: hexOrNone.optional(),
  /** Antes e depois interativo. `image` = antes. */
  image_after: media.optional(), label_before: z.string().max(30).optional(), label_after: z.string().max(30).optional(), start: int(5, 95).optional(),
  /** Argumentos de valor: tamanho do número em destaque. */
  value_size: int(18, 64).optional(),
  /** Como utilizar: rótulo antes do número ("Etapa 1"). */
  step_label: z.string().max(30).optional(),
  /** Tamanho do título de cada cartão/benefício/etapa. Vazio = tamanho padrão do layout. */
  item_title_size: int(14, 28).optional(),
  /** Espaço entre o cabeçalho da seção e o conteúdo. Vazio = 24 px. */
  heading_gap: int(0, 64).optional(),
  /** Benefícios no celular: 1 = lista vertical premium, 2 = grade de duas colunas. Vazio = 1. */
  mobile_columns: z.union([z.literal(1), z.literal(2)]).optional(),
  /** Aparência dos cards individuais da "Grade 2 colunas" (Benefícios). Só vale com mobile_columns = 2. */
  grid_cards: gridCardsSchema.partial().optional(),
  /** Visual da seção de vídeo (selo, destaques, tamanho do vídeo, fundo em largura total). */
  video_card: videoCardSchema.partial().optional(),
  /** Visual da seção Avaliações de Clientes. */
  reviews_look: reviewsLookSchema.partial().optional(),
  /** Ausente mantém o renderizador anterior. FAQ neste formato mostra respostas sem botões. */
  editorial: editorialContentSchema.optional(),
  /** Localizar Assistência Técnica: mesma seção da Página inicial, com aparência própria deste produto. */
  locator: productLocatorBlockSchema.optional(),
  items: z.array(customItemSchema).max(30).optional(),
  style: customStyleSchema.partial().optional(),
  caption: z.object({
    show_title: z.boolean(), show_text: z.boolean(), title_color: hex, text_color: hex,
    title_size: int(10, 32), text_size: int(10, 24), gap: int(0, 40),
    align: z.enum(['left', 'center', 'right']), font: z.enum(['display', 'body']),
  }).partial().optional(),
});
export type CustomSection = z.infer<typeof customSectionSchema>;

export function isEditorialSection(section: CustomSection): boolean {
  return (section.type === 'image_text' || section.type === 'faq') && !!section.editorial && section.editorial.enabled !== false;
}

export const productCustomPageSchema = z.object({
  mode: z.enum(['default', 'custom']), sections: z.array(customSectionSchema).max(30),
  /** Conteúdo inicial já incorporado ao rascunho; evita restaurar seções excluídas depois. */
  starter_id: z.string().max(80).optional(),
  /** Fundo só da área da Página Personalizada (nunca o fundo global da loja) e distância entre blocos. */
  bg: hexOrNone.optional(), block_gap: int(0, 80).optional(),
  /** Acabamento decorativo opcional, sem alterar conteúdo ou geometria dos blocos. */
  finish: z.enum(['standard', 'luminous']).optional(),
});
export type ProductCustomPage = z.infer<typeof productCustomPageSchema>;
export const MAX_CUSTOM_PAGES = 200;
export const productPagesSchema = z.record(z.string().uuid(), productCustomPageSchema)
  .refine(v => Object.keys(v).length <= MAX_CUSTOM_PAGES, `Máximo de ${MAX_CUSTOM_PAGES} páginas personalizadas por loja.`);
export type ProductPages = z.infer<typeof productPagesSchema>;

export const MAX_SECTIONS = 30, MAX_ITEMS = 30;

export const TYPE_INFO: Record<CustomSectionType, { label: string; hint: string; icon: string }> = {
  highlight: { label: 'Destaque com imagem e texto', hint: 'Imagem grande com título e texto explicativo.', icon: 'image' },
  benefits: { label: 'Benefícios com ícones', hint: 'Lista de benefícios com ícone, título e descrição.', icon: 'grid' },
  image_text: { label: 'Imagem com texto', hint: 'Apresente uma característica do produto.', icon: 'image-text' },
  gallery: { label: 'Galeria complementar', hint: 'Várias imagens com legenda opcional.', icon: 'gallery' },
  videos: { label: 'Vídeos demonstrativos', hint: 'Vídeos reais do produto em funcionamento.', icon: 'video' },
  comparison: { label: 'Comparativo e diferenciais', hint: 'Cartões ou colunas com diferenciais reais.', icon: 'chart' },
  faq: { label: 'Perguntas frequentes (FAQ)', hint: 'Perguntas e respostas em acordeão.', icon: 'faq' },
  before_after: { label: 'Antes e depois interativo', hint: 'Duas fotos reais com barra para arrastar e comparar.', icon: 'split' },
  value_cards: { label: 'Argumentos de valor', hint: 'Cartões grandes com números e informações em destaque.', icon: 'value' },
  steps: { label: 'Como utilizar', hint: 'Instruções em etapas numeradas, com imagem ou vídeo.', icon: 'steps' },
  reviews: { label: 'Avaliações de Clientes', hint: 'Até 10 depoimentos reais com foto ou vídeo, estrelas e nome.', icon: 'star' },
  service_locator: { label: 'Localizar Assistência Técnica', hint: 'A mesma busca por cidade ou CEP da Página inicial. Uma por produto.', icon: 'map-pin' },
};

/** Paleta sugerida para seções novas (identidade Praxis). Seções já salvas mantêm suas próprias cores. */
export const PREMIUM_PALETTE = {
  wine: '#440125', purple: '#6d1456', lavender: '#f7f0f8', white: '#ffffff', soft: '#f5f6f3', text: '#0b0e0d', muted: '#58625c', border: '#d8dad5',
} as const;

/** Valores usados quando uma seção não guardou o campo (seções antigas guardam o estilo completo). */
export const DEFAULT_STYLE: CustomStyle = {
  bg: '', title_color: '#111111', text_color: '#4b5563', accent_color: '#8815b2', font: 'display',
  title_size: 20, text_size: 14, align: 'left', radius: 12, padding: 20, spacing_top: 24, spacing_bottom: 24,
};
/** Estilo inicial das seções criadas a partir de agora: visual de landing page premium. */
export const PREMIUM_STYLE: CustomStyle = {
  bg: '', title_color: PREMIUM_PALETTE.text, text_color: PREMIUM_PALETTE.muted, accent_color: PREMIUM_PALETTE.wine, font: 'poppins',
  title_size: 20, text_size: 14, align: 'left', radius: 20, padding: 20, spacing_top: 32, spacing_bottom: 32,
};

export function uid(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}
export function newItem(type: CustomSectionType): CustomItem {
  switch (type) {
    case 'benefits': return { id: uid(), icon: 'shield-check', title: '', text: '' };
    case 'comparison': return { id: uid(), icon: 'warranty', title: '', text: '' };
    case 'faq': return { id: uid(), title: '', text: '' };
    case 'videos': return { id: uid(), url: '', thumb: '', orientation: 'vertical', title: '' };
    case 'value_cards': return { id: uid(), kicker: '', title: '', text: '', icon: '', bg: '', color: '' };
    case 'steps': return { id: uid(), title: '', text: '', url: '', video: '', icon: '' };
    case 'reviews': return { id: uid(), name: '', title: '', text: '', rating: 5, date: '', url: '', thumb: '', media_type: 'image', orientation: 'vertical' };
    default: return { id: uid(), url: '', title: '' };
  }
}

/** Nova seção com textos neutros (nada de dados técnicos inventados). */
export function createCustomSection(type: CustomSectionType, anchor: CustomAnchor = 'after_info'): CustomSection {
  const P = PREMIUM_PALETTE;
  const base: CustomSection = { id: uid(), type, anchor, hidden: false, eyebrow: '', title_highlight: '', style: { ...PREMIUM_STYLE, font: 'display' } };
  const cards = { card_bg: P.white, card_border: P.border };
  switch (type) {
    case 'highlight': return { ...base, title: '', subtitle: '', text: '', image: '', layout: 'image_top', desktop_side: true, ratio: '4:3' };
    case 'benefits': return { ...base, card_bg: P.soft, card_border: P.border, title: 'Benefícios', layout: 'grid', columns: 3, icon_size: 28, icon_color: P.wine, icon_bg: '', item_title_size: 20, gap: 12, style: { ...PREMIUM_STYLE, font: 'display', radius: 24 }, items: [newItem('benefits'), newItem('benefits')] };
    case 'image_text': return { ...base, title: '', subtitle: '', text: '', image: '', layout: 'image_top', ratio: '4:3' };
    case 'gallery': return { ...base, title: '', layout: 'grid', columns: 2, ratio: '1:1', gap: 10, items: [] };
    case 'videos': { const section = applyVideoPremiumLook({ ...base, title: '', subtitle: '', layout: 'stack', loop: true, autoplay: false, controls: false, gap: 12, items: [] }); return { ...section, style: { ...section.style, font: 'display' } }; }
    case 'comparison': return { ...base, ...cards, title: 'Diferenciais', layout: 'cards', columns: 1, icon_size: 20, icon_color: P.purple, col_label_1: 'Característica', col_label_2: 'Detalhe', gap: 12, items: [newItem('comparison'), newItem('comparison')] };
    case 'faq': return { ...base, ...cards, title: 'Perguntas frequentes', items: [newItem('faq')] };
    case 'before_after': return { ...base, title: '', subtitle: '', image: '', image_after: '', label_before: 'Antes', label_after: 'Depois', start: 50, ratio: 'auto' };
    case 'value_cards': return { ...base, ...cards, title: '', layout: 'stack', columns: 3, value_size: 34, icon_size: 24, icon_color: P.wine, gap: 12, items: [newItem('value_cards'), newItem('value_cards')] };
    case 'reviews': return { ...base, title: '', subtitle: '', layout: 'carousel', style: { ...PREMIUM_STYLE, font: 'display', bg: '#f7f0fb', title_color: '#5a0a5e', text_color: '#6b7280', accent_color: '#5a0a5e', align: 'center' }, reviews_look: { full_bleed: true, badge_bg: '#c2187a', badge_color: '#ffffff' }, items: [] };
    case 'service_locator': return { ...base, locator: createLocatorBlock(base.id) };
    case 'steps': return { ...base, ...cards, title: 'Como utilizar', layout: 'stack', columns: 3, step_label: 'Etapa', icon_size: 22, icon_color: P.wine, gap: 14, items: [newItem('steps'), newItem('steps'), newItem('steps')] };
  }
}

/** Benefícios em um único contêiner com divisórias (celular: 1 por linha). */
export function isIntegratedBenefits(s: CustomSection): boolean {
  return s.type === 'benefits' && (s.layout ?? 'grid') !== 'cards' && s.layout !== 'row';
}
/** Colunas do conjunto integrado no computador (nunca mais colunas que benefícios). */
export function integratedColumns(s: CustomSection, count: number): number {
  if (s.layout === 'vertical') return benefitMobileColumns(s);
  return Math.max(1, Math.min(4, s.columns ?? 2, Math.max(1, count)));
}

/** Formato dos benefícios no celular: 1 (lista vertical) ou 2 (grade de duas colunas). */
export function benefitMobileColumns(s: CustomSection): 1 | 2 {
  return s.type === 'benefits' && s.layout !== 'row' && s.mobile_columns === 2 ? 2 : 1;
}
/** A Grade 2 colunas mostra cada benefício num card próprio; a Lista vertical continua igual. */
export function isGridCards(s: CustomSection): boolean {
  return benefitMobileColumns(s) === 2;
}
/**
 * Aparência dos cards da Grade 2 colunas. Campos não salvos usam o visual de referência
 * (card cinza-claro, círculo branco, conteúdo à esquerda); ícone e textos herdam as cores da seção.
 * Alinhamento de título/descrição segue o alinhamento do card quando não foi escolhido.
 */
/** Traço padrão dos ícones nos cards (mesmo da biblioteca Informações e Garantias). */
export const GRID_ICON_STROKE = 1.6;
/**
 * Visual sugerido "centralizado": ícone grande em círculo branco no topo, título em destaque e descrição abaixo.
 * Aplicado só quando o lojista clica no botão (rascunho); cores continuam editáveis depois.
 */
export const GRID_CARDS_CENTERED: GridCards = {
  bg: '#f3f4f7', border_color: '', border_width: 0, radius: 20,
  icon_bg_on: true, icon_bg: '#ffffff', icon_color: '#440125', icon_size: 40, icon_box: 72, icon_radius: 50,
  title_color: '#440125', title_size: 18, title_weight: 800, title_align: 'center',
  text_color: '#514a50', text_size: 13, text_weight: 400, text_align: 'center',
  align: 'center', gap: 12, padding: 18, icon_gap: 14, text_gap: 6, min_height: 0, icon_stroke: 2,
};
export function resolveGridCards(s: CustomSection, st: CustomStyle = resolveStyle(s)): GridCards {
  const own = Object.fromEntries(Object.entries(s.grid_cards ?? {}).filter(([, v]) => v !== undefined)) as Partial<GridCards>;
  const align = own.align ?? 'left';
  return {
    bg: '#f3f4f7', border_color: '', border_width: 0, radius: 18,
    icon_bg_on: true, icon_bg: '#ffffff', icon_color: s.icon_color ?? st.accent_color, icon_size: 20, icon_box: 40, icon_radius: 50,
    title_color: st.title_color, title_size: 15, title_weight: 700,
    text_color: st.text_color, text_size: 13, text_weight: 400,
    gap: 10, padding: 16, icon_gap: 12, text_gap: 6, min_height: 0, icon_stroke: GRID_ICON_STROKE,
    ...own, align, title_align: own.title_align ?? align, text_align: own.text_align ?? align,
    ...(s.style?.font_size_mode !== 'custom' ? { title_size: Math.min(own.title_size ?? 15, 16), text_size: Math.min(own.text_size ?? 13, 13) } : {}),
  };
}
/** Quantas linhas os benefícios ocupam no celular (ex.: 6 em 2 colunas = 3 linhas). */
export function mobileRows(count: number, cols: 1 | 2): number {
  return Math.ceil(Math.max(0, count) / cols);
}
/** Bloco com fundo ou borda própria vira um cartão independente. */
export function isBoxedBlock(st: CustomStyle): boolean {
  return !!st.bg || (st.border_width ?? 0) > 0;
}
/** Numeração do passo a passo em lista: 01, 02… */
export function stepNumber(index: number): string {
  return String(index + 1).padStart(2, '0');
}

/**
 * Padrão visual premium aplicado por ação do administrador (botão no painel).
 * Muda só a apresentação (cores, fonte, tamanhos, cartões); textos, imagens, vídeos,
 * ícones, itens, ordem, visibilidade, posição e layout continuam exatamente como estavam.
 */
export function applyPremiumLook(s: CustomSection): CustomSection {
  const P = PREMIUM_PALETTE;
  const st = resolveStyle(s);
  const style: CustomStyle = { ...PREMIUM_STYLE, align: st.align, bg: s.type === 'value_cards' || s.type === 'steps' ? P.lavender : '', radius: s.type === 'benefits' ? 24 : PREMIUM_STYLE.radius };
  const next: CustomSection = { ...s, style };
  if (s.type === 'benefits') Object.assign(next, { card_bg: P.soft, card_border: P.border, icon_color: P.wine, icon_bg: '', item_title_size: 20 });
  if (s.type === 'comparison') Object.assign(next, { card_bg: P.white, card_border: P.border, icon_color: P.purple, item_title_size: 18 });
  if (s.type === 'faq') Object.assign(next, { card_bg: P.white, card_border: P.border });
  if (s.type === 'value_cards' || s.type === 'steps') Object.assign(next, { card_bg: P.white, card_border: P.border, icon_color: P.wine, item_title_size: 19 });
  if (s.type === 'gallery') next.caption = { ...(s.caption ?? {}), title_color: P.text, text_color: P.muted };
  return next;
}

export function resolveStyle(s: CustomSection): CustomStyle {
  const own = Object.fromEntries(Object.entries(s.style ?? {}).filter(([, v]) => v !== undefined)) as Partial<CustomStyle>;
  const resolved = { ...DEFAULT_STYLE, ...own };
  return resolved.font_size_mode === 'custom' ? resolved : { ...resolved, title_size: Math.min(resolved.title_size, 20), text_size: Math.min(resolved.text_size, 14) };
}
/** Títulos de cartões acompanham o padrão compacto, com personalização explícita preservada. */
export function resolveItemTitleSize(s: CustomSection, fallback: number): number {
  const size = s.item_title_size ?? fallback;
  return s.style?.font_size_mode === 'custom' ? size : Math.min(size, 16);
}

/** Legendas da Galeria complementar (título/descrição abaixo de cada imagem). */
export type GalleryCaptionStyle = {
  show_title: boolean; show_text: boolean; title_color: string; text_color: string;
  title_size: number; text_size: number; gap: number; align: 'left' | 'center' | 'right'; font: 'display' | 'body';
};
export function resolveCaption(s: CustomSection, st: CustomStyle = resolveStyle(s)): GalleryCaptionStyle {
  const own = Object.fromEntries(Object.entries(s.caption ?? {}).filter(([, v]) => v !== undefined)) as Partial<GalleryCaptionStyle>;
  return { show_title: true, show_text: true, title_color: st.title_color, text_color: st.text_color, title_size: 14, text_size: 12, gap: 8, align: 'left', font: 'body', ...own };
}
/** Textos que aparecem abaixo de uma imagem; null = nenhuma legenda (sem espaço vazio). */
export function galleryCaption(it: CustomItem, cap: GalleryCaptionStyle): { title: string; text: string } | null {
  const title = cap.show_title ? it.title?.trim() ?? '' : '';
  const text = cap.show_text ? it.text?.trim() ?? '' : '';
  return title || text ? { title, text } : null;
}
export function sectionLabel(s: CustomSection): string {
  return TYPE_INFO[s.type].label;
}

/** O editor do produto e a loja usam a mesma área de Detalhes, na ordem da lista. */
export function normalizeProductDetailsPage(page: ProductCustomPage | null | undefined): ProductCustomPage | null {
  if (!page) return null;
  if (page.sections.every(section => section.anchor === 'description_start')) return page;
  return { ...page, sections: page.sections.map(section => section.anchor === 'description_start' ? section : { ...section, anchor: 'description_start' }) };
}

/** Retorna a página personalizada ATIVA do produto; desativada/inexistente = null (modelo padrão). */
export function activeCustomPage(pages: ProductPages | undefined | null, productId: string | undefined): ProductCustomPage | null {
  if (!pages || !productId) return null;
  const page = pages[productId];
  return page && page.mode === 'custom' && page.sections.length > 0 ? page : null;
}
/** Seções visíveis de um ponto de inserção, na ordem da lista. */
export function sectionsAt(page: ProductCustomPage | null, anchor: CustomAnchor): CustomSection[] {
  return page ? page.sections.filter(s => !s.hidden && s.anchor === anchor) : [];
}
/** Só uma "Localizar Assistência Técnica" por página personalizada. */
export function hasLocatorSection(page: Pick<ProductCustomPage, 'sections'> | null | undefined): boolean {
  return !!page?.sections.some(s => s.type === 'service_locator');
}
/** A página personalizada ATIVA mostra a própria busca de assistência (visível e configurada). */
export function customPageShowsLocator(page: ProductCustomPage | null): boolean {
  return !!page && page.mode === 'custom' && page.sections.some(s => s.type === 'service_locator' && !s.hidden && !!s.locator?.section.enabled);
}
/** A seção da página padrão some no produto cuja página personalizada já tem a própria busca (nunca duas na mesma página). */
export function showStandardLocator(cfg: ProductLocatorConfig | undefined | null, page: ProductCustomPage | null): boolean {
  return productLocatorActive(cfg) && !customPageShowsLocator(page);
}
/** Itens exibidos: não ocultos e com conteúdo (itens vazios nunca aparecem na loja). */
export function visibleItems(s: CustomSection): CustomItem[] {
  const media = s.type === 'gallery' || s.type === 'videos';
  const steps = s.type === 'steps';
  if (s.type === 'reviews') return (s.items ?? []).filter(i => !i.hidden && !!(i.name?.trim() && i.text?.trim())).slice(0, MAX_REVIEWS);
  return (s.items ?? []).filter(i => !i.hidden && (media ? !!i.url?.trim() : !!(i.title?.trim() || i.text?.trim() || (steps && (i.url?.trim() || i.video?.trim())))));
}
/** Antes e depois só aparece com as DUAS fotos enviadas (nada de imagens fictícias). */
export function beforeAfterReady(s: CustomSection): boolean {
  return s.type === 'before_after' && !!s.image?.trim() && !!s.image_after?.trim();
}
/** Posição da barra do comparador, sempre entre 0 e 100. */
export function clampPercent(v: number): number {
  return Number.isFinite(v) ? Math.min(100, Math.max(0, v)) : 50;
}
/** Rótulo automático de cada etapa: "Etapa 1", "Etapa 2"... (vazio = só o número). */
export function stepLabel(s: CustomSection, index: number): string {
  const label = (s.step_label ?? 'Etapa').trim();
  return label ? `${label} ${index + 1}` : String(index + 1);
}
/** Cartões comparativos: cada linha da descrição vira um item da lista. */
export function checkLines(text: string | undefined): string[] {
  return (text ?? '').split('\n').map(l => l.replace(/^[-•✓✔]\s*/, '').trim()).filter(Boolean);
}

/** Mantém a ordem visual das seções do campo Detalhes do produto. */
export function moveProductSection(sections: CustomSection[], id: string, delta: -1 | 1): CustomSection[] {
  const index = sections.findIndex(s => s.id === id);
  const next = index + delta;
  if (index < 0 || next < 0 || next >= sections.length) return sections;
  const result = [...sections];
  [result[index], result[next]] = [result[next]!, result[index]!];
  return result;
}

/** Atualiza só a página de UM produto; as demais ficam intactas. */
export function setProductPage(pages: ProductPages | undefined, productId: string, page: ProductCustomPage): ProductPages {
  return { ...(pages ?? {}), [productId]: page };
}
export function duplicateSection(list: CustomSection[], id: string): CustomSection[] {
  const i = list.findIndex(s => s.id === id);
  if (i < 0 || list.length >= MAX_SECTIONS) return list;
  const src = list[i] as CustomSection;
  if (src.type === 'service_locator') return list;
  const copy: CustomSection = { ...structuredCloneSafe(src), id: uid(), items: (src.items ?? []).map(it => ({ ...it, id: uid() })) };
  const next = [...list];
  next.splice(i + 1, 0, copy);
  return next;
}
function structuredCloneSafe<T>(v: T): T { return JSON.parse(JSON.stringify(v)) as T; }

/** Remove do que será publicado as páginas de produtos que não pertencem à loja. */
export function keepStoreProductPages(pages: ProductPages | undefined, storeProductIds: Iterable<string>): ProductPages | undefined {
  if (!pages) return pages;
  const allowed = new Set(storeProductIds);
  return Object.fromEntries(Object.entries(pages).filter(([id]) => allowed.has(id)));
}

/* ---------- Vídeos demonstrativos ---------- */

export const VIDEO_SIZE_DEFAULT = 62;
export type VideoCardLook = Omit<VideoCard, 'size'> & { size: number | null };
export function resolveVideoCard(s: CustomSection, st: CustomStyle = resolveStyle(s)): VideoCardLook {
  const own = Object.fromEntries(Object.entries(s.video_card ?? {}).filter(([, v]) => v !== undefined)) as Partial<VideoCard>;
  return {
    size: own.size ?? null, full_bleed: own.full_bleed === true,
    badge_bg: own.badge_bg ?? '', badge_color: own.badge_color ?? '#ffffff',
    highlights: own.highlights ?? [],
    hl_bg: own.hl_bg ?? '', hl_border: own.hl_border ?? '', hl_icon: own.hl_icon ?? st.accent_color, hl_text: own.hl_text ?? st.title_color,
    play_color: own.play_color ?? '', video_border_color: own.video_border_color ?? '', video_border_width: own.video_border_width ?? 0,
  };
}
/** Destaques exibidos na loja: só os preenchidos e não ocultos. */
export function visibleVideoHighlights(v: Pick<VideoCardLook, 'highlights'>): VideoHighlight[] {
  return v.highlights.filter(h => !h.hidden && !!h.text.trim());
}
/** Largura do vídeo no formato "Um abaixo do outro". null = tamanho automático anterior. */
export function videoStackSize(size: number | null, orientation: CustomItem['orientation']): { width: string; maxWidth?: number } | null {
  if (size == null) return null;
  const pct = Math.min(100, Math.max(30, Math.round(size)));
  return orientation === 'horizontal' ? { width: `${pct}%` } : { width: `${pct}%`, maxWidth: 420 };
}
/** O fundo só vai de ponta a ponta quando o bloco tem cor de fundo ou borda própria. */
export function videoFullBleed(s: CustomSection, st: CustomStyle = resolveStyle(s)): boolean {
  return s.type === 'videos' && s.video_card?.full_bleed === true && isBoxedBlock(st);
}
/**
 * Visual sugerido para a seção de vídeo (fundo vinho, selo rosa, destaques com check, vídeo com borda branca).
 * Muda só a apresentação: textos, vídeos, destaques, ordem, posição e layout continuam iguais.
 */
export function applyVideoPremiumLook(s: CustomSection): CustomSection {
  const st = resolveStyle(s);
  return {
    ...s,
    controls: false,
    style: { ...st, bg: '#440125', title_color: '#ffffff', text_color: '#f5e9f1', accent_color: '#f9a8d4', font: 'poppins', radius: 22, block_radius: 28, border_width: 0 },
    video_card: {
      ...(s.video_card ?? {}), size: s.video_card?.size ?? VIDEO_SIZE_DEFAULT,
      badge_bg: '#ff3fae', badge_color: '#ffffff', hl_bg: '', hl_border: '', hl_icon: '#ff69b4', hl_text: '#ffffff',
      play_color: '#6d1456', video_border_color: '#ffffff', video_border_width: 2,
    },
  };
}

/* ---------- Avaliações de Clientes ---------- */

export function resolveReviewsLook(s: CustomSection, st: CustomStyle = resolveStyle(s)): ReviewsLook {
  const own = Object.fromEntries(Object.entries(s.reviews_look ?? {}).filter(([, v]) => v !== undefined)) as Partial<ReviewsLook>;
  return {
    card_bg: '#ffffff', border_color: '', border_width: 1, radius: 18, gap: 14, padding: 14,
    name_color: st.title_color, star_color: '#f5a623', verified_color: VERIFIED_BADGE_DEFAULTS.text, arrow_color: st.title_color,
    badge_bg: '', badge_color: '#ffffff', dots: true, full_bleed: false,
    verified_bg: VERIFIED_BADGE_DEFAULTS.bg, verified_icon_color: VERIFIED_BADGE_DEFAULTS.icon, verified_size: 13, verified_icon_size: 15,
    verified_radius: 30, verified_padding: 10, preview_badge: false, customer_badge: false, customer_badge_text: '',
    compact: true, media_ratio: '1/1', read_more: true, text_lines: 5, item_gap: 6, ...own,
  };
}
/** Proporção da foto/vídeo no card: compacta = proporção única escolhida; senão, formato anterior (foto 4:5, vídeo pela orientação). */
export function reviewMediaAspect(look: Pick<ReviewsLook, 'compact' | 'media_ratio'>, it: Pick<CustomItem, 'media_type' | 'orientation'>): string {
  if (look.compact) return look.media_ratio.replace('/', ' / ');
  if (it.media_type === 'video') return it.orientation === 'horizontal' ? '16 / 9' : '9 / 16';
  return '4 / 5';
}
/** Linhas visíveis do depoimento antes do "Ler mais" (null = texto completo, formato anterior). O texto salvo nunca é alterado. */
export function reviewClampLines(look: Pick<ReviewsLook, 'compact' | 'read_more' | 'text_lines'>): number | null {
  return look.compact && look.read_more ? Math.min(10, Math.max(2, Math.round(look.text_lines))) : null;
}
/** Fundo em largura total só faz sentido com cor de fundo no bloco. */
export function reviewsFullBleed(s: CustomSection, st: CustomStyle = resolveStyle(s)): boolean {
  return s.type === 'reviews' && resolveReviewsLook(s, st).full_bleed && isBoxedBlock(st);
}
/** Nota sempre inteira entre 1 e 5 (sem valor = 5). */
export function reviewRating(v: number | undefined): number {
  return Math.min(5, Math.max(1, Math.round(Number.isFinite(v) ? (v as number) : 5)));
}
/** Cores iniciais do selo "Comprador verificado". */
export const VERIFIED_BADGE_DEFAULTS = { bg: '#F3E8FF', icon: '#7A0099', text: '#7A0099' } as const;
export const VERIFIED_BADGE_TEXT = 'Comprador verificado';
/** Situações de pedido que comprovam a compra (pagamento confirmado). */
export const PAID_ORDER_STATUSES = ['pago', 'aprovado', 'reembolso_parcial'] as const;
export function isPaidOrderStatus(status: string | null | undefined): boolean {
  return (PAID_ORDER_STATUSES as readonly string[]).includes(String(status ?? ''));
}
/**
 * O selo só aparece quando a avaliação é desta loja e está ligada a um pedido pago confirmado pelo sistema.
 * Avaliações de outras plataformas (Shopee) nunca recebem o selo, pois a compra não pode ser comprovada aqui.
 */
export function reviewVerified(it: CustomItem): boolean {
  return (it.source ?? 'store') === 'store' && it.purchase_verified === true && !!it.purchase_order_id;
}
/** Selo exibido: compra comprovada, ou visualização ligada no editor (nunca na loja pública). */
export function reviewBadgeShown(it: CustomItem, look: Pick<ReviewsLook, 'preview_badge'>, preview: boolean): boolean {
  return reviewVerified(it) || (preview && look.preview_badge === true);
}
export const CUSTOMER_BADGE_TEXT = 'Avaliação de cliente';
/** Termos que afirmam compra comprovada: só o selo "Comprador verificado" (com pedido pago) pode dizer isso. */
const CLAIM_TERMS = ['verific', 'comprovad', 'confirmad', 'certificad', 'autentic', 'garantid', 'compra real', 'comprador', 'comprou', 'comprei', 'pedido', 'oficial'];
export function customerBadgeTextProblem(text: string): string | null {
  const t = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  return CLAIM_TERMS.some(w => t.includes(w)) ? 'Esse texto afirma uma compra comprovada. Use algo como "Cliente satisfeito" ou "Recomenda o produto".' : null;
}
/** Texto exibido no selo: o do lojista, se não afirmar compra comprovada; senão o padrão. */
export function customerBadgeText(look: Pick<ReviewsLook, 'customer_badge_text'>): string {
  const own = (look.customer_badge_text ?? '').trim();
  return own && !customerBadgeTextProblem(own) ? own : CUSTOMER_BADGE_TEXT;
}
/**
 * Qual selo o card mostra: "Comprador verificado" só com compra comprovada (ou visualização no editor);
 * senão "Avaliação de cliente" quando o lojista liga esse selo; senão nenhum.
 */
export function reviewBadgeKind(it: CustomItem, look: Pick<ReviewsLook, 'preview_badge' | 'customer_badge'>, preview: boolean): 'verified' | 'customer' | null {
  if (reviewBadgeShown(it, look, preview)) return 'verified';
  return look.customer_badge === true ? 'customer' : null;
}
/** Rótulo da origem real quando o depoimento veio de outra plataforma. */
export function reviewSourceLabel(it: CustomItem): string | null {
  return it.source === 'shopee' ? 'Avaliação publicada na Shopee' : null;
}
function firstName(v: string | null | undefined): string {
  return String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase().split(/\s+/)[0] ?? '';
}
/** Primeiro nome da avaliação precisa ser o mesmo do cliente do pedido (sem acentos/maiúsculas). */
export function reviewNameMatches(reviewName: string | null | undefined, customerName: string | null | undefined): boolean {
  const a = firstName(reviewName), b = firstName(customerName);
  return a.length > 0 && a === b;
}
export type ReviewOrder = { id: string; store_id: string | null; product_id: string | null; status: string; customer_name: string; product_snapshot?: unknown };
export type ReviewPurchaseResult = 'ok' | 'not_found' | 'other_store' | 'other_product' | 'not_paid' | 'name_mismatch';
/** Regra única usada no painel (ao verificar) e na publicação (ao revalidar). */
export function checkReviewPurchase(order: ReviewOrder | null | undefined, storeId: string, productId: string, reviewName: string | undefined): ReviewPurchaseResult {
  if (!order) return 'not_found';
  if (order.store_id !== storeId) return 'other_store';
  if (order.product_id !== productId && !orderCartItems(order.product_snapshot).some(i => i.product_id === productId)) return 'other_product';
  if (!isPaidOrderStatus(order.status)) return 'not_paid';
  if (!reviewNameMatches(reviewName, order.customer_name)) return 'name_mismatch';
  return 'ok';
}
/** Pedidos citados por avaliações marcadas como verificadas (para revalidar na publicação). */
export function reviewPurchaseOrderIds(pages: ProductPages | undefined): string[] {
  const ids = new Set<string>();
  for (const page of Object.values(pages ?? {})) for (const s of page.sections) if (s.type === 'reviews') for (const it of s.items ?? []) if (it.purchase_verified && it.purchase_order_id) ids.add(it.purchase_order_id);
  return [...ids];
}
/**
 * Revalida no servidor todos os selos antes de publicar: sem pedido pago desta loja/produto com o mesmo
 * primeiro nome, o selo é removido. Cada pedido comprova no máximo uma avaliação. Textos e mídias não mudam.
 */
export function applyReviewPurchaseChecks(pages: ProductPages | undefined, storeId: string, orders: ReviewOrder[]): ProductPages | undefined {
  if (!pages) return pages;
  const byId = new Map(orders.map(o => [o.id, o]));
  const used = new Set<string>();
  return Object.fromEntries(Object.entries(pages).map(([productId, page]) => [productId, {
    ...page,
    sections: page.sections.map(s => s.type !== 'reviews' ? s : {
      ...s,
      reviews_look: s.reviews_look ? (({ preview_badge: _p, ...look }) => look)(s.reviews_look) : s.reviews_look,
      items: s.items?.map(it => {
        if (!it.purchase_verified) return it;
        const id = it.purchase_order_id;
        const ok = (it.source ?? 'store') === 'store' && !!id && !used.has(id) && checkReviewPurchase(byId.get(id), storeId, productId, it.name) === 'ok';
        if (ok) { used.add(id!); return it; }
        const { purchase_verified: _drop, ...rest } = it;
        return rest;
      }),
    }),
  }]));
}
