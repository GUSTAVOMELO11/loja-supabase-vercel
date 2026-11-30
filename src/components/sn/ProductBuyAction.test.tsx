import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ProductPurchaseBlock } from './ProductPurchaseBlock';
import { VisionPurchaseBlock } from './VisionPurchaseBlock';
import { initiateProductCheckout } from '@/lib/product-checkout';
import { readDraft } from '@/lib/checkout-store';
import type { Product, StoreSettings } from '@/lib/product-types';

vi.mock('@/lib/meta-pixel', () => ({ trackInitiateCheckout: vi.fn() }));
afterEach(() => { cleanup(); localStorage.clear(); });
const product = { slug: 'camera', price: 137.9, previous_price: 159, stock: 8, sections: {}, variants: [
  { name: 'cor', label: 'Cor', options: [{ value: 'preto', label: 'Preto' }] },
  { name: 'voltagem', label: 'Voltagem', options: [{ value: '220', label: '220V' }] },
], variant_combos: [{ key: 'preto|220', price: 137.9, stock: 8, sku: 'P220' }] } as Product;
const store = { id: 'test-store', checkout: {} } as StoreSettings;

describe('Botão principal reutiliza confirmação sem janela intermediária', () => {
  it('keeps default purchase selection separate from explicit variant choices, including repeated clicks', () => {
    const changed=vi.fn(), chosen=vi.fn();
    render(<VisionPurchaseBlock product={product} store={store} config={{model:'vision',variants:{}}} qty={1} setQty={vi.fn()} ctaRef={null} onBuy={vi.fn()} onCart={vi.fn()} onSelectionChange={changed} onVariantChoose={chosen}/>);
    expect(changed).toHaveBeenCalledWith({cor:'preto',voltagem:'220'});
    expect(chosen).not.toHaveBeenCalled();
    const option=screen.getByRole('button',{name:'Cor: Preto'});
    expect(option).toHaveAttribute('aria-pressed','true');
    fireEvent.click(option);fireEvent.click(option);
    expect(chosen).toHaveBeenCalledTimes(2);
    expect(chosen).toHaveBeenLastCalledWith({cor:'preto',voltagem:'220'});
  });
  it('Tema Vision encaminha a seleção exibida e duas unidades uma única vez', () => {
    const navigate = vi.fn();
    render(<VisionPurchaseBlock product={product} store={store} config={{ model: 'vision', vision: { buy_show: true, buy_text: 'Comprar Agora' } }} qty={2} setQty={vi.fn()} ctaRef={null} onCart={vi.fn()} onBuy={selection => { initiateProductCheckout(product, store, 2, selection, navigate); }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Comprar Agora' }));
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(readDraft()).toMatchObject({ quantity: 2, variant: { cor: 'preto', voltagem: '220' } });
  });
  it('Drop Meta mantém compra e carrinho como ações distintas', () => {
    const navigate = vi.fn();
    const cart = vi.fn();
    render(<ProductPurchaseBlock product={product} store={store} config={{ buy_show: true, buy_text: 'Comprar Agora', cart_show: true, cart_text: 'Adicionar ao carrinho' }} qty={2} setQty={vi.fn()} ctaRef={null} onCart={cart} onBuy={() => { initiateProductCheckout(product, store, 2, { cor: 'preto', voltagem: '220' }, navigate); }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar ao carrinho' }));
    expect(cart).toHaveBeenCalledTimes(1);
    expect(navigate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Comprar Agora' }));
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(readDraft()).toMatchObject({ quantity: 2, variant: { cor: 'preto', voltagem: '220' } });
  });
});
