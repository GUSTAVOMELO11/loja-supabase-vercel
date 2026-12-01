import type { ComponentType } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
const state = vi.hoisted(() => ({
  store: { id: 'selected-store', slug: 'loja-escolhida', name: 'Minha loja', home: undefined as object | undefined },
  products: [{ id: 'existing-product', title: 'Produto cadastrado' }],
  readStore: vi.fn(), readProducts: vi.fn(),
}));
vi.mock('@tanstack/react-router', () => ({
  createFileRoute: () => (options: unknown) => ({ options, useLoaderData: () => ({ store: state.store, products: state.products }) }),
  redirect: (options: object) => ({ ...options, redirect: true }),
  notFound: () => new Error('Store not found'),
}));
vi.mock('./store.functions', () => ({ getStoreSettings: state.readStore, listActiveProducts: state.readProducts }));
vi.mock('@/components/sn/SnHome', () => ({ SnHome: ({ store, products }: { store: { id: string; name: string }; products: Array<{ title: string }> }) => <main data-testid="current-home" data-store-id={store.id}>{store.name}{products.map(p => <p key={p.title}>{p.title}</p>)}</main> }));
import { Route as NamedRoute } from '../routes/loja.$slug';
import { Route as AliasRoute } from '../routes/loja.index';
const named = (NamedRoute as unknown as { options: { component: ComponentType; loader: (ctx: { params: { slug: string } }) => Promise<unknown>; beforeLoad: (ctx: { location: { href: string } }) => unknown } }).options;
const alias = (AliasRoute as unknown as { options: { beforeLoad: (ctx: { location: { href: string } }) => unknown } }).options;

beforeEach(() => {
  vi.clearAllMocks();
  state.store.home = undefined;
  state.readStore.mockResolvedValue(state.store);
  state.readProducts.mockResolvedValue(state.products);
});
describe('every store uses the current storefront', () => {
  it.each([undefined, {}, { sections: [] }, { sections: [{ id: 'banner' }] }])('keeps the current design when home settings are %j', home => {
    state.store.home = home;
    const Home = named.component;
    render(<Home />);
    expect(screen.getByTestId('current-home')).toHaveAttribute('data-store-id', 'selected-store');
    expect(screen.getByText('Produto cadastrado')).toBeVisible();
    expect(screen.queryByRole('tablist')).toBeNull();
  });
  it('retains the existing catalog and the selected store scope', async () => {
    await named.loader({ params: { slug: 'loja-escolhida' } });
    expect(state.readStore).toHaveBeenCalledWith({ data: { slug: 'loja-escolhida', storefrontOnly: true } });
    expect(state.readProducts).toHaveBeenCalledWith({ data: { storeId: 'selected-store' } });
    state.readStore.mockResolvedValueOnce(null);
    await expect(named.loader({ params: { slug: 'missing' } })).rejects.toThrow('Store not found');
  });
  it('redirects old root addresses on Vercel without looping or dropping campaign parameters', () => {
    expect(() => alias.beforeLoad({ location: { href: 'https://loja-supabase-vercel.vercel.app/loja/?utm_source=ad#catalogo' } })).toThrow(expect.objectContaining({ href: '/?utm_source=ad#catalogo', statusCode: 308 }));
    expect(() => named.beforeLoad({ location: { href: 'https://loja-supabase-vercel.vercel.app/loja/nova-loja?utm_source=ad' } })).toThrow(expect.objectContaining({ href: '/?utm_source=ad', statusCode: 308 }));
    expect(() => named.beforeLoad({ location: { href: 'https://loja-supabase-vercel.vercel.app/loja/praxy?utm_source=ad' } })).toThrow(expect.objectContaining({ href: '/?utm_source=ad', statusCode: 308 }));
    expect(() => named.beforeLoad({ location: { href: 'https://loja-supabase-vercel.vercel.app/loja/loja-escolhida' } })).not.toThrow();
  });
});
