import { z } from 'zod';
import type { HomeCollection, HomeSettings } from './product-types';
import { DEFAULT_SERVICE_LOCATOR, serviceLocatorSchema } from './service-locator';
import { DEFAULT_TESTIMONIALS, testimonialsSchema } from './testimonials';
import { createIconBenefits, DEFAULT_BENEFITS_STYLE, iconBenefitSchema, iconBenefitsStyleSchema } from './icon-benefits';

const color = z.string().regex(/^#[0-9a-f]{6}$/i).optional();
const url = z.string().max(1000).refine(value => !value || /^\/(?!\/)/.test(value) || /^https:\/\//i.test(value), 'Use um endereço interno ou HTTPS.');
const layout = z.object({
  mode: z.enum(['grid', 'list', 'carousel']), columns: z.number().int().min(1).max(12),
  rows: z.number().int().min(1).max(50), gap: z.number().int().min(0).max(80),
  arrows: z.boolean(), dots: z.boolean(), touch: z.boolean(), autoplay: z.boolean(),
  speed: z.number().int().min(100).max(2000), interval: z.number().int().min(1500).max(15000),
  indicators: z.object({
    style: z.enum(['bars', 'dots']), active_color: color, inactive_color: color,
    height: z.number().int().min(1).max(12), width: z.number().int().min(12).max(200),
    gap: z.number().int().min(0).max(24), distance: z.number().int().min(0).max(100),
    radius: z.number().int().min(0).max(12),
  }).optional(),
});
/** Botão "Adicionar ao carrinho" do Modelo 3 de card; campos ausentes usam o visual padrão do modelo. */
export const cardButtonSchema = z.object({
  label: z.string().max(40).optional(), bg: color, text: color, icon: color,
  border_color: color, border_width: z.number().int().min(0).max(5).optional(),
  font_size: z.number().int().min(10).max(20).optional(), height: z.number().int().min(32).max(64).optional(),
  radius: z.number().int().min(0).max(32).optional(),
});
export type CardButton = z.infer<typeof cardButtonSchema>;
/** Modelo 4 — Card Completo: aparência própria (independente do Modelo 3), toda opcional. */
const px = (min: number, max: number) => z.number().int().min(min).max(max).optional();
export const completeCardStyleSchema = z.object({
  finish: z.enum(['standard', 'luminous']).optional(), finish_version: z.literal(1).optional(), badge_format: z.enum(['percent', 'arrow']).optional(),
  bg: color, border: color, border_width: px(0, 4), radius: px(0, 32), shadow: z.enum(['none', 'soft', 'medium']).optional(), padding: px(4, 28),
  section_bg: color,
  badge_show: z.boolean().optional(), badge_bg: color, badge_text: color,
  title_color: color, title_size_mobile: px(11, 22), title_size_desktop: px(12, 26),
  rating_show: z.boolean().optional(),
  compare_color: color, price_color: color, price_size_mobile: px(14, 32), price_size_desktop: px(16, 40),
  pix_show: z.boolean().optional(), pix_color: color,
  button_show: z.boolean().optional(), button_label: z.string().max(40).optional(), button_style: z.enum(['outline', 'solid']).optional(),
  button_color: color, button_text: color, button_bg: color, button_radius: px(0, 32), button_height_mobile: px(28, 60), button_height_desktop: px(32, 64),
  button_font_size: px(10, 20),
});
export type CompleteCardStyle = z.infer<typeof completeCardStyleSchema>;
export const DEFAULT_CARD_BUTTON = {label:'Adicionar ao carrinho', height:44, radius:12} as const;
export const DEFAULT_COLLECTION_INDICATORS = {style:'bars' as const, height:3, width:126, gap:4, distance:32, radius:0};
export const collectionCardSchema = z.object({
  id: z.string().min(1).max(80), collection_id: z.string().min(1).max(80), enabled: z.boolean(),
  source: z.enum(['cover', 'image', 'icon']), image: url.optional(), icon: z.string().max(40).optional(),
  link: url.optional(),
  name: z.string().max(160).optional(),
});
export const infoBadgeSchema = z.object({
  id: z.string().min(1).max(80), title: z.string().max(40), subtitle: z.string().max(80),
  icon: z.string().max(40), icon_color: color, title_color: color, subtitle_color: color,
  border_color: color, background: color,
});
export const homeSectionSchema = z.object({
  id: z.string().min(1).max(80), type: z.enum(['collection-list', 'featured-collection', 'featured-products', 'info-badges', 'icon-benefits', 'service-locator', 'testimonials']), enabled: z.boolean(),
  title: z.string().max(160), subtitle: z.string().max(1000), show_title: z.boolean(), show_subtitle: z.boolean(),
  font_size_mode: z.enum(['compact', 'custom']).optional(),
  title_size: z.number().int().min(12).max(64), subtitle_size: z.number().int().min(10).max(32),
  title_color: color, subtitle_color: color, align: z.enum(['left', 'center', 'right']),
  heading_gap: z.number().int().min(0).max(80), content_gap: z.number().int().min(0).max(100),
  mobile: layout, desktop: layout,
  cards: z.array(collectionCardSchema), collection_id: z.string().max(80),
  product_limit: z.number().int().min(1).max(10000), show_more: z.boolean(), more_label: z.string().max(80),
  show_compare: z.boolean(), show_discount: z.boolean(), show_shipping: z.boolean(),
  background: color, text_color: color, icon_color: color, border_color: color,
  icon_background: color, border_style: z.enum(['solid', 'dashed', 'dotted']).optional(),
  border_width: z.number().int().min(0).max(8), radius: z.number().int().min(0).max(80),
  shadow: z.enum(['none', 'small', 'medium']), padding: z.number().int().min(0).max(80),
  icon_size: z.number().int().min(16).max(120), image_size: z.number().int().min(40).max(500),
  shape: z.enum(['square', 'rectangle']), name_position: z.enum(['below', 'inside']),
  product_ids: z.array(z.string().min(1).max(80)).optional(), highlight: z.string().max(160).optional(),
  highlight_color: color, highlight_italic: z.boolean().optional(), more_link: url.optional(), more_color: color,
  button_label: z.string().max(60).optional(), button_bg: color, button_text: color,
  button_radius: z.number().int().min(0).max(40).optional(), button_size: z.number().int().min(36).max(72).optional(),
  card_model: z.enum(['model1', 'model2', 'model3', 'model4']).optional(), card_style: completeCardStyleSchema.optional(), card_ribbon: z.string().max(40).optional(), card_button: cardButtonSchema.optional(),
  section_bg: color, gradient_enabled: z.boolean().optional(), gradient_from: color, gradient_to: color,
  badges: z.array(infoBadgeSchema).max(24).optional(), badge_size: z.number().int().min(50).max(150).optional(),
  badge_model: z.enum(['cards', 'grid']).optional(),
  benefit_items:z.array(iconBenefitSchema).optional(), benefits_style:iconBenefitsStyleSchema.optional(),
  locator:serviceLocatorSchema.optional(),
  testimonials:testimonialsSchema.optional(),
});
export type HomeSection = z.infer<typeof homeSectionSchema>;
/** Padrão legível da vitrine, sem regravar textos ou perder a personalização explícita. */
export function resolveHomeSectionTypography(section: HomeSection): HomeSection {
  return section.font_size_mode === 'custom' ? section : { ...section, title_size: Math.min(section.title_size, 22), subtitle_size: Math.min(section.subtitle_size, 14) };
}

export type InfoBadge = z.infer<typeof infoBadgeSchema>;
export type CollectionCard = z.infer<typeof collectionCardSchema>;
export type SectionLayout = z.infer<typeof layout>;
export const BUILTIN_HOME_ORDER = ['home-banner', 'home-marquee', 'home-collection', 'home-benefits'];
export function createHomeSection(type: HomeSection['type'], id: string = crypto.randomUUID()): HomeSection {
  const base: SectionLayout = {mode:'grid', columns:2, rows:2, gap:12, arrows:true, dots:false, touch:true, autoplay:false, speed:400, interval:5000};
  return {id, type, enabled:true, title:'', subtitle:'', show_title:true, show_subtitle:true, title_size:24, subtitle_size:14,
    align:'left', heading_gap:8, content_gap:20, mobile:{...base}, desktop:{...base, columns:4, gap:20},
    cards:[], collection_id:'', product_limit:12, show_more:false, more_label:'Ver mais', show_compare:true,
    show_discount:true, show_shipping:false, border_width:1, radius:8, shadow:'none', padding:16,
    icon_size:28, image_size:160, shape:'rectangle', name_position:'below',
    ...(type==='icon-benefits'?{title:'Por que escolher a Praxis?',title_size:28,content_gap:28,
      benefit_items:createIconBenefits(),benefits_style:{...DEFAULT_BENEFITS_STYLE},
      mobile:{...base,columns:1},desktop:{...base,columns:1}}:{}),
    ...(type==='service-locator'?{title:'Encontre uma Assistência Técnica',
      subtitle:'Digite sua cidade ou CEP para localizar uma assistência técnica disponível.',
      title_size:30, subtitle_size:15, title_color:'#6a4ba3', subtitle_color:'#3b2c68', heading_gap:12, content_gap:24,
      section_bg:'#f3edf9', radius:20, padding:28, locator:{...DEFAULT_SERVICE_LOCATOR}}:{}),
    ...(type==='testimonials'?{title:'O que dizem nossos clientes', subtitle:'', title_size:30, subtitle_size:15,
      title_color:'#1d1530', subtitle_color:'#5b5368', align:'center' as const, heading_gap:8, content_gap:24,
      section_bg:'#f6f0fc', testimonials:{...DEFAULT_TESTIMONIALS, items:[]}}:{}),
    ...(type==='featured-products'?{title:'Seleção de Ofertas', highlight:'Especiais', title_color:'#ffffff', highlight_color:'#ff9f1c', highlight_italic:true,
      title_size:32, show_more:true, more_label:'Ver todos os produtos', more_link:'', more_color:'#ffffff', product_ids:[],
      button_label:'VER MAIS DETALHES', button_bg:'#6b1240', button_text:'#ffffff', button_radius:8, button_size:48,
      section_bg:'#2a0c1f', gradient_enabled:true, gradient_from:'#e0337a', gradient_to:'#ff9f1c',
      mobile:{...base, mode:'carousel' as const, columns:1, autoplay:true, dots:true}, desktop:{...base, mode:'carousel' as const, columns:1, autoplay:true, dots:true}}:{}),
    ...(type==='info-badges'?{title:'Selos informativos', show_title:false, show_subtitle:false, icon_color:'#6e0d46', border_color:'#e5e0e6',
      radius:12, border_width:1, padding:14, icon_size:24, badge_size:100,
      badges:[
        {id:crypto.randomUUID(), title:'Direto da Fábrica', subtitle:'Compre direto de quem fabrica.', icon:'basket'},
        {id:crypto.randomUUID(), title:'Entrega para Todo o Brasil', subtitle:'Da fábrica direto para a sua casa.', icon:'truck'},
        {id:crypto.randomUUID(), title:'Até 10x sem Juros', subtitle:'Parcele suas compras no cartão.', icon:'credit-card'},
        {id:crypto.randomUUID(), title:'Até 10% OFF no Pix', subtitle:'Mais desconto para sua compra.', icon:'percent'},
      ],
      mobile:{...base, mode:'carousel' as const, columns:1, autoplay:true, dots:true, arrows:false}, desktop:{...base, mode:'grid' as const, columns:4, gap:16}}:{})};
}
/** Produtos reais escolhidos para o carrossel, na ordem definida; ignora produtos inexistentes ou inativos. */
export function featuredProducts<T extends {id: string}>(section: HomeSection, products: T[]): T[] {
  const byId = new Map(products.map(p => [p.id, p]));
  return (section.product_ids ?? []).flatMap(id => {const p = byId.get(id); return p ? [p] : [];});
}
export function homeSectionVisible(home: HomeSettings, id: string): boolean {
  if (id === 'header' || id === 'footer') return true;
  if (home.deleted_sections?.includes(id) || home.section_visibility?.[id] === false) return false;
  const section = home.sections?.find(s => s.id === id);
  if (section) return section.enabled;
  if (id === 'home-marquee') return home.marquee_enabled !== false;
  if (id === 'home-benefits') return home.benefits_enabled !== false;
  return true;
}
export function removeHomeSection(home: HomeSettings, id: string): Partial<HomeSettings> {
  if (id === 'header' || id === 'footer') return {};
  return {sections:(home.sections ?? []).filter(s => s.id !== id), section_order:orderedHomeIds(home).filter(item => item !== id), deleted_sections:[...new Set([...(home.deleted_sections ?? []),id])]};
}
export function collectionCardName(card: CollectionCard, collection: HomeCollection): string {
  return card.name?.trim() || collection.title;
}
export function orderedHomeIds(home: HomeSettings): string[] {
  const valid = [...BUILTIN_HOME_ORDER, ...(home.sections ?? []).map(section => section.id)].filter(id => !home.deleted_sections?.includes(id));
  return [...new Set([...(home.section_order ?? []).filter(id => valid.includes(id)), ...valid])];
}
export function reorderIds<T>(items: T[], from: T, to: T): T[] {
  const start = items.indexOf(from), end = items.indexOf(to);
  if (start < 0 || end < 0 || start === end) return items;
  const next = [...items]; next.splice(start, 1); next.splice(end, 0, from); return next;
}
export { storeCollectionPath as collectionPath } from './storefront-urls';
export function visibleCollectionCards(section: HomeSection, collections: HomeCollection[]) {
  return section.cards.flatMap(card => {
    const collection = collections.find(c => c.id === card.collection_id && c.enabled);
    return card.enabled && collection ? [{card, collection}] : [];
  });
}
export function sectionProducts<T extends {id: string}>(section: HomeSection, collections: HomeCollection[], products: T[], device: 'mobile' | 'desktop', fullCollection = false): T[] {
  const collection = collections.find(c => c.id === section.collection_id && c.enabled);
  if (!collection || !section.enabled) return [];
  const byId = new Map(products.map(p => [p.id, p]));
  const config = section[device];
  const count = fullCollection ? collection.product_ids.length : config.mode === 'grid' ? Math.min(section.product_limit, config.columns * config.rows) : section.product_limit;
  return collection.product_ids.flatMap(id => {const product = byId.get(id); return product ? [product] : [];}).slice(0, count);
}
export function collectionSectionBackground(section: HomeSection): string | undefined {
  return (section.card_model === 'model4' ? section.card_style?.section_bg : undefined) || section.section_bg;
}
/** Medidas do cartão de coleção: a caixa (quadrado) e o ícone escalam separados. */
export function collectionCardMetrics(size = 100, box = 100) {
  return {
    paddingY: Math.round(24 * box / 100),
    paddingX: Math.round(12 * box / 100),
    minHeight: Math.round(132 * box / 100),
    gap: Math.round(12 * size / 100),
    iconCircle: Math.round(64 * size / 100),
    iconGlyph: Math.round(28 * size / 100),
    fontSize: Math.max(11, Math.round(14 * size / 100)),
  };
}
export function assertSectionCollections(sections: HomeSection[], collections: {id: string}[]) {
  const ids = new Set(collections.map(c => c.id));
  for (const section of sections) {
    if (section.collection_id && !ids.has(section.collection_id)) throw new Error('Uma coleção selecionada não pertence ao cadastro desta loja.');
    if (section.cards.some(card => !ids.has(card.collection_id))) throw new Error('Um card aponta para uma coleção inexistente nesta loja.');
  }
  if (new Set(sections.map(s => s.id)).size !== sections.length) throw new Error('As seções precisam de identificadores únicos.');
}
