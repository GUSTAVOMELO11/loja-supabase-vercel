import { describe, expect, it } from 'vitest';
import { newCheckoutSchema, resolveNewCheckout, updateCheckoutStyle, type NewCheckoutConfig } from './new-checkout';

describe('store-scoped checkout typography preferences', () => {
  it('persists functional role settings independently through visual publication validation', () => {
    const original: NewCheckoutConfig = { summary: { expanded: true }, payment: { initial_method: 'none' } };
    const edited = updateCheckoutStyle(original, { typography: { title: { font: 'arial', size: 15, weight: 700, line_height: 1.3 }, auxiliary: { size: 10 } } });
    const saved = newCheckoutSchema.parse(JSON.parse(JSON.stringify(edited)));
    expect(saved.style?.shared?.typography?.title).toEqual({ font: 'arial', size: 15, weight: 700, line_height: 1.3 });
    expect(saved.style?.shared?.typography?.auxiliary).toEqual({ size: 10 });
    expect(saved.style?.shared?.typography?.total).toBeUndefined();
    expect(saved.summary).toEqual(original.summary);
    expect(saved.payment).toEqual(original.payment);
  });
  it('editing one store configuration does not mutate the other store or its approved summary', () => {
    const storeA: NewCheckoutConfig = { style: { font_body: 'plus-jakarta-sans', text_weight: 503 }, summary: { title: 'Resumo do pedido' } };
    const storeB = structuredClone(storeA);
    const updated = updateCheckoutStyle(storeA, { typography: { content: { font: 'arial', size: 14 } } });
    expect(updated.style?.shared?.typography?.content?.size).toBe(14);
    expect(storeA.style?.shared).toBeUndefined();
    expect(storeB.style?.shared).toBeUndefined();
    expect(resolveNewCheckout(updated).style.text_weight).toBe(503);
    expect(updated.summary).toEqual(storeA.summary);
  });
  it('saves field label and entered-text preferences separately without changing other roles', () => {
    const original: NewCheckoutConfig = { style: { shared: { typography: { content: { size: 14 }, auxiliary: { size: 10 } } } }, summary: { expanded: true } };
    const edited = updateCheckoutStyle(original, { typography: { ...original.style?.shared?.typography, field_label: { font: 'inter', size: 12, weight: 700 }, field_input: { font: 'inter', size: 17, weight: 400 } } });
    const saved = newCheckoutSchema.parse(JSON.parse(JSON.stringify(edited)));
    expect(saved.style?.shared?.typography?.field_label).toEqual({ font: 'inter', size: 12, weight: 700 });
    expect(saved.style?.shared?.typography?.field_input).toEqual({ font: 'inter', size: 17, weight: 400 });
    expect(saved.style?.shared?.typography?.content).toEqual({ size: 14 });
    expect(saved.style?.shared?.typography?.auxiliary).toEqual({ size: 10 });
    expect(saved.summary).toEqual(original.summary);
    expect(original.style?.shared?.typography?.field_label).toBeUndefined();
  });
});