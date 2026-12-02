import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { INFO_CARDS_VERSION } from '@/lib/product-info';
import { ProductInfoProperties } from './ProductInfoProperties';

it('replaces retired card controls and saves edits using the compact card configuration', () => {
  const setHome = vi.fn();
  const home = { product_info: { added: true, cards: [{ id: 'old-shipping', enabled: true, icon: 'package', title: 'Envio rápido', description: 'Texto antigo', model: 'highlight', bg: '#e4ecd8' }], items: [] } };
  render(<ProductInfoProperties home={home as never} setHome={setHome} onDeleted={vi.fn()} />);
  expect(screen.queryByText('Envio rápido')).not.toBeInTheDocument();
  expect(screen.getByText('Frete Grátis')).toBeInTheDocument();
  expect(screen.getByText('Devoluções Grátis')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Editar Frete Grátis' }));
  expect(screen.queryByLabelText('Modelo do cartão informativo')).not.toBeInTheDocument();
  expect(screen.queryByText('Destaque verde')).not.toBeInTheDocument();
  expect(screen.queryByText('Cor de fundo')).not.toBeInTheDocument();
  fireEvent.change(screen.getByRole('textbox', { name: 'Título do cartão' }), { target: { value: 'Frete revisado' } });
  expect(setHome).toHaveBeenCalledWith({ product_info: expect.objectContaining({ cards_version: INFO_CARDS_VERSION, cards: expect.arrayContaining([expect.objectContaining({ title: 'Frete revisado' })]) }) });
  expect(setHome.mock.calls.at(-1)![0].product_info).not.toHaveProperty('card_style');
});
