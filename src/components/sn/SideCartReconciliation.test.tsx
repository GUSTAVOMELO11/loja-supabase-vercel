import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { emptyDraft, type CheckoutDraft } from '@/lib/checkout-store';
import type { Product, StoreSettings } from '@/lib/product-types';
const state = vi.hoisted(() => ({ draft: null as CheckoutDraft | null, latest: null as CheckoutDraft | null, items: [] as CheckoutDraft['items'], products: [] as Product[], loaded: true, error: false, write: vi.fn() }));
vi.mock('@tanstack/react-router', () => ({ useNavigate: () => vi.fn() }));
vi.mock('@/lib/checkout-store', async original => ({ ...await original<object>(), useCheckoutDraft: () => ({ draft: state.draft, ready: true }), readDraft: () => state.latest, writeDraft: state.write }));
vi.mock('@/lib/use-cart-catalog', () => ({ useCartCatalog: () => ({ items: state.items, products: state.products, loading: false, loaded: state.loaded, error: state.error, refetch: vi.fn() }) }));
vi.mock('@/lib/meta-pixel', () => ({ trackInitiateCheckout: vi.fn() }));
vi.mock('sonner', () => ({ toast: vi.fn() }));
import { SideCart } from './SideCart';
const store = { id: 'current-store', name: 'Florena', home: {} } as StoreSettings;
const product = { id: 'current-product', slug: 'produto-atual', name: 'Produto atual', price: 97, previous_price: 0, stock: 13, variants: [], variant_combos: [], media: [], sections: {} } as unknown as Product;
beforeEach(() => {
  vi.clearAllMocks();
  state.items = [{ slug: 'produto-antigo', quantity: 1, variant: {} }, { slug: product.slug, quantity: 2, variant: {} }];
  state.draft = { ...emptyDraft, store_id: store.id, slug: 'produto-antigo', items: state.items, customer: { ...emptyDraft.customer, name: 'Cliente de teste' } };
  state.latest = state.draft;
  state.products = [product]; state.loaded = true; state.error = false;
});
describe('stale cart catalog references', () => {
  it('drops only deleted items after a store-scoped catalog read and preserves the customer draft', () => {
    render(<SideCart store={store} config={undefined} open onClose={vi.fn()} />);
    expect(state.write).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Remover itens indisponíveis' }));
    expect(state.write).toHaveBeenCalledOnce();
    expect(state.write.mock.calls[0]?.[0]).toMatchObject({ store_id: store.id, slug: product.slug, items: [{ slug: product.slug, quantity: 2, variant: {} }], customer: { name: 'Cliente de teste' } });
  });
  it.each(['loading', 'error', 'foreign-store'])('does not change saved items during %s', reason => {
    if (reason === 'loading') state.loaded = false;
    if (reason === 'error') state.error = true;
    if (reason === 'foreign-store') state.draft!.store_id = 'another-store';
    render(<SideCart store={store} config={undefined} open onClose={vi.fn()} />);
    expect(screen.queryByRole('button', { name: 'Remover itens indisponíveis' })).not.toBeInTheDocument();
    expect(state.write).not.toHaveBeenCalled();
  });
  it('preserves customer edits and items added after the catalog request began', () => {
    state.latest = { ...state.draft!, customer: { ...emptyDraft.customer, name: 'Atualizado' }, items: [...state.items!, { slug: 'novo-item', quantity: 3, variant: {} }] };
    render(<SideCart store={store} config={undefined} open onClose={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Remover itens indisponíveis' }));
    expect(state.write.mock.calls[0]?.[0]).toMatchObject({ customer: { name: 'Atualizado' }, items: [{ slug: product.slug, quantity: 2, variant: {} }, { slug: 'novo-item', quantity: 3, variant: {} }] });
  });
});
