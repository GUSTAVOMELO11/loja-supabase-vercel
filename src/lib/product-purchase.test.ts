import { describe, expect, it } from 'vitest';
import { pixDiscountCents, resolvePaymentMethods, withProductPixDiscount } from './payment-methods';
import { buttonRadius, installmentSummary, methodsMetrics, methodsRadiusPx, patchPurchaseModel, pixCardWidth, pixOffer, productPurchaseSchema, purchaseModel, purchaseModelActive, purchaseOuterPatch, purchaseOuterSpacing, resolvePurchase, resolveVision, savingsPercent, selectPurchaseModel, stockNotice, stockText } from './product-purchase';

describe('Compra e pagamento', () => {
  it('sem configuração mantém o layout publicado', () => {
    expect(purchaseModelActive(undefined)).toBe(false);
    expect(purchaseModelActive({})).toBe(true);
    expect(purchaseModelActive({ enabled: false })).toBe(false);
  });
  it('selo de economia só com desconto real', () => {
    expect(savingsPercent(397.9, 447.9)).toBe(11);
    expect(savingsPercent(100, 100)).toBeNull();
    expect(savingsPercent(100, 0)).toBeNull();
  });
  it('Pix usa o desconto configurado da loja', () => {
    const cfg = resolvePaymentMethods({ pix: { enabled: true, discount_enabled: true, discount_type: 'percent', discount_value: 10 } });
    expect(pixOffer(39790, cfg)).toMatchObject({ pixCents: 35811, savingCents: 3979, label: '10% OFF' });
  });
  it('Pix sem desconto não inventa economia', () => {
    const cfg = resolvePaymentMethods({ pix: { enabled: true } });
    expect(pixOffer(39790, cfg)).toMatchObject({ pixCents: 39790, savingCents: 0, label: null });
    expect(pixOffer(39790, resolvePaymentMethods({ pix: { enabled: false } }))).toBeNull();
  });
  it('parcelas seguem as condições do cartão', () => {
    const cfg = resolvePaymentMethods({ card: { enabled: true, max_installments: 12, free_installments: 6, rates: [0,0,0,0,0,0,5,6,7,8,9,10] } });
    expect(installmentSummary(39790, cfg)).toEqual({ n: 6, installmentCents: 6632, free: true });
    expect(installmentSummary(39790, resolvePaymentMethods({ card: { enabled: false } }))).toBeNull();
  });
  it('formato dos botões define o raio', () => {
    expect(buttonRadius(resolvePurchase({ button_shape: 'square', radius: 28 }))).toBe(0);
    expect(buttonRadius(resolvePurchase({ button_shape: 'rounded', radius: 28 }))).toBe(28);
  });
});

describe('Formas de pagamento e card Pix (visual)', () => {
  it('tamanho geral diminui fonte, altura e espaçamento juntos', () => {
    const m = methodsMetrics(resolvePurchase({ methods_font_size: 15, methods_height: 40, methods_padding: 20, methods_radius: 10, methods_scale: 80 }));
    expect(m).toEqual({ fontSize: 12, height: 32, paddingX: 16, radius: 8 });
  });
  it('arredondamento manual tem prioridade sobre o formato; sem ele, segue o formato', () => {
    expect(methodsRadiusPx(resolvePurchase({ methods_shape: 'square' }))).toBe(0);
    expect(methodsRadiusPx(resolvePurchase({ methods_shape: 'square', methods_radius: 12 }))).toBe(12);
    expect(methodsRadiusPx(resolvePurchase({}))).toBe(999);
  });
  it('valores fora dos limites do editor são recusados', () => {
    expect(productPurchaseSchema.safeParse({ methods_scale: 30 }).success).toBe(false);
    expect(productPurchaseSchema.safeParse({ pix_icon_size: 80 }).success).toBe(false);
    expect(productPurchaseSchema.safeParse({ pix_width: 'custom', pix_width_px: 300, pix_height: 0 }).success).toBe(true);
  });
});

describe('card Pix compacto', () => {
  it('R$ 297,90 com 10% no Pix vira R$ 268,11 e economiza R$ 29,79', () => {
    const cfg = resolvePaymentMethods({ pix: { enabled: true, discount_enabled: true, discount_type: 'percent', discount_value: 10 } });
    expect(pixOffer(29790, cfg)).toMatchObject({ pixCents: 26811, savingCents: 2979, label: '10% OFF' });
  });
  it('por padrão ajusta ao conteúdo com limite e nunca passa da tela', () => {
    expect(pixCardWidth(resolvePurchase({}))).toEqual({ width: 'fit-content', maxWidth: 'min(100%, 300px)' });
    expect(pixCardWidth(resolvePurchase({ pix_width: 'custom', pix_width_px: 500 })).maxWidth).toBe('100%');
    expect(resolvePurchase({}).pix_align).toBe('left');
  });
});

describe('desconto Pix por produto', () => {
  const store = resolvePaymentMethods({ pix: { enabled: true, discount_enabled: true, discount_type: 'percent', discount_value: 5 } });

  it('usa a porcentagem do produto no lugar da loja', () => {
    const cfg = withProductPixDiscount(store, { pix_discount_percent: 10 });
    const offer = pixOffer(39790, cfg)!;
    expect(offer.pixCents).toBe(35811);
    expect(offer.savingCents).toBe(3979);
    expect(offer.label).toBe('10% OFF');
  });

  it('sem porcentagem no produto segue o desconto da loja', () => {
    expect(pixDiscountCents(10000, withProductPixDiscount(store, {}))).toBe(500);
  });

  it('0% no produto remove o desconto mesmo com desconto na loja', () => {
    const cfg = withProductPixDiscount(store, { pix_discount_percent: 0 });
    expect(pixDiscountCents(10000, cfg)).toBe(0);
    expect(pixOffer(10000, cfg)!.label).toBeNull();
  });

  it('funciona mesmo quando a loja não tem desconto Pix', () => {
    const none = resolvePaymentMethods({ pix: { enabled: true } });
    expect(pixDiscountCents(15690, withProductPixDiscount(none, { pix_discount_percent: 10 }))).toBe(1569);
  });

  it('não liga o Pix se a loja desativou', () => {
    const off = resolvePaymentMethods({ pix: { enabled: false } });
    expect(pixOffer(10000, withProductPixDiscount(off, { pix_discount_percent: 10 }))).toBeNull();
  });
});

describe('Pulsação do selo de desconto Pix', () => {
  it('vem desligada por padrão e liga só quando escolhida', () => {
    expect(resolvePurchase({}).pix_badge_pulse).toBe(false);
    expect(resolvePurchase({ pix_badge_pulse: true }).pix_badge_pulse).toBe(true);
    expect(productPurchaseSchema.safeParse({ pix_badge_pulse: true }).success).toBe(true);
  });
});

describe('Linha divisória abaixo do nome do produto', () => {
  it('vem desligada com cor #e5e5e5, 1px e 100% de largura', async () => {
    const { resolveTitleDivider, productTitleSchema } = await import('./product-title');
    expect(resolveTitleDivider(undefined)).toMatchObject({ enabled: false, color: '#e5e5e5', thickness: 1, width: 100 });
    expect(resolveTitleDivider({ divider: { enabled: true, thickness: 2 } })).toMatchObject({ enabled: true, thickness: 2, color: '#e5e5e5' });
    expect(productTitleSchema.safeParse({ divider: { thickness: 0 } }).success).toBe(false);
  });
});

describe('Espaçamento externo da seção Compra e pagamento', () => {
  it('sem ajuste mantém o layout atual: 32 px acima (24 + 8) e 32 px abaixo', () => {
    expect(purchaseOuterSpacing(undefined)).toMatchObject({ top: 32, bottom: 32, marginTop: 24, customBottom: false });
  });
  it('superior 0 px: seção encosta nas estrelas sem margem nem espaço interno', () => {
    const cfg = { enabled: true, ...purchaseOuterPatch({ enabled: true }, 'top', 0) };
    expect(cfg.padding_top).toBe(0);
    expect(purchaseOuterSpacing(cfg)).toMatchObject({ top: 0, marginTop: 0 });
  });
  it('superior 20 px: total efetivo 20, sem somar o espaço interno', () => {
    const cfg = { enabled: true, ...purchaseOuterPatch({ enabled: true }, 'top', 20) };
    expect(purchaseOuterSpacing(cfg)).toMatchObject({ top: 20, marginTop: 12 });
  });
  it('inferior definido zera a margem da seção seguinte e respeita o valor escolhido', () => {
    const cfg = { enabled: true, ...purchaseOuterPatch({ enabled: true }, 'bottom', 10) };
    expect(purchaseOuterSpacing(cfg)).toMatchObject({ bottom: 10, customBottom: true });
  });
  it('limita a 0–100 px', () => {
    expect(purchaseOuterPatch(undefined, 'top', 140).section_top).toBe(100);
    expect(purchaseOuterPatch(undefined, 'bottom', -5).section_bottom).toBe(0);
  });
});

describe('Posição do selo de economia', () => {
  it('padrão continua "acima dos preços"', () => {
    expect(resolvePurchase(undefined).badge_position).toBe('above');
  });
  it('aceita só "acima" ou "ao lado do preço riscado"', () => {
    expect(productPurchaseSchema.safeParse({ badge_position: 'beside' }).success).toBe(true);
    expect(productPurchaseSchema.safeParse({ badge_position: 'below' }).success).toBe(false);
  });
  it('percentual continua automático: R$ 500,00 → R$ 187,90 = 62%', () => {
    expect(savingsPercent(187.9, 500)).toBe(62);
  });
});

describe('Modelo de compra: Drop Meta e Tema Vision', () => {
  const dropMeta = { enabled: true, buy_bg: '#6d1456', price_color: '#6d1456', title_size: 22 } as const;

  it('configurações salvas antes do seletor continuam no Drop Meta, sem mudar nada', () => {
    expect(purchaseModel(dropMeta)).toBe('drop_meta');
    expect(resolvePurchase(dropMeta)).toMatchObject({ buy_bg: '#6d1456', price_color: '#6d1456', title_size: 22 });
  });

  it('escolher o Tema Vision vale para a loja e preserva as configurações do Drop Meta', () => {
    const next = selectPurchaseModel(dropMeta, 'vision');
    expect(purchaseModel(next)).toBe('vision');
    expect(resolvePurchase(next).buy_bg).toBe('#6d1456');
    expect(purchaseModel(selectPurchaseModel(next, 'drop_meta'))).toBe('drop_meta');
  });

  it('cada modelo guarda as próprias cores: botão vinho no Drop Meta, preto no Tema Vision', () => {
    let cfg = patchPurchaseModel(dropMeta, 'drop_meta', { cart_bg: '#6d1456' });
    cfg = patchPurchaseModel(cfg, 'vision', { cart_bg: '#000000' });
    expect(resolvePurchase(cfg).cart_bg).toBe('#6d1456');
    expect(resolveVision(cfg).cart_bg).toBe('#000000');
    expect(resolveVision(dropMeta).price_color).toBe('#111111');
  });

  it('o seletor só aceita os dois modelos', () => {
    expect(productPurchaseSchema.safeParse({ model: 'vision', vision: { stock_limit: 30 } }).success).toBe(true);
    expect(productPurchaseSchema.safeParse({ model: 'antigo' }).success).toBe(false);
    expect(productPurchaseSchema.safeParse({ vision: { stock_limit: 0 } }).success).toBe(false);
  });

  it('espaçamento externo é independente por modelo', () => {
    const cfg = patchPurchaseModel({ enabled: true, section_top: 40 }, 'vision', { section_top: 10, padding_top: 4 });
    expect(purchaseOuterSpacing(cfg, 'drop_meta').top).toBe(40);
    expect(purchaseOuterSpacing(cfg, 'vision').top).toBe(10);
  });
});

describe('Estoque do Tema Vision', () => {
  it('7 unidades com limite 50 mostram o aviso e a barra em 14%', () => {
    expect(stockNotice(7, true, 50)).toEqual({ units: 7, percent: 14 });
  });
  it('sem estoque rastreado, zerado ou acima do limite, nada aparece', () => {
    expect(stockNotice(7, false, 50)).toBeNull();
    expect(stockNotice(0, true, 50)).toBeNull();
    expect(stockNotice(700, true, 50)).toBeNull();
  });
  it('{quantidade} vira o número real', () => {
    expect(stockText('Restam apenas {quantidade} unidades desse produto')).toEqual({ before: 'Restam apenas ', after: ' unidades desse produto' });
  });
});
