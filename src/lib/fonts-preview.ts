import type { DescriptionBlock, Media } from '@/lib/product-types';

/** Dados lidos do catálogo para a prévia da Central de Fontes (somente leitura, nada é inventado). */
export type FontsPreviewProduct = {
  id: string; slug: string; name: string; title: string; subtitle: string | null; active: boolean;
  price: number; previous_price: number; media: Media[]; description: DescriptionBlock[];
  catalog?: { description_html?: string | null } | null;
};

export function previewName(p: Pick<FontsPreviewProduct, 'name' | 'title'>): string { return p.title || p.name; }
export function previewImage(p: Pick<FontsPreviewProduct, 'media'>): string | null { return p.media?.find(m => m.type === 'image' && m.url)?.url ?? null; }
/** Preço comparado só aparece quando o catálogo tem um valor maior que o preço atual. */
export function previewComparePrice(p: Pick<FontsPreviewProduct, 'price' | 'previous_price'>): number | null { return p.previous_price > p.price ? p.previous_price : null; }

const ENTITIES: Record<string, string> = { '&nbsp;': ' ', '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" };
function plain(html: string): string {
  return html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&amp;|&lt;|&gt;|&quot;|&#39;/g, e => ENTITIES[e] ?? e).replace(/\s+/g, ' ').trim();
}
function clip(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max), space = cut.lastIndexOf(' ');
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).trimEnd()}…`;
}
/** Resumo real: 1º parágrafo da descrição; senão o texto da descrição rica do catálogo; senão vazio. */
export function previewSummary(p: Pick<FontsPreviewProduct, 'description' | 'catalog'>, max = 220): string {
  const paragraph = (p.description ?? []).find((b): b is Extract<DescriptionBlock, { type: 'paragraph' }> => b.type === 'paragraph' && !!b.text?.trim());
  const text = paragraph ? plain(paragraph.text) : plain(p.catalog?.description_html ?? '');
  return text ? clip(text, max) : '';
}
/** Produto inicial: Praxis Petit quando existir; senão o primeiro ativo; senão o primeiro. */
export function defaultPreviewProduct<T extends Pick<FontsPreviewProduct, 'id' | 'name' | 'title' | 'slug' | 'active'>>(products: T[]): T | undefined {
  return products.find(p => /praxis/i.test(`${p.slug} ${p.name} ${p.title}`) && p.active) ?? products.find(p => p.active) ?? products[0];
}
