import { describe, expect, it } from 'vitest';
import { benefitColumns, benefitTextScale, productPurchaseSchema, resolveVision, resolveVisionCards, visibleBenefits, visionCardStyle } from './product-purchase';
import { benefitShades, hasBenefit3d, mixHex } from './benefit-icons';

describe('Estilo dos Cards (Tema Vision)', () => {
  it('sem configuração os cards ficam desligados (layout atual)', () => {
    expect(resolveVisionCards(resolveVision({ model: 'vision' }).cards).enabled).toBe(false);
  });

  it('aplica fundo, borda, espessura, arredondamento e espaçamento interno escolhidos', () => {
    const c = resolveVisionCards({ enabled: true, bg: '#ffffff', border_color: '#440125', border_width: 2, radius: 20, padding: 18 });
    expect(visionCardStyle(c)).toEqual({ background: '#ffffff', border: '2px solid #440125', borderRadius: 20, padding: 18 });
  });

  it('espessura 0 remove a borda', () => {
    expect(visionCardStyle(resolveVisionCards({ enabled: true, border_width: 0 })).border).toBe('none');
  });

  it('não inventa benefícios: sem itens do lojista, nada é exibido', () => {
    expect(visibleBenefits(resolveVisionCards({ enabled: true }))).toEqual([]);
    expect(visibleBenefits(resolveVisionCards({ enabled: true, benefits: [{ id: 'a', icon: 'truck', title: '  ' }, { id: 'b', icon: 'shield', title: 'Compra Segura' }] })).map(b => b.id)).toEqual(['b']);
  });

  it('aceita no máximo 4 benefícios e limites válidos', () => {
    const b = { id: 'x', icon: 'truck', title: 'T' };
    expect(productPurchaseSchema.safeParse({ vision: { cards: { benefits: [b, b, b, b] } } }).success).toBe(true);
    expect(productPurchaseSchema.safeParse({ vision: { cards: { benefits: [b, b, b, b, b] } } }).success).toBe(false);
    expect(productPurchaseSchema.safeParse({ vision: { cards: { border_width: 5 } } }).success).toBe(false);
    expect(productPurchaseSchema.safeParse({ vision: { cards: { enabled: true, gap: 14, padding: 16, benefits: [b] } } }).success).toBe(true);
  });

  it('cards ficam só no Tema Vision; o Drop Meta não é alterado', () => {
    const parsed = productPurchaseSchema.parse({ cards: { enabled: true } } as never) as Record<string, unknown>;
    expect(parsed['cards']).toBeUndefined();
  });

  it('benefícios já salvos continuam com o visual atual (ícone simples ao lado, divisórias, sem tamanho fixo)', () => {
    const c = resolveVisionCards({ enabled: true, benefits: [{ id: 'a', icon: 'truck', title: 'Frete Grátis' }] });
    expect(c.benefits_layout).toBe('inline');
    expect(c.benefits_icon_style).toBe('line');
    expect(c.benefits_dividers).toBe(true);
    expect(c.benefits_icon_size).toBeUndefined();
    expect(visibleBenefits(c).map(b => b.id)).toEqual(['a']);
  });

  it('benefício desativado some da loja sem ser apagado', () => {
    const c = resolveVisionCards({ enabled: true, benefits: [{ id: 'a', icon: 'truck', title: 'Frete', enabled: false }, { id: 'b', icon: 'shield', title: 'Segura' }] });
    expect(c.benefits.length).toBe(2);
    expect(visibleBenefits(c).map(b => b.id)).toEqual(['b']);
  });

  it('colunas: até 4 lado a lado; no celular "2 por linha" só quando há mais de 2', () => {
    expect(benefitColumns(4, 'all')).toEqual({ mobile: 4, desktop: 4 });
    expect(benefitColumns(4, '2')).toEqual({ mobile: 2, desktop: 4 });
    expect(benefitColumns(2, '2')).toEqual({ mobile: 2, desktop: 2 });
  });

  it('rejeita estilo de ícone desconhecido e tamanhos fora do limite', () => {
    expect(productPurchaseSchema.safeParse({ vision: { cards: { benefits_icon_style: '3d', benefits_layout: 'stacked' } } }).success).toBe(true);
    expect(productPurchaseSchema.safeParse({ vision: { cards: { benefits_icon_style: 'emoji' } } }).success).toBe(false);
    expect(productPurchaseSchema.safeParse({ vision: { cards: { benefits_icon_size: 60 } } }).success).toBe(false);
  });

  it('ícones 3D derivam luz e sombra da cor escolhida', () => {
    expect(mixHex('#440125', '#ffffff', 0)).toBe('#440125');
    expect(mixHex('#000000', '#ffffff', 1)).toBe('#ffffff');
    const s = benefitShades('#440125');
    expect(s.light).not.toBe(s.base);
    expect(s.dark).not.toBe(s.base);
    expect(hasBenefit3d('truck')).toBe(true);
    expect(hasBenefit3d('sparkles')).toBe(false);
  });
});

describe('Card de benefícios: título e descrição em uma linha cada', () => {
  it('textos que já cabem mantêm o tamanho escolhido', () => {
    expect(benefitTextScale([{ natural: 60, avail: 90 }, { natural: 80, avail: 90 }], 14)).toEqual({ scale: 1, wrap: false });
  });
  it('reduz todos os textos do grupo pela mesma escala, guiada pelo mais longo', () => {
    const r = benefitTextScale([{ natural: 60, avail: 90 }, { natural: 100, avail: 90 }], 14);
    expect(r.wrap).toBe(false);
    expect(r.scale).toBeCloseTo(0.9, 2);
  });
  it('nunca reduz abaixo de 10px; se ainda não couber, libera a quebra em vez de cortar', () => {
    expect(benefitTextScale([{ natural: 200, avail: 90 }], 12)).toEqual({ scale: 10 / 12, wrap: true });
  });
});
