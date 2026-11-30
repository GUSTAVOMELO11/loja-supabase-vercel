import { describe, expect, it } from 'vitest';
import { installmentPlan, pixDiscountCents, resolvePaymentMethods } from './payment-methods';
import { activeCardInstallments, missingInstallmentRates, storeDiscountsSchema, withCardInstallments, withPaymentConditions, withPixDiscounts, type CardInstallments } from './store-discounts';

const store = resolvePaymentMethods({ pix: { enabled: true }, card: { enabled: true, provider: 'wappi', max_installments: 6, free_installments: 6 } });
const rates12 = [null, null, null, 1.99, 2.49, 2.99, 3.49, 3.99, 4.49, 4.99, 5.49, 5.99];
const home = (over: Record<string, unknown> = {}) => ({ discounts: { card_installments: { enabled: true, max: 12, free: 3, rate_mode: 'monthly', rates: rates12, ...over } } });

describe('Parcelamento global no cartão', () => {
  it.each(['monthly', 'total'] as const)('permite juros desde 1x no modelo %s, sem mudar o preço base ou o Pix', mode => {
    const h = home({ free: 0, rate_mode: mode, rates: [5, ...rates12.slice(1).map(r => r ?? 0)] });
    expect(storeDiscountsSchema.safeParse(h.discounts).success).toBe(true);
    const cfg = withPaymentConditions(store, h, {});
    const plan = installmentPlan(14600, cfg);
    expect(cfg.card.free_installments).toBe(0);
    expect(plan[0]).toMatchObject({ n: 1, rate: 5, installmentCents: 15330, totalCents: 15330, free: false });
    expect(plan).toHaveLength(12);
    expect(cfg.pix).toEqual(store.pix);
    expect(store.card.free_installments).toBe(6);
    expect(cfg.card.highlight).not.toContain('0 parcelas');
  });
  it('exige a taxa de 1x antes de ativar juros em todas as parcelas', () => {
    const h = home({ free: 0, rates: [null, ...rates12.slice(1).map(r => r ?? 0)] });
    expect(missingInstallmentRates(h.discounts.card_installments as CardInstallments)).toEqual([1]);
    expect(activeCardInstallments(h)).toBeNull();
    expect(withCardInstallments(store, h)).toBe(store);
  });
  it('taxa explícita zero continua sem juros mesmo com o seletor em Nenhuma', () => {
    const h = home({ free: 0, rates: [0, ...rates12.slice(1).map(r => r ?? 0)] });
    expect(installmentPlan(14600, withCardInstallments(store, h))[0]).toMatchObject({ rate: 0, totalCents: 14600, free: true });
  });
  it('não aceita quantidades negativas de parcelas sem juros nem superiores ao máximo', () => {
    expect(activeCardInstallments(home({ free: -1 }))).toBeNull();
    expect(activeCardInstallments(home({ max: 2, free: 3 }))).toBeNull();
  });
  it('até 12x com 3x sem juros: 1x–3x sem juros e 4x–12x com juros', () => {
    const plan = installmentPlan(10000, withCardInstallments(store, home()));
    expect(plan).toHaveLength(12);
    expect(plan.filter((p) => p.free).map((p) => p.n)).toEqual([1, 2, 3]);
    expect(plan[3]).toMatchObject({ n: 4, rate: 1.99, free: false });
  });
  it('até 10x com 4x sem juros', () => {
    const plan = installmentPlan(10000, withCardInstallments(store, home({ max: 10, free: 4 })));
    expect(plan).toHaveLength(10);
    expect(plan.filter((p) => p.free)).toHaveLength(4);
  });
  it('12x sem juros: total igual ao preço em todas as parcelas', () => {
    const plan = installmentPlan(12000, withCardInstallments(store, home({ free: 12, rates: [] })));
    expect(plan.every((p) => p.free && p.totalCents === 12000)).toBe(true);
    expect(plan[11]?.installmentCents).toBe(1000);
  });
  it('juros mensais (Price): R$ 100,00 em 4x a 1,99% a.m. = 4x R$ 26,26 = R$ 105,04', () => {
    const p = installmentPlan(10000, withCardInstallments(store, home()))[3];
    expect(p?.installmentCents).toBe(2626);
    expect(p?.totalCents).toBe(10504);
  });
  it('acréscimo total: R$ 100,00 em 4x com 10% = 4x R$ 27,50 = R$ 110,00', () => {
    const r = [null, null, null, 10];
    const p = installmentPlan(10000, withCardInstallments(store, home({ max: 4, rate_mode: 'total', rates: r })))[3];
    expect(p).toMatchObject({ installmentCents: 2750, totalCents: 11000 });
  });
  it('com juros, o total cobrado é sempre parcela × número de parcelas', () => {
    for (const p of installmentPlan(15690, withCardInstallments(store, home()))) {
      if (!p.free) expect(p.totalCents).toBe(p.installmentCents * p.n);
    }
  });
  it('taxa faltando ou desativado: vale o parcelamento de Pagamentos', () => {
    const missing = [...rates12]; missing[6] = null;
    expect(activeCardInstallments(home({ rates: missing }))).toBeNull();
    expect(withCardInstallments(store, home({ rates: missing }))).toBe(store);
    expect(withCardInstallments(store, home({ enabled: false }))).toBe(store);
    expect(installmentPlan(10000, withCardInstallments(store, undefined))).toHaveLength(6);
  });
  it('não oferece mais parcelas que o limite do gateway', () => {
    const cfg = withCardInstallments(store, home({ max: 12 }));
    expect(cfg.card.max_installments).toBeLessThanOrEqual(12);
  });
  it('cada loja usa só a própria configuração', () => {
    const a = withCardInstallments(store, home({ max: 12, free: 3 }));
    const b = withCardInstallments(store, home({ max: 10, free: 5 }));
    expect([a.card.max_installments, a.card.free_installments]).toEqual([12, 3]);
    expect([b.card.max_installments, b.card.free_installments]).toEqual([10, 5]);
  });
  it('não altera o desconto Pix', () => {
    const h = { discounts: { ...home().discounts, pix_global: { enabled: true, percent: 10 } } };
    expect(pixDiscountCents(29790, withPaymentConditions(store, h, {}))).toBe(pixDiscountCents(29790, withPixDiscounts(store, h, {})));
    expect(pixDiscountCents(29790, withPaymentConditions(store, h, {}))).toBe(2979);
  });
  it('schema de publicação aceita a configuração', () => {
    expect(storeDiscountsSchema.safeParse(home().discounts).success).toBe(true);
  });
});
