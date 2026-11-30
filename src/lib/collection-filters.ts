import { z } from 'zod';

const hex = z.string().regex(/^#[0-9a-f]{6}$/i);
export const COLLECTION_SORT_OPTIONS = [
  { value: 'collection', label: 'Ordem da coleção' },
  { value: 'recent', label: 'Mais recentes' },
  { value: 'price-asc', label: 'Menor preço' },
  { value: 'price-desc', label: 'Maior preço' },
  { value: 'name-asc', label: 'Nome: A a Z' },
  { value: 'name-desc', label: 'Nome: Z a A' },
] as const;
const sortSchema = z.enum(['collection', 'recent', 'price-asc', 'price-desc', 'name-asc', 'name-desc']);
export type CollectionSort = z.infer<typeof sortSchema>;
export const collectionFiltersSchema = z.object({
  enabled: z.boolean().optional(),
  title: z.string().max(80).optional(),
  show_sort: z.boolean().optional(),
  show_price: z.boolean().optional(),
  default_sort: sortSchema.optional(),
  button_label: z.string().max(40).optional(),
  background: hex.optional(), text: hex.optional(), border: hex.optional(),
  button_bg: hex.optional(), button_text: hex.optional(),
  radius: z.number().int().min(0).max(32).optional(),
  button_radius: z.number().int().min(0).max(32).optional(),
}).refine(c => c.enabled !== true || c.show_sort !== false || c.show_price !== false, 'Ative a ordenação ou a faixa de preço.');
export type CollectionFiltersConfig = z.infer<typeof collectionFiltersSchema>;

/** The requested store starts enabled; an explicit off always wins. */
export function resolveCollectionFilters(config?: CollectionFiltersConfig, storeId?: string) {
  const vivellar = storeId === 'eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8';
  return {
    enabled: config?.enabled ?? vivellar,
    title: config?.title?.trim() || 'Filtrar e ordenar',
    show_sort: config?.show_sort ?? true,
    show_price: config?.show_price ?? true,
    default_sort: config?.default_sort ?? 'collection',
    button_label: config?.button_label?.trim() || 'Aplicar filtros',
    background: config?.background ?? '#ffffff',
    text: config?.text ?? (vivellar ? '#4a3b2b' : ''),
    border: config?.border ?? (vivellar ? '#e4d9bc' : ''),
    button_bg: config?.button_bg ?? (vivellar ? '#b35309' : ''),
    button_text: config?.button_text ?? '#ffffff',
    radius: config?.radius ?? 16,
    button_radius: config?.button_radius ?? 32,
  };
}
export type AppliedCollectionFilters = { sort: CollectionSort; min: number | null; max: number | null };
export const initialCollectionFilters = (sort: CollectionSort): AppliedCollectionFilters => ({ sort, min: null, max: null });

/** Accept Brazilian currency typing and decimal points; return integer cents. */
export function collectionPriceCents(input: string): number | null {
  let value = input.trim().replace(/^R\$\s*/i, '').replace(/\s/g, '');
  if (!value) return null;
  if (/^(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d{1,2})?$/.test(value)) value = value.replace(/\./g, '').replace(',', '.');
  else if (!/^\d+(?:\.\d{1,2})?$/.test(value)) return NaN;
  const cents = Math.round(Number(value) * 100);
  return Number.isSafeInteger(cents) && cents >= 0 ? cents : NaN;
}

/** Filter the complete owning catalog before the caller takes its next batch. */
export function filterCollectionProducts<T extends { title: string; price: number; created_at?: string | null }>(products: T[], filters: AppliedCollectionFilters): T[] {
  const result = products.filter(product => {
    const price = Math.round(Number(product.price) * 100);
    return Number.isFinite(price) && (filters.min === null || price >= filters.min) && (filters.max === null || price <= filters.max);
  });
  const date = (product: T) => Date.parse(product.created_at ?? '') || 0;
  switch (filters.sort) {
    case 'price-asc': return result.sort((a, b) => Number(a.price) - Number(b.price));
    case 'price-desc': return result.sort((a, b) => Number(b.price) - Number(a.price));
    case 'name-asc': return result.sort((a, b) => a.title.localeCompare(b.title, 'pt-BR', { sensitivity: 'base', numeric: true }));
    case 'name-desc': return result.sort((a, b) => b.title.localeCompare(a.title, 'pt-BR', { sensitivity: 'base', numeric: true }));
    case 'recent': return result.sort((a, b) => date(b) - date(a));
    default: return result;
  }
}
