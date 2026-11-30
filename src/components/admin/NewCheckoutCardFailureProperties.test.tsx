import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { NewCheckoutProperties } from './NewCheckoutProperties';
import { applyHomeDraftPatch, prepareCheckoutEditorDraft } from '@/lib/checkout-editor-draft';
import { newCheckoutSchema, withCheckoutCardFailure } from '@/lib/new-checkout';
import { resolvePaymentMethods } from '@/lib/payment-methods';
import type { HomeSettings, StoreSettings } from '@/lib/product-types';
vi.mock('./StoreCouponsManager', () => ({ StoreCouponsManager: () => null }));

const messages = { title: 'Aviso já existente', message: 'Mensagem atual da loja', pix_label: 'Continuar com Pix', retry_label: 'Repetir pagamento' };
const store = { id: 'eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8', checkout: { payment_methods: { provider_error: messages, card: { enabled: true, provider: 'wappi' }, pix: { enabled: true } } } } as unknown as StoreSettings;

describe('textos editáveis do aviso de falha do cartão', () => {
  it('opens with existing store messages and saves queued copy edits only in the current visual draft', () => {
    const home: HomeSettings = { new_checkout: { header: { logo_url: '/logo-existente.webp' }, payment: { initial_method: 'none' }, pix: { copy_label: 'Copiar meu código' } } };
    const setHome = vi.fn();
    render(<NewCheckoutProperties sectionId="nc-card_decline" home={home} setHome={setHome} storeId={store.id} store={store} products={[]} uploadImage={async () => undefined} />);
    expect(screen.getByRole('heading', { name: 'Recusa de pagamento de um cartão' })).toBeInTheDocument();
    expect(screen.getByLabelText('Mensagem do aviso')).toHaveValue(messages.message);
    expect(screen.getByLabelText('Texto do botão para Pix')).toHaveValue(messages.pix_label);
    expect(setHome).not.toHaveBeenCalled();
    expect(screen.queryByRole('tablist')).toBeNull();
    const entries = [
      ['Título do aviso', 'Pagamento não concluído'],
      ['Mensagem do aviso', 'Texto do lojista.\nEscolha uma opção para continuar.'],
      ['Texto do botão para Pix', 'Ver opção Pix'],
      ['Texto do botão de tentar novamente', 'Tentar de novo'],
    ];
    for (const [label, value] of entries) fireEvent.change(screen.getByLabelText(label!), { target: { value } });
    const updated = setHome.mock.calls.reduce((current, [patch]) => applyHomeDraftPatch(current, patch), home);
    const parsed = newCheckoutSchema.parse(updated.new_checkout);
    expect(parsed.card_decline).toEqual({ title: entries[0]![1], message: entries[1]![1], pix_label: entries[2]![1], retry_label: entries[3]![1] });
    const restored = prepareCheckoutEditorDraft({ id: store.id, home: { ...updated, new_checkout: parsed } });
    expect(restored.home?.new_checkout?.card_decline).toEqual(parsed.card_decline);
    expect(parsed.header).toEqual(home.new_checkout?.header);
    expect(parsed.payment).toEqual(home.new_checkout?.payment);
    expect(parsed.pix).toEqual(home.new_checkout?.pix);
    expect(store.checkout.payment_methods?.provider_error).toEqual(messages);
    expect(home.new_checkout?.card_decline).toBeUndefined();
  });

  it('keeps activation, real refusal messages and legacy copy when no visual override was saved', () => {
    const methods = resolvePaymentMethods(store.checkout.payment_methods);
    expect(withCheckoutCardFailure(methods, undefined)).toBe(methods);
    expect(withCheckoutCardFailure(methods, { title: '', message: '   ' })).toBe(methods);
    const result = withCheckoutCardFailure(methods, { message: 'Texto personalizado', pix_label: 'Ver Pix' });
    expect(result.provider_error).toEqual({ ...messages, message: 'Texto personalizado', pix_label: 'Ver Pix' });
    expect(result.decline).toBe(methods.decline);
    expect(result.card).toBe(methods.card); expect(result.pix).toBe(methods.pix);
  });
});
