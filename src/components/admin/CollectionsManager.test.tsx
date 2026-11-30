import { fireEvent, render, screen, waitFor, cleanup } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { CollectionsManager } from './CollectionsManager';
import { useState } from 'react';
import type { HomeSettings } from '@/lib/product-types';

afterEach(cleanup);
beforeAll(() => vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} }));
const products = [{ id: 'p1', slug: 'produto', title: 'Produto da loja' }];

describe('Coleções no rascunho da loja', () => {
  it('cria coleção com produto, slug, descrição e imagem sem publicar', async () => {
    const setHome = vi.fn();
    const uploadImage = vi.fn(async (apply: (url: string) => void) => apply('https://example.test/capa.png'));
    render(<CollectionsManager home={{ collections: [] }} products={products} setHome={setHome} uploadImage={uploadImage} />);
    const create = screen.getAllByRole('button', { name: 'Criar coleção' }).at(0);
    if (!create) throw new Error('Ação de criar indisponível');
    fireEvent.click(create);
    fireEvent.change(screen.getByLabelText('Nome da coleção'), { target: { value: 'Câmeras' } });
    fireEvent.change(screen.getByLabelText('Descrição'), { target: { value: 'Descrição de teste' } });
    expect(screen.getByLabelText('Exibição dos produtos na coleção')).toHaveValue('grid');
    fireEvent.change(screen.getByLabelText('Exibição dos produtos na coleção'), { target: { value: 'carousel' } });
    expect(screen.getByLabelText('Produtos por vez')).toHaveValue(5);
    fireEvent.change(screen.getByLabelText('Produtos por vez'), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('checkbox'));
    const file = new File(['image'], 'capa.png', { type: 'image/png' });
    fireEvent.change(screen.getByLabelText('Imagem de capa da coleção'), { target: { files: [file] } });
    await waitFor(() => expect(screen.getByAltText('Capa da coleção')).toHaveAttribute('src', 'https://example.test/capa.png'));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar coleção' }));
    expect(setHome).toHaveBeenCalledWith({ collections: [expect.objectContaining({ title: 'Câmeras', slug: 'cameras', description: 'Descrição de teste', image: 'https://example.test/capa.png', enabled: true, product_ids: ['p1'], page_layout: 'carousel', page_size: 2 })] });
    expect(uploadImage).toHaveBeenCalledWith(expect.any(Function), file);
  });

  it('edita sem perder configurações existentes e cancela sem salvar', () => {
    const collection = { id: 'c1', title: 'Original', slug: 'original', enabled: true, product_ids: ['p1'], icon: 'star', link_collection_id: 'c2', description: 'Anterior', page_layout: 'carousel' as const, page_size: 2 };
    const setHome = vi.fn();
    render(<CollectionsManager home={{ collections: [collection] }} products={products} setHome={setHome} uploadImage={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }));
    fireEvent.change(screen.getByLabelText('Nome da coleção'), { target: { value: 'Alterada' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(setHome).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }));
    expect(screen.getByLabelText('Nome da coleção')).toHaveValue('Original');
    expect(screen.getByLabelText('Exibição dos produtos na coleção')).toHaveValue('carousel');
    expect(screen.getByLabelText('Produtos por vez')).toHaveValue(2);
    fireEvent.change(screen.getByLabelText('Descrição'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('switch'));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar coleção' }));
    const { description: _description, ...preserved } = collection;
    expect(setHome).toHaveBeenCalledWith({ collections: [{ ...preserved, enabled: false, image: null }] });
  });

  it('valida nome, substitui e remove capa e reordena os produtos', async () => {
    const setHome = vi.fn();
    const uploadImage = vi.fn(async (apply: (url: string) => void) => apply('https://example.test/nova.png'));
    render(<CollectionsManager home={{ collections: [{ id: 'c', title: 'Teste', enabled: true, image: 'https://example.test/antiga.png', product_ids: ['p1', 'p2'] }] }} products={[...products, { id: 'p2', title: 'Segundo produto', slug: 'segundo' }]} setHome={setHome} uploadImage={uploadImage} />);
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }));
    fireEvent.change(screen.getByLabelText('Nome da coleção'), { target: { value: ' ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar coleção' }));
    expect(setHome).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Nome da coleção'), { target: { value: 'Teste' } });
    fireEvent.change(screen.getByLabelText('Imagem de capa da coleção'), { target: { files: [new File(['image'], 'nova.png', { type: 'image/png' })] } });
    await waitFor(() => expect(screen.getByAltText('Capa da coleção')).toHaveAttribute('src', 'https://example.test/nova.png'));
    fireEvent.click(screen.getByRole('button', { name: /^Remover$/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Subir Segundo produto' }));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar coleção' }));
    expect(setHome).toHaveBeenCalledWith({ collections: [expect.objectContaining({ image: null, product_ids: ['p2', 'p1'] })] });
  });
});

describe('Filtro global em uma tela própria', () => {
  it('opens only from its button, cancels locally and saves global look/off choices without changing collections', () => {
    const saved = vi.fn();
    const collection = { id: 'c1', title: 'Câmeras', enabled: true, product_ids: ['p1'] };
    function Editor() {
      const [home, setHome] = useState<HomeSettings>({ collections: [collection] });
      return <CollectionsManager storeId="eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8" home={home} products={products} uploadImage={vi.fn()} setHome={patch => { saved(patch); setHome(current => ({ ...current, ...patch })); }} />;
    }
    render(<Editor />);
    expect(screen.queryByLabelText('Título do painel')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Filtros de coleções' }));
    expect(screen.getByRole('heading', { name: 'Filtros de coleções' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Câmeras' })).toBeNull();
    expect(saved).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Título do painel'), { target: { value: 'Cancelar edição' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(saved).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Filtros de coleções' }));
    expect(screen.getByLabelText('Título do painel')).toHaveValue('Filtrar e ordenar');
    fireEvent.change(screen.getByLabelText('Título do painel'), { target: { value: 'Encontre seu produto' } });
    fireEvent.click(screen.getByRole('switch', { name: 'Mostrar faixa de preço' }));
    fireEvent.change(screen.getByLabelText('Ordenação inicial'), { target: { value: 'price-asc' } });
    fireEvent.click(screen.getByRole('tab', { name: 'Estilo' }));
    fireEvent.change(screen.getByLabelText('Fundo do painel em código HEX'), { target: { value: '#f3e9da' } });
    fireEvent.change(screen.getByLabelText('Cantos do painel'), { target: { value: '0' } });
    fireEvent.click(screen.getByRole('switch', { name: 'Ativar filtro em todas as coleções' }));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar configurações' }));
    expect(saved).toHaveBeenCalledTimes(1);
    expect(saved).toHaveBeenCalledWith({ collection_filters: expect.objectContaining({ enabled: false, title: 'Encontre seu produto', show_price: false, show_sort: true, default_sort: 'price-asc', background: '#f3e9da', radius: 0, button_bg: '#b35309' }) });
    expect(screen.getByRole('heading', { name: 'Câmeras' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Filtros de coleções' }));
    expect(screen.getByLabelText('Título do painel')).toHaveValue('Encontre seu produto');
    expect(screen.getByRole('switch', { name: 'Ativar filtro em todas as coleções' })).not.toBeChecked();
    expect(screen.getByRole('switch', { name: 'Mostrar faixa de preço' })).not.toBeChecked();
    fireEvent.click(screen.getByRole('tab', { name: 'Estilo' }));
    expect(screen.getByLabelText('Fundo do painel em código HEX')).toHaveValue('#f3e9da');
    expect(screen.getByLabelText('Cantos do painel')).toHaveValue('0');
  });
});
