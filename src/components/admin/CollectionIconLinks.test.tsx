import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { CollectionIconLinks } from './CollectionIconLinks';
import { CleanCollectionList } from '@/components/sn/CleanCollectionList';
import type { HomeCollection } from '@/lib/product-types';

vi.mock('embla-carousel-react', () => ({ default: () => [null, null] }));

it('edits each icon caption in the draft/preview without renaming collections or changing their destinations, and restores saved captions', () => {
  const original: HomeCollection[] = [
    { id: 'camera', title: 'Câmeras de Segurança', slug: 'cameras', icon: 'cctv', enabled: true, product_ids: ['p1'], link_collection_id: 'best' },
    { id: 'best', title: 'Mais Vendidos', slug: 'mais-vendidos', icon: 'flame', enabled: true, product_ids: ['p2'] },
    { id: 'hidden', title: 'Coleção oculta', enabled: false, product_ids: [] },
  ];
  let saved = original;
  function Editor({ initial }: { initial: HomeCollection[] }) {
    const [collections, setCollections] = useState(initial);
    return <><CollectionIconLinks collections={collections} onChange={next => { saved = next; setCollections(next); }} /><CleanCollectionList home={{ collections, collection_list: { model: 'clean' } }} storeSlug="nova-loja" device="mobile" /></>;
  }
  const page = render(<Editor initial={original} />);
  expect(screen.getAllByRole('textbox')).toHaveLength(2);
  fireEvent.change(screen.getByRole('textbox', { name: 'Nome abaixo do ícone — Câmeras de Segurança' }), { target: { value: 'Proteja sua casa' } });
  expect(screen.getByRole('link', { name: 'Proteja sua casa' })).toHaveAttribute('href', '/colecao/mais-vendidos');
  fireEvent.change(screen.getByRole('textbox', { name: 'Nome abaixo do ícone — Mais Vendidos' }), { target: { value: 'Os favoritos' } });
  expect(saved[0]).toEqual({ ...original[0], icon_label: 'Proteja sua casa' });
  expect(saved[1]).toEqual({ ...original[1], icon_label: 'Os favoritos' });
  expect(saved[2]).toBe(original[2]);
  fireEvent.change(screen.getByRole('textbox', { name: 'Nome abaixo do ícone — Câmeras de Segurança' }), { target: { value: '' } });
  expect(screen.getByRole('link', { name: 'Câmeras de Segurança' })).toHaveAttribute('href', '/colecao/mais-vendidos');
  const restored = JSON.parse(JSON.stringify(saved)) as HomeCollection[];
  page.unmount();
  render(<Editor initial={restored} />);
  expect(screen.getByRole('textbox', { name: 'Nome abaixo do ícone — Mais Vendidos' })).toHaveValue('Os favoritos');
  expect(screen.getByRole('link', { name: 'Os favoritos' })).toBeInTheDocument();
});
