import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ProductPages } from './product-custom-page';
import { LLP20_RETIRED_BENEFITS_ID, LLP20_TARGET } from './llp20-product-page';

const fixtures = vi.hoisted(() => ({ store: {} as Record<string, unknown> }));
vi.mock('@tanstack/react-start', () => ({ createServerFn: () => {
  const builder = { inputValidator: () => builder, handler: (handler: unknown) => handler };
  return builder;
} }));
vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({ from: (table: string) => {
  const query = {
    select: () => query, eq: () => query, limit: () => query, order: () => query,
    maybeSingle: async () => ({ data: table === 'products' ? { store_id: fixtures.store['id'] } : fixtures.store, error: null }),
    then: (resolve: (value: unknown) => unknown) => resolve({ data: table === 'store_pages' ? [] : null, error: null }),
  };
  return query;
} }) }));
import { getStoreSettings } from './store.functions';
type PublicHandler = (args: { data: { productSlug: string } }) => Promise<{ home?: { product_pages?: ProductPages } }>;

beforeEach(() => {
  fixtures.store = {
    id: LLP20_TARGET.storeId,
    home: { product_pages: { [LLP20_TARGET.productId]: { mode: 'custom', sections: [
      { id: 'llp20-beneficios', type: 'benefits', anchor: 'description_start', title: 'Benefícios aprovados' },
      { id: LLP20_RETIRED_BENEFITS_ID, type: 'benefits', anchor: 'description_start', title: 'Benefícios', items: [{ id: 'example', title: 'asASadsad' }] },
    ] } } },
  };
});

describe('leitura pública de conteúdo removido', () => {
  it('omits the retired block from the public store payload even before old snapshots are republished', async () => {
    const result = await (getStoreSettings as unknown as PublicHandler)({ data: { productSlug: LLP20_TARGET.slug } });
    expect(result.home?.product_pages?.[LLP20_TARGET.productId]?.sections.map(s => s.id)).toEqual(['llp20-beneficios']);
    expect(JSON.stringify(result)).not.toContain('asASadsad');
    expect(JSON.stringify(fixtures.store)).toContain('asASadsad');
  });

  it('keeps other stores content unchanged', async () => {
    fixtures.store['id'] = 'outra-loja';
    const result = await (getStoreSettings as unknown as PublicHandler)({ data: { productSlug: LLP20_TARGET.slug } });
    expect(result.home?.product_pages?.[LLP20_TARGET.productId]?.sections).toHaveLength(2);
  });
});
