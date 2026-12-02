import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { resolvePaymentMethods } from '@/lib/payment-methods';
import type { Product, StoreSettings } from '@/lib/product-types';
import { ProductPaymentOptions } from './ProductPaymentOptions';
import { ProductPurchaseBlock } from './ProductPurchaseBlock';
import { VisionPurchaseBlock } from './VisionPurchaseBlock';

const product = { id: 'product', slug: 'produto', title: 'Produto', price: 126, previous_price: 0, stock: 10, variants: [], variant_combos: [], sections: {} } as unknown as Product;
const store = { id: 'exported-store', slug: 'nova-instalacao', home: {}, checkout: { payment_methods: { pix: { enabled: true }, card: { enabled: true, max_installments: 2 } } } } as unknown as StoreSettings;
const purchaseModels = [['Drop Meta', ProductPurchaseBlock], ['Vision', VisionPurchaseBlock]] as const;

describe('one default payment dialog in every purchase model', () => {
  it.each(purchaseModels)('%s includes the standard dialog in a new installation without store-specific configuration', async (_name, Component) => {
    const onBuy = vi.fn(), onCart = vi.fn();
    const style = { buy_show: true, cart_show: true };
    render(<Component product={product} store={store} config={_name === 'Vision' ? { vision: style } : style} qty={1} setQty={vi.fn()} onBuy={onBuy} onCart={onCart} ctaRef={null} />);
    const brands = screen.getByRole('region', { name: 'Formas de pagamento' });
    expect(within(brands).getAllByRole('img')[0]).toHaveAccessibleName('Pix');
    expect(screen.getByRole('button', { name: 'Finalizar compra' }).compareDocumentPosition(brands) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const trigger = screen.getByRole('button', { name: 'Opções de pagamento' });
    fireEvent.click(trigger);
    const dialog = await screen.findByRole('dialog', { name: 'FORMAS DE PAGAMENTO' });
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(within(dialog).getByRole('tab', { name: 'Cartão de crédito' })).toHaveAttribute('aria-selected', 'true');
    expect(within(dialog).getAllByRole('listitem')).toHaveLength(2);
    fireEvent.click(within(dialog).getByRole('tab', { name: 'PIX' }));
    expect(within(dialog).getByRole('tabpanel')).toHaveTextContent('126,00');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Fechar opções de pagamento' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar ao carrinho' }));
    fireEvent.click(screen.getByRole('button', { name: 'Finalizar compra' }));
    expect(onCart).toHaveBeenCalledOnce();
    expect(onBuy).toHaveBeenCalledOnce();
  });

  it.each(purchaseModels)('%s preserves the merchant visibility setting', (_name, Component) => {
    const style = { methods_show: false };
    render(<Component product={product} store={store} config={_name === 'Vision' ? { vision: style } : style} qty={1} setQty={vi.fn()} onBuy={vi.fn()} onCart={vi.fn()} ctaRef={null} />);
    expect(screen.queryByRole('button', { name: 'Opções de pagamento' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Formas de pagamento' })).not.toBeInTheDocument();
  });

  it.each([false, true])('Vision retains variant/cart selection when inline choices were hidden: %s', async hidden => {
    const onCart = vi.fn();
    const variantProduct = { ...product, variants: [{ name: 'Cor', label: 'Cor', options: [{ value: 'branco', label: 'Branco' }, { value: 'preto', label: 'Preto' }] }], variant_combos: [{ key: 'branco', price: 126, stock: 5 }, { key: 'preto', price: 140, stock: 5 }] };
    const props = { product: variantProduct, store, config: { vision: { cart_show: true, variants_show: !hidden } }, qty: 1, setQty: vi.fn(), onBuy: vi.fn(), onCart, ctaRef: null };
    const view = render(<VisionPurchaseBlock {...props} />);
    if (hidden) {
      expect(screen.queryByRole('button', { name: 'Preto' })).not.toBeInTheDocument();
      view.rerender(<VisionPurchaseBlock {...props} revealVariants />);
    }
    fireEvent.click(screen.getByRole('button', { name: hidden ? 'Cor: Preto' : 'Preto' }));
    if (hidden) view.rerender(<VisionPurchaseBlock {...props} />);
    fireEvent.click(screen.getByRole('button', { name: 'Opções de pagamento' }));
    const dialog = await screen.findByRole('dialog', { name: 'FORMAS DE PAGAMENTO' });
    expect(within(dialog).getAllByRole('listitem')[0]).toHaveTextContent('140,00');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Fechar opções de pagamento' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar ao carrinho' }));
    expect(onCart).toHaveBeenCalledWith({ Cor: 'preto' });
  });
});

describe('payment dialog keyboard navigation', () => {
  it.each(['button', 'Escape'])('returns focus to the payment button after closing with %s', async closeWith => {
    render(<ProductPaymentOptions pay={resolvePaymentMethods(undefined)} priceCents={12600} />);
    const trigger = screen.getByRole('button', { name: 'Opções de pagamento' });
    trigger.focus();
    fireEvent.click(trigger);
    const dialog = await screen.findByRole('dialog', { name: 'FORMAS DE PAGAMENTO' });
    if (closeWith === 'Escape') fireEvent.keyDown(dialog, { key: 'Escape' });
    else fireEvent.click(screen.getByRole('button', { name: 'Fechar opções de pagamento' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(trigger).toHaveFocus());
  });
});
