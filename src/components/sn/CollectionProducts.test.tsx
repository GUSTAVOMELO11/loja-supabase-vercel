import { fireEvent, render, screen, cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CollectionProducts } from './CollectionProducts';
import { createHomeSection } from '@/lib/home-sections';
import type { HomeCollection, StoreSettings } from '@/lib/product-types';
import type { HomeProduct } from './SnHome';

vi.mock('embla-carousel-react', () => ({ default: () => [null, null] }));
vi.mock('@tanstack/react-router', () => ({ Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a> }));
vi.mock('./CompleteProductCard', () => ({ CompleteProductCard: ({ product }: { product: HomeProduct }) => <article data-testid="product">{product.title}</article> }));
afterEach(cleanup);
const products = Array.from({ length: 8 }, (_, i) => ({ id: `p${i}`, slug: `product-${i}`, title: `Produto ${i}`, price: (8 - i) * 10, previous_price: 200, media: [] }));
const collection: HomeCollection = { id: 'c', title: 'Minha coleção', enabled: true, product_ids: products.map(p => p.id), page_size: 2 };
function store(): StoreSettings { return { id: 'store', slug: 'store', name: 'Minha loja', home: { collections: [collection], collection_filters: { enabled: true }, sections: [{ ...createHomeSection('featured-collection', 'source'), collection_id: 'c' }] } } as StoreSettings; }
const desktopTitles = (container: HTMLElement) => Array.from(container.querySelectorAll('.md\\:block [data-testid="product"]')).map(el => el.textContent);

describe('collection filters with progressive loading', () => {
  it('filters and sorts the whole owning catalog before batching, preserves order on More and clears to the first batch', () => {
    const { container } = render(<CollectionProducts store={store()} collection={collection} products={[...products, { ...products[0]!, id: 'foreign', title: 'Outro produto', price: 1 }]} preview />);
    expect(desktopTitles(container)).toEqual(['Produto 0', 'Produto 1']);
    fireEvent.change(screen.getByLabelText('Ordenar por'), { target: { value: 'price-asc' } });
    fireEvent.change(screen.getByLabelText('Preço máximo'), { target: { value: '40,00' } });
    expect(desktopTitles(container)).toEqual(['Produto 0', 'Produto 1']);
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar filtros' }));
    expect(desktopTitles(container)).toEqual(['Produto 7', 'Produto 6']);
    expect(screen.getByText('4 produtos encontrados')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ver mais' }));
    expect(desktopTitles(container)).toEqual(['Produto 7', 'Produto 6', 'Produto 5', 'Produto 4']);
    expect(screen.queryByRole('button', { name: 'Ver mais' })).toBeNull();
    expect(screen.queryByText('Outro produto')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Limpar filtros' }));
    expect(desktopTitles(container)).toEqual(['Produto 0', 'Produto 1']);
    expect(screen.getByText('8 produtos encontrados')).toBeInTheDocument();
  });
  it('rejects reversed or invalid bounds without losing results and preserves the form for zero results', () => {
    render(<CollectionProducts store={store()} collection={collection} products={products} preview />);
    fireEvent.change(screen.getByLabelText('Preço mínimo'), { target: { value: '100' } });
    fireEvent.change(screen.getByLabelText('Preço máximo'), { target: { value: '10' } });
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar filtros' }));
    expect(screen.getByRole('alert')).toHaveTextContent('máximo');
    expect(screen.getByText('8 produtos encontrados')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Preço máximo'), { target: { value: 'abc' } });
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar filtros' }));
    expect(screen.getByRole('alert')).toHaveTextContent('válidos');
    fireEvent.change(screen.getByLabelText('Preço máximo'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar filtros' }));
    expect(screen.getByText('0 produtos encontrados')).toBeInTheDocument();
    expect(screen.getByText(/Nenhum produto encontrado/)).toBeInTheDocument();
    expect(screen.getByRole('form', { name: 'Filtrar e ordenar' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ver mais' })).toBeNull();
  });
  it('resets customer filters on collection navigation and obeys a global explicit off', () => {
    const s = store();
    const { rerender } = render(<CollectionProducts store={s} collection={collection} products={products} preview />);
    fireEvent.change(screen.getByLabelText('Preço máximo'), { target: { value: '10' } });
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar filtros' }));
    expect(screen.getByText('1 produto encontrado')).toBeInTheDocument();
    const next = { ...collection, id: 'next', product_ids: ['p0'] };
    rerender(<CollectionProducts store={{ ...s, home: { ...s.home, collections: [next] } }} collection={next} products={products} preview />);
    expect(screen.getByLabelText('Preço máximo')).toHaveValue('');
    expect(screen.getByText('1 produto encontrado')).toBeInTheDocument();
    rerender(<CollectionProducts store={{ ...s, home: { ...s.home, collection_filters: { enabled: false } } }} collection={collection} products={products} preview />);
    expect(screen.queryByRole('form', { name: 'Filtrar e ordenar' })).toBeNull();
  });
});
