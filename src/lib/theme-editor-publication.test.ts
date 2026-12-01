import { beforeEach, describe, expect, it, vi } from 'vitest';
const fixtures = vi.hoisted(() => ({ products: [] as Array<{ id: string; store_id: string }>, writes: vi.fn(), versions: vi.fn(), error: null as unknown, currentHome: {} as Record<string, unknown>, validator: null as ((input: unknown) => unknown) | null }));
vi.mock('@tanstack/react-start', () => ({ createServerFn: () => {
  const builder = { middleware: () => builder, inputValidator: (validator: (input: unknown) => unknown) => { fixtures.validator = validator; return builder; }, handler: (handler: unknown) => handler };
  return builder;
} }));
vi.mock('@/lib/admin-auth-middleware', () => ({ requireAdminAuth: {} }));
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: { from: (table: string) => {
  const result = () => ({ data: table === 'products' ? fixtures.products : { checkout: { model: 'live' }, header: {}, home: fixtures.currentHome }, error: table === 'products' ? fixtures.error : null });
  const query = {
    select: () => query, eq: () => query, in: () => query,
    single: async () => result(),
    insert: (value: unknown) => { fixtures.versions(value); return query; },
    update: (value: unknown) => { fixtures.writes(value); return query; },
    then: (resolve: (value: unknown) => unknown) => resolve(result()),
  };
  return query;
} } }));
import { publishEditorTheme } from './theme-editor.functions';
import { createHomeSection } from './home-sections';
import { createCustomSection } from './product-custom-page';
import { DEFAULT_ASSISTANCE_FLOW } from './service-locator';
import { createDefaultFooter } from './store-footer';
type Handler = (args: { data: unknown; context: unknown }) => Promise<unknown>;
const context = { userId: 'admin', supabase: { rpc: vi.fn().mockResolvedValue({ data: true }), from: () => ({select:()=>({eq:async()=>({data:[],error:null})})}) } };
const input = () => ({ store_id: 'nova-loja', label: 'test', snapshot: { home: { collections: [{ id: 'c1', title: 'Cozinha', product_ids: ['a', 'deleted'] }] } } });
beforeEach(() => { vi.clearAllMocks(); fixtures.products = [{ id: 'a', store_id: 'nova-loja' }]; fixtures.error = null; fixtures.currentHome = {}; });
describe('Publicação com rascunho antigo de coleções', () => {
  it('prevents an already-open old client from replacing a server-imported header and footer', async () => {
    const footer=createDefaultFooter({logo_url:'/branding/vivelar/footer-logo.webp'});
    fixtures.currentHome={branding_revision:'imported-v1',footer,marquee_items:['Published message']};
    const data={...input(),snapshot:{header:{show_menu:false},home:{marquee_items:['My unpublished message']}}};
    await (publishEditorTheme as unknown as Handler)({data,context});
    expect(fixtures.writes.mock.lastCall?.[0]).toMatchObject({header:{},home:{branding_revision:'imported-v1',footer,marquee_items:['My unpublished message']}});
    expect(fixtures.writes.mock.lastCall?.[0].checkout).toBeUndefined();
  });
  it('preserves the approved wine preset marker through the actual publication validator', () => {
    const value = fixtures.validator!({ store_id: '55c8c869-b2dd-4320-b9c7-89640f5ff8e1', label: 'Vinho e creme', snapshot: { home: { palette_version: 'florita-wine-cream-v1' } } });
    expect(value).toMatchObject({ snapshot: { home: { palette_version: 'florita-wine-cream-v1' } } });
  });
  it('retains the typography upgrade marker and later size choices through publication', () => {
    const typography = { source: 'custom', scale_version: 1, body: { font: 'poppins', size: 16 }, price: { font: 'poppins', size: 22 } };
    const value = fixtures.validator!({ store_id: '55c8c869-b2dd-4320-b9c7-89640f5ff8e1', label: 'Tipografia', snapshot: { home: { typography } } });
    expect(value).toMatchObject({ snapshot: { home: { typography } } });
  });
  it('accepts independent icon names in the actual publication validator', () => {
    const collection = { id: 'c1', title: 'Cozinha', enabled: true, product_ids: ['11111111-1111-4111-8111-111111111111'], slug: 'cozinha', icon_label: 'Para sua casa', link_collection_id: 'c2' };
    const data = { store_id: 'eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8', label: 'Nomes dos ícones', snapshot: { home: { collections: [collection] } } };
    expect(fixtures.validator?.(data)).toMatchObject({ snapshot: { home: { collections: [collection] } } });
  });
  it('keeps the editable card finish and its one-time marker in publication without saving versions', async () => {
    const section = { ...createHomeSection('featured-collection', 'cards'), card_model: 'model4' as const, card_style: { finish: 'standard' as const, finish_version: 1 as const, badge_format: 'arrow' as const, badge_bg: '#80522f', button_radius: 0 } };
    const data = { store_id: 'eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8', snapshot: { home: { sections: [section] } } };
    await (publishEditorTheme as unknown as Handler)({ data, context });
    expect(fixtures.writes.mock.lastCall?.[0].home.sections[0].card_style).toEqual(section.card_style);
    expect(fixtures.versions).not.toHaveBeenCalled();
  });
  it('validates and publishes editable card-failure copy without changing payment activation', async () => {
    const card_decline = { title: 'Pagamento não concluído', message: 'Mensagem do lojista.\nVocê pode escolher Pix.', pix_label: 'Ver opção Pix', retry_label: 'Tentar novamente' };
    const data = { store_id: 'eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8', label: 'Aviso de cartão', snapshot: { home: { new_checkout: { card_decline, payment: { initial_method: 'none' } } } } };
    const validated = fixtures.validator?.(data);
    expect(validated).toMatchObject({ snapshot: { home: { new_checkout: { card_decline } } } });
    await (publishEditorTheme as unknown as Handler)({ data: validated, context });
    expect(fixtures.writes.mock.lastCall?.[0].home.new_checkout.card_decline).toEqual(card_decline);
    expect(fixtures.writes.mock.lastCall?.[0].checkout).toBeUndefined();
  });
  it('publishes global collection filters and preserves their saved off state', async () => {
    const collection_filters = { enabled: false, title: 'Meu filtro', show_sort: true, show_price: false, default_sort: 'price-desc', button_label: 'Filtrar', background: '#fdfbf7', text: '#4a3b2b', border: '#e4d9bc', button_bg: '#b35309', button_text: '#ffffff', radius: 0, button_radius: 32 };
    const data = input();
    await (publishEditorTheme as unknown as Handler)({ data: { ...data, snapshot: { home: { ...data.snapshot.home, collection_filters } } }, context });
    expect(fixtures.writes.mock.lastCall?.[0].home.collection_filters).toEqual(collection_filters);
    expect(fixtures.versions).not.toHaveBeenCalled();
    expect(fixtures.writes.mock.lastCall?.[0].checkout).toBeUndefined();
  });
  it('publishes cart text and explicit off choices without changing checkout rules', async () => {
    const cart_drawer = { notice_enabled: true, notice_text: 'Sua mensagem no carrinho', notice_free_shipping_only: false, show_pix_offer: false, button_bg: '#e32636', button_radius: 0, continue_enabled: false, continue_radius: 24, continue_border_width: 0 };
    const gradient = { preset_version: 1, enabled: false, animated: true, speed: 7, thickness: 3, color1: '#8b7340', color2: '#eacb8d', color3: '#b35309', direction: 'rtl' };
    const header = { premium: { surface: 'luminous', luminous_icon_color: '#b35309', luminous_tint_logo: false }, gradient_line: gradient };
    const checkoutHeader = { visual_finish: 'luminous', luminous_tint_logo: false, luminous_security_icon_color: '#b35309', luminous_security_text_color: '#4a3b2b', gradient_line: { ...gradient, enabled: true, animated: false, speed: 12 } };
    const data = { ...input(), snapshot: { home: { cart_drawer, new_checkout: { header: checkoutHeader } }, header } };
    await (publishEditorTheme as unknown as Handler)({ data, context });
    expect(fixtures.writes.mock.lastCall?.[0].home.cart_drawer).toEqual(cart_drawer);
    expect(fixtures.writes.mock.lastCall?.[0].header.premium).toEqual(header.premium);
    expect(fixtures.writes.mock.lastCall?.[0].header.gradient_line).toEqual(gradient);
    expect(fixtures.writes.mock.lastCall?.[0].home.new_checkout.header).toEqual(checkoutHeader);
    expect(fixtures.versions).not.toHaveBeenCalled();
    expect(fixtures.writes.mock.lastCall?.[0].checkout).toBeUndefined();
  });
  it('preserves configured shipping when publishing an older theme snapshot without that field', async () => {
    fixtures.currentHome = { shipping: { name: 'Entrega da loja', price_cents: 1990, min_days: 3, max_days: 5 } };
    await (publishEditorTheme as unknown as Handler)({ data: input(), context });
    expect(fixtures.writes.mock.lastCall?.[0].home.shipping).toEqual(fixtures.currentHome['shipping']);
    expect(fixtures.versions).not.toHaveBeenCalled();
  });

  it('publishes the shipping settings explicitly edited in the checkout alongside the visual draft', async () => {
    const shipping = { name: 'Minha entrega', price_cents: 1290, min_days: 2, max_days: 4 };
    fixtures.currentHome = { shipping: { price_cents: 0 } };
    const data = { ...input(), snapshot: { home: { shipping, new_checkout: { shipping: { title: 'Entrega', description: 'Escolha sua entrega' } } } } };
    await (publishEditorTheme as unknown as Handler)({ data, context });
    expect(fixtures.writes.mock.lastCall?.[0].home.shipping).toEqual(shipping);
    expect(fixtures.writes.mock.lastCall?.[0].checkout).toBeUndefined();
  });
  it('salva a aparência sem o produto excluído e sem registrar versão', async () => {
    const data = input();
    const collection = { ...data.snapshot.home.collections[0]!, page_layout: 'carousel', page_size: 2, icon_label: 'Para sua cozinha' };
    await expect((publishEditorTheme as unknown as Handler)({ data: { ...data, snapshot: { home: { collections: [collection] } } }, context })).resolves.toEqual({ ok: true });
    expect(fixtures.writes).toHaveBeenCalledWith({ home: { collections: [{ id: 'c1', title: 'Cozinha', product_ids: ['a'], page_layout: 'carousel', page_size: 2, icon_label: 'Para sua cozinha' }] } });
    expect(fixtures.versions).not.toHaveBeenCalled();
  });
  it('não publica nem registra versão com produto existente de outra loja', async () => {
    fixtures.products.push({ id: 'deleted', store_id: 'dona' });
    await expect((publishEditorTheme as unknown as Handler)({ data: input(), context })).rejects.toThrow('Produto não encontrado nesta loja.');
    expect(fixtures.writes).not.toHaveBeenCalled();
    expect(fixtures.versions).not.toHaveBeenCalled();
  });
  it('não confunde uma falha de consulta com produto excluído', async () => {
    fixtures.error = { message: 'unavailable' };
    await expect((publishEditorTheme as unknown as Handler)({ data: input(), context })).rejects.toThrow('Não foi possível verificar os produtos das coleções.');
    expect(fixtures.writes).not.toHaveBeenCalled();
  });
});

describe('publicação de rascunhos antigos da lava-louça', () => {
  it('upgrades legacy Petit assistance before saving the publication, then preserves edits', async () => {
    const storeId='eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8', productId='ed92e59e-5e48-439f-b366-3a580cab81d1';
    fixtures.products=[{id:productId,store_id:storeId}];
    const source=createHomeSection('service-locator','home-help');
    source.section_bg='#f5f5f7';source.locator!.assistance={...DEFAULT_ASSISTANCE_FLOW,enabled:true};
    const block=createCustomSection('service_locator');
    const data={store_id:storeId,snapshot:{home:{sections:[source],product_pages:{[productId]:{mode:'custom',sections:[block]}}}}};
    await (publishEditorTheme as unknown as Handler)({data,context});
    const saved=fixtures.writes.mock.lastCall?.[0].home;
    const locator=saved.product_pages[productId].sections[0].locator;
    expect(locator.home_model_version).toBe(1);
    expect(locator.section).toEqual({...source,id:block.locator!.section.id});
    expect(fixtures.versions).not.toHaveBeenCalled();
    locator.section.title='Suporte exclusivo do produto';
    await (publishEditorTheme as unknown as Handler)({data:{store_id:storeId,snapshot:{home:saved}},context});
    expect(fixtures.writes.mock.lastCall?.[0].home.product_pages[productId].sections[0].locator.section.title).toBe('Suporte exclusivo do produto');
  });
  it('does not restore the removed Petit reviews and saves the edited section order exactly', async () => {
    const storeId = 'eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8';
    const productId = 'ed92e59e-5e48-439f-b366-3a580cab81d1';
    fixtures.products = [{ id: productId, store_id: storeId }];
    const removed = { id: '4ca547a0-6e1a-4af8-8102-57ff3e27d611', type: 'reviews', anchor: 'description_start', title: 'AVALIAÇÕES DE CLIENTES', items: [] };
    const first = { id: 'first', type: 'highlight', anchor: 'description_start', title: 'Título editado' };
    const hidden = { ...first, id: 'hidden', hidden: true };
    const page = { mode: 'custom', starter_id: 'praxis-petit-landing-v1', sections: [hidden, first, removed] };
    const data = { store_id: storeId, snapshot: { home: { product_pages: { [productId]: page } } } };
    await (publishEditorTheme as unknown as Handler)({ data, context });
    const saved = fixtures.writes.mock.lastCall?.[0].home.product_pages[productId];
    expect(saved.sections).toEqual([hidden, first]);
    expect(saved.starter_id).toBe(page.starter_id);
    expect(fixtures.versions).not.toHaveBeenCalled();
  });

  it('does not put the removed test benefit block back into the saved store', async () => {
    const storeId = 'eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8';
    const productId = 'da81a655-c3f6-4270-a52a-5ea8c1bfc41a';
    fixtures.products = [{ id: productId, store_id: storeId }];
    const block = { id: '4ad4115a-4f45-4b65-9c51-5dcc26827594', type: 'benefits', anchor: 'description_start', title: 'Benefícios', items: [{ id: 'example', title: 'asASadsad' }] };
    const approved = { ...block, id: 'llp20-beneficios', title: 'Benefícios reais' };
    const data = { store_id: storeId, snapshot: { home: { product_pages: { [productId]: { mode: 'custom', sections: [approved, block] } } } } };
    await expect((publishEditorTheme as unknown as Handler)({ data, context })).resolves.toEqual({ ok: true });
    const saved = fixtures.writes.mock.lastCall?.[0].home.product_pages[productId];
    expect(saved.sections.map((s: { id: string }) => s.id)).toEqual(['llp20-beneficios']);
    expect(fixtures.versions).not.toHaveBeenCalled();
  });
});
