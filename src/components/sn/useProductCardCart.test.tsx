import { act, renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
const state = vi.hoisted(() => ({ product: vi.fn(), store: vi.fn(), add: vi.fn(), navigate: vi.fn(), error: vi.fn() }));
vi.mock('@/lib/store.functions', () => ({ getCheckoutProduct: state.product, getStoreSettings: state.store }));
vi.mock('@/lib/side-cart', () => ({ addToCartDirect: state.add }));
vi.mock('@tanstack/react-router', () => ({ useNavigate: () => state.navigate }));
vi.mock('sonner', () => ({ toast: { error: state.error } }));
import { useProductCardCart } from './useProductCardCart';
const product = { id: 'p', slug: 'produto-atual', variants: [] };
const store = { id: 'loja-atual' };
beforeEach(() => { vi.clearAllMocks(); state.product.mockResolvedValue(product); state.store.mockResolvedValue(store); state.add.mockReturnValue(true); });
function mount(preview = false) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return renderHook(() => useProductCardCart(product.slug, preview), { wrapper: ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider> });
}
describe('storefront card cart actions', () => {
  it('loads only purchase data and adds the actual product to its owning store', async () => {
    const hook = mount();
    await act(() => hook.result.current.addToCart());
    expect(state.product).toHaveBeenCalledWith({ data: { slug: product.slug } });
    expect(state.store).toHaveBeenCalledWith({ data: { productSlug: product.slug, checkoutOnly: true } });
    expect(state.add).toHaveBeenCalledWith(product, store, 1, {});
    expect(state.navigate).not.toHaveBeenCalled();
  });
  it('opens the actual product page for required options without adding an incomplete choice', async () => {
    state.product.mockResolvedValue({ ...product, variants: [{ name: 'cor', options: [{ value: 'branco' }] }] });
    const hook = mount(); await act(() => hook.result.current.addToCart());
    expect(state.navigate).toHaveBeenCalledWith({ to: '/produto/$slug', params: { slug: product.slug } });
    expect(state.add).not.toHaveBeenCalled();
  });
  it.each(['product', 'store'])('does not add or navigate when the %s lookup is missing', async missing => {
    if (missing === 'product') state.product.mockResolvedValue(null);
    else state.store.mockResolvedValue(null);
    const hook = mount(); await act(() => hook.result.current.addToCart());
    expect(state.add).not.toHaveBeenCalled(); expect(state.navigate).not.toHaveBeenCalled(); expect(state.error).toHaveBeenCalledOnce();
  });
  it('keeps editor previews inert', async () => {
    const hook = mount(true); await act(() => hook.result.current.addToCart());
    expect(state.product).not.toHaveBeenCalled(); expect(state.store).not.toHaveBeenCalled(); expect(state.add).not.toHaveBeenCalled();
  });
});
