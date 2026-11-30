import type { Product } from './product-types';
import { MAX_SECTIONS, type CustomSection, type CustomStyle, type ProductCustomPage, type ProductPages } from './product-custom-page';
import { stableMediaUrl } from './media-url';
import { removeRetiredProductPage } from './product-retired-sections';
export { removeRetiredProductSections } from './product-retired-sections';

/** Conteúdo aprovado para este cadastro, nunca um modelo global da loja. */
export const LLP20_TARGET = {
  storeId: 'eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8',
  productId: 'da81a655-c3f6-4270-a52a-5ea8c1bfc41a',
  slug: 'lava-loucas-llp-2-0-portatil-semiautomatica',
} as const;

export const LLP20_STARTER_ID = 'praxis-llp20-v1';
/** Bloco de testes removido a pedido do lojista; distinto dos benefícios aprovados. */
export const LLP20_RETIRED_BENEFITS_ID = '4ad4115a-4f45-4b65-9c51-5dcc26827594';

function removeRetiredLlp20Section(page: ProductCustomPage, storeId: string, productId: string): ProductCustomPage {
  return removeRetiredProductPage(page, storeId, productId);
}

function isTarget(storeId: string, product: PageProduct): boolean {
  return storeId === LLP20_TARGET.storeId && product.id === LLP20_TARGET.productId && product.slug === LLP20_TARGET.slug;
}

type PageProduct = Pick<Product, 'id' | 'slug' | 'media'>;
const style: Partial<CustomStyle> = {
  font: 'body', title_color: '#652541', accent_color: '#652541', text_color: '#39353b',
  title_size: 26, text_size: 16, align: 'left', radius: 16, padding: 0,
  spacing_top: 24, spacing_bottom: 24, max_width: 1040,
};

/**
 * Padrão inicial entregue no código: aparece sem uma gravação administrativa automática.
 * A primeira edição usa home.product_pages como todas as outras seções. Até uma
 * página vazia/desativada salva tem prioridade: exclusões nunca são desfeitas.
 */
export function resolveLlp20ProductPage(
  pages: ProductPages | undefined | null, storeId: string, product: PageProduct,
): ProductCustomPage | null {
  if (pages && Object.hasOwn(pages, product.id)) {
    const saved = pages[product.id] ?? null;
    return saved && isTarget(storeId, product) ? moveApprovedSectionsIntoDetails(removeRetiredLlp20Section(saved, storeId, product.id)) : saved;
  }
  if (!isTarget(storeId, product)) return null;

  const images = product.media.filter(m => m.type === 'image' && m.url).map(m => stableMediaUrl(m.url));
  const section = (id: string, type: CustomSection['type'], content: Partial<CustomSection>): CustomSection => ({
    id: `llp20-${id}`, type, anchor: 'description_start', style: { ...style }, ...content,
  });
  return {
    mode: 'custom', starter_id: LLP20_STARTER_ID, block_gap: 8,
    sections: [
      section('apresentacao', 'highlight', {
        title: 'Menos louça na pia. Mais tempo para você.',
        text: 'Conheça a Lava-Louças Portátil Praxis LLP 2.0: uma opção compacta para facilitar os cuidados com a louça e deixar sua rotina mais prática.',
        layout: 'text_top',
      }),
      section('praticidade', 'image_text', {
        title: 'Sua cozinha merece mais praticidade',
        text: 'Depois de preparar uma refeição, lavar a louça pode ser a última coisa que você quer fazer. A Praxis LLP 2.0 ajuda nessa tarefa para você aproveitar melhor seu tempo.',
        image: images[0] ?? '', layout: 'left', ratio: 'auto',
      }),
      section('beneficios', 'benefits', {
        title: '', layout: 'cards', columns: 3, gap: 16, icon_size: 32,
        icon_color: '#652541', icon_bg: '', card_bg: '#f8eff3', card_border: '#f0dfe7', item_title_size: 19,
        items: [
          { id: 'llp20-compacto', icon: 'compact', title: 'Formato compacto', text: 'Uma alternativa para quem precisa aproveitar melhor o espaço na cozinha.' },
          { id: 'llp20-rotina', icon: 'sparkles', title: 'Praticidade no dia a dia', text: 'Facilite os cuidados com a louça depois das refeições.' },
          { id: 'llp20-tempo', icon: 'clock', title: 'Mais tempo para você', text: 'Deixe sua rotina mais prática e aproveite melhor os momentos em casa.' },
        ],
      }),
      section('detalhes', 'image_text', {
        title: 'Veja como funciona na prática',
        text: 'Conheça os detalhes da Praxis LLP 2.0 e veja como ela pode fazer parte da sua rotina.',
        image: images[1] ?? '', layout: 'right', ratio: 'auto',
      }),
      section('caracteristicas', 'highlight', {
        title: 'Ela combina com a sua cozinha?',
        text: 'Antes de escolher, confira as características do produto e o espaço disponível para acomodá-lo.',
        layout: 'text_top',
      }),
      // A descrição original continua abaixo de todo o conteúdo aprovado.
      section('faq', 'faq', { title: 'Perguntas frequentes', items: [], card_bg: '#ffffff', card_border: '#ebdfe5' }),
      section('fechamento', 'highlight', {
        title: 'Mais praticidade para sua rotina.',
        text: 'Confira as características da Praxis LLP 2.0 e escolha a opção adequada para sua casa.', layout: 'text_top',
      }),
    ],
  };
}


/**
 * Incorpora a entrega no rascunho do editor uma vez, inclusive quando existe uma
 * página antiga. Não publica nem modifica o cadastro/descrição do produto.
 * Páginas desativadas/vazias e conteúdo já importado mantêm as escolhas do lojista.
 */
export function prepareLlp20EditorPage(
  pages: ProductPages | undefined | null, storeId: string, product: PageProduct,
): ProductCustomPage | null {
  if (!isTarget(storeId, product)) return null;
  const saved = pages?.[product.id];
  if (saved) {
    const moved = moveApprovedSectionsIntoDetails(removeRetiredLlp20Section(saved, storeId, product.id));
    if (moved !== saved) return moved;
  }
  if (saved && (saved.starter_id || saved.sections.some(s => s.id.startsWith('llp20-')) || saved.mode !== 'custom' || !saved.sections.length)) return null;
  const starter = resolveLlp20ProductPage(undefined, storeId, product)!;
  if (!saved) return starter;
  // Nunca descarta seções para caber no limite do editor/publicação.
  if (saved.sections.length + starter.sections.length > MAX_SECTIONS) return null;
  return { ...starter, ...saved, starter_id: LLP20_STARTER_ID, sections: [...starter.sections, ...saved.sections] };
}


/** Migra só as posições antigas da entrega aprovada, preservando textos, ordem e visibilidade. */
function moveApprovedSectionsIntoDetails(page: ProductCustomPage): ProductCustomPage {
  const approved = new Set(['llp20-apresentacao', 'llp20-praticidade', 'llp20-beneficios', 'llp20-detalhes', 'llp20-caracteristicas', 'llp20-faq', 'llp20-fechamento']);
  let changed = false;
  const sections = page.sections.map(s => {
    if (!approved.has(s.id) || (s.anchor !== 'before_description' && s.anchor !== 'after_description')) return s;
    changed = true;
    return { ...s, anchor: 'description_start' as const };
  });
  return changed ? { ...page, sections } : page;
}
