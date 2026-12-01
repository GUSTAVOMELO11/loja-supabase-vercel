import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { resolvePaymentMethods } from '@/lib/payment-methods';
import { ProductPaymentOptions } from './ProductPaymentOptions';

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
