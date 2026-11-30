/**
 * "Localizar Assistência Técnica" nas páginas de produto.
 * Reaproveita a MESMA seção da Página inicial (HomeSection type `service-locator`, mesmo componente e mesma busca);
 * cada instância guarda só a própria aparência. Nenhum cadastro de assistências é criado ou copiado.
 * - Página de produto padrão: `home.product_locator` (uma instância, ancorada depois de um bloco fixo).
 * - Página Personalizada: seção `service_locator` com o mesmo bloco em `locator` (ver product-custom-page.ts).
 * Ausente = página exatamente como hoje.
 */
import { z } from 'zod';
import { createHomeSection, homeSectionSchema } from './home-sections';
import { INFO_ANCHORS, INFO_SECTION_ID, productSectionOrder, type InfoAnchor, type ProductInfoConfig } from './product-info';

export const LOCATOR_SECTION_ID = 'product-locator';
export const LOCATOR_LABEL = 'Localizar Assistência Técnica';
export const LOCATOR_DEFAULT_POSITION: InfoAnchor = 'description';

const int = (min: number, max: number) => z.number().int().min(min).max(max);

/** Uma instância: aparência própria (seção da Página inicial) + fundo em largura total e espaço externo. */
export const productLocatorBlockSchema = z.object({
  section: homeSectionSchema.refine(s => s.type === 'service-locator', 'Seção inválida.'),
  full_bleed: z.boolean().optional(),
  spacing_top: int(0, 120).optional(),
  spacing_bottom: int(0, 120).optional(),
  home_model_version: z.literal(1).optional(),
});
export type ProductLocatorBlock = z.infer<typeof productLocatorBlockSchema>;

export const productLocatorSchema = productLocatorBlockSchema.extend({
  added: z.boolean(),
  position: z.enum(INFO_ANCHORS).optional(),
});
export type ProductLocatorConfig = z.infer<typeof productLocatorSchema>;

export const LOCATOR_SPACING = { top: 24, bottom: 8 } as const;

/** Nova instância com o visual inicial da seção da Página inicial (textos neutros, sem resultados inventados). */
export function createLocatorBlock(id: string = LOCATOR_SECTION_ID, source?: import('./home-sections').HomeSection): ProductLocatorBlock {
  return { section: source ? { ...structuredClone(source), id } : createHomeSection('service-locator', id), full_bleed: false, spacing_top: LOCATOR_SPACING.top, spacing_bottom: LOCATOR_SPACING.bottom, ...(source ? { home_model_version: 1 as const } : {}) };
}
export function createProductLocator(source?: import('./home-sections').HomeSection): ProductLocatorConfig {
  return { ...createLocatorBlock(LOCATOR_SECTION_ID, source), added: true, position: LOCATOR_DEFAULT_POSITION };
}

/** Só aparece quando o lojista adicionou e deixou a seção ligada. */
export function productLocatorActive(cfg: ProductLocatorConfig | undefined | null): boolean {
  return !!cfg?.added && cfg.section?.type === 'service-locator' && cfg.section.enabled;
}
export function locatorPosition(cfg: ProductLocatorConfig | undefined | null): InfoAnchor {
  return cfg?.position ?? LOCATOR_DEFAULT_POSITION;
}
export function locatorSpacing(block: Pick<ProductLocatorBlock, 'spacing_top' | 'spacing_bottom'>): { top: number; bottom: number } {
  return { top: block.spacing_top ?? LOCATOR_SPACING.top, bottom: block.spacing_bottom ?? LOCATOR_SPACING.bottom };
}

/**
 * Ordem da barra lateral: blocos fixos + Informações e Garantias + Localizar Assistência Técnica.
 * No mesmo ponto, Informações e Garantias vem antes (mesma ordem em que a loja mostra).
 */
export function productSectionOrderWithLocator(baseIds: string[], info: ProductInfoConfig | undefined, locator: ProductLocatorConfig | undefined): string[] {
  const ids = productSectionOrder(baseIds.filter(id => id !== LOCATOR_SECTION_ID), info);
  if (!locator?.added) return ids;
  let at = ids.indexOf(locatorPosition(locator));
  if (at < 0) at = ids.length - 1;
  if (ids[at + 1] === INFO_SECTION_ID) at += 1;
  ids.splice(at + 1, 0, LOCATOR_SECTION_ID);
  return ids;
}
/** Depois de arrastar: a posição é o bloco fixo imediatamente acima. */
export function locatorAnchorFromOrder(order: string[]): InfoAnchor {
  const index = order.indexOf(LOCATOR_SECTION_ID);
  for (let i = index - 1; i >= 0; i--) {
    const id = order[i] as InfoAnchor;
    if ((INFO_ANCHORS as readonly string[]).includes(id)) return id;
  }
  return INFO_ANCHORS[0];
}
export function moveLocatorAnchor(position: InfoAnchor, offset: -1 | 1): InfoAnchor {
  const i = INFO_ANCHORS.indexOf(position) + offset;
  return INFO_ANCHORS[Math.max(0, Math.min(INFO_ANCHORS.length - 1, i))] as InfoAnchor;
}
