import { describe, expect, it } from 'vitest';
import {
  INFO_ICONS, infoIcon, infoIconChoices, anchorFromOrder, createProductInfo, duplicateById, moveInfoAnchor, parseBasicText, productInfoActive, productInfoSchema,
  productSectionOrder, purchaseIconStyle, resolveInfoCardAppearance, resolveInfoContent, resolveInfoStyles, resolveInfoTabCardLook, visibleInfoCards, visibleInfoItems, type InfoItem,
} from './product-info';
import { productSections } from './theme-editor-registry';

const base = productSections.map(s => s.id);
const item = (source: InfoItem['source'], content?: string): InfoItem => ({ id: 'x', enabled: true, icon: 'document', title: 'Aba', source, content });

describe('Informações e Garantias', () => {
  it('sem configuração a seção não existe na página', () => {
    expect(productInfoActive(undefined)).toBe(false);
    expect(productSectionOrder(base, undefined)).not.toContain('product-info');
  });

  it('ao adicionar fica logo abaixo de Compra e pagamento e acima de Benefícios', () => {
    const order = productSectionOrder(base, createProductInfo());
    expect(order.indexOf('product-info')).toBe(order.indexOf('price') + 1);
    expect(order.indexOf('product-info')).toBeLessThan(order.indexOf('benefits'));
  });

  it('nova instância usa Frete Grátis e Devoluções Grátis e mantém as abas vinculadas', () => {
    const cfg = createProductInfo();
    expect(cfg.cards?.map(c => c.title)).toEqual(['Frete Grátis', 'Devoluções Grátis']);
    expect(cfg.items?.map(i => i.title)).toEqual(['Descrição', 'Devolução']);
    expect(productInfoSchema.safeParse(cfg).success).toBe(true);
  });

  it('ocultar preserva os dados e só esconde a seção', () => {
    const cfg = { ...createProductInfo(), hidden: true };
    expect(productInfoActive(cfg)).toBe(false);
    expect(cfg.cards).toHaveLength(2);
  });

  it('arrastar define a posição pelo bloco imediatamente acima', () => {
    expect(anchorFromOrder(['header', 'gallery', 'title', 'rating', 'quantity', 'price', 'benefits', 'description', 'product-info', 'reviews', 'footer'])).toBe('description');
    expect(anchorFromOrder(['header', 'product-info', 'gallery'])).toBe('gallery');
    expect(anchorFromOrder(['header', 'gallery', 'reviews', 'footer', 'product-info'])).toBe('reviews');
    expect(moveInfoAnchor('price', -1)).toBe('quantity');
    expect(moveInfoAnchor('reviews', 1)).toBe('reviews');
  });

  it('cartões e abas ocultos não aparecem; abas vinculadas sem conteúdo ficam ocultas', () => {
    const cfg = createProductInfo();
    cfg.cards![1]!.enabled = false;
    expect(visibleInfoCards(cfg).map(c => c.title)).toEqual(['Frete Grátis']);
    const items = visibleInfoItems(cfg, { product: { catalog: { description_html: '<p>Oi</p>' } }, policies: { refund: '' } });
    expect(items.map(i => i.item.title)).toEqual(['Descrição']);
    expect(visibleInfoCards({ ...cfg, show_cards: false })).toEqual([]);
  });

  it('vínculos leem os dados reais sem copiá-los', () => {
    expect(resolveInfoContent(item('product_specs'), { product: { specs: [{ label: 'Peso', value: '5 kg' }] } })).toEqual({ kind: 'specs', specs: [{ label: 'Peso', value: '5 kg' }] });
    expect(resolveInfoContent(item('policy_refund'), { product: {}, policies: { refund: '7 dias' } })).toEqual({ kind: 'text', text: '7 dias' });
    expect(resolveInfoContent(item('product_warranty'), { product: { warranty: null } })).toBeNull();
    expect(resolveInfoContent(item('custom', '  '), { product: {} })).toBeNull();
  });

  it('texto aceita parágrafos, negrito e listas', () => {
    const blocks = parseBasicText('Primeiro **forte**\n\n- um\n- dois');
    expect(blocks[0]).toEqual({ type: 'p', lines: [[{ text: 'Primeiro ', bold: false }, { text: 'forte', bold: true }]] });
    expect(blocks[1]).toEqual({ type: 'ul', items: [[{ text: 'um', bold: false }], [{ text: 'dois', bold: false }]] });
  });

  it('duplicar cria cópia logo abaixo com novo id e respeita o limite', () => {
    const list = [{ id: 'a', title: 'A' }, { id: 'b', title: 'B' }];
    const next = duplicateById(list, 'a', 12);
    expect(next.map(x => x.title)).toEqual(['A', 'A', 'B']);
    expect(next[1]!.id).not.toBe('a');
    expect(duplicateById(list, 'a', 2)).toBe(list);
  });
});

describe('Biblioteca de ícones — ficha técnica', () => {
  it('oferece os 6 ícones novos no seletor, sem duplicar a camiseta das coleções', async () => {
    const { infoIconChoices, infoIcon } = await import('./product-info');
    const { COLLECTION_ICONS } = await import('./collection-icons');
    const ids = infoIconChoices().map(i => i.id);
    for (const id of ['shirt', 'list-checks', 'timer', 'rotate-both', 'leaf', 'compact']) expect(ids).toContain(id);
    expect(infoIconChoices().filter(i => i.Icon === COLLECTION_ICONS['shirt']?.Icon)).toHaveLength(1);
    expect(infoIcon('shirt')).toBe(COLLECTION_ICONS['shirt']?.Icon);
  });
});

describe('Informações e Garantias · Abas em cards', () => {
  const tab: InfoItem = { id: 't', enabled: true, icon: 'return', title: 'Devolução', source: 'custom', content: 'x' };

  it('desligado por padrão: configuração existente mantém a lista atual', () => {
    expect(resolveInfoStyles(createProductInfo()).accordion.cards).toBe(false);
  });

  it('"Igual a Compra e pagamento" segue o estilo de ícones de lá', () => {
    const cfg = { ...createProductInfo(), accordion_style: { cards: true } };
    expect(resolveInfoTabCardLook(tab, cfg, 'minimal').iconStyle).toBe('minimal');
    expect(resolveInfoTabCardLook(tab, { ...cfg, accordion_style: { cards: true, card_icon_style: '3d' as const } }, 'minimal').iconStyle).toBe('3d');
  });

  it('cor do ícone das abas: aba > estilo das abas > padrão', () => {
    const cfg = { ...createProductInfo(), accordion_style: { cards: true } };
    expect(resolveInfoTabCardLook(tab, cfg).iconColor).toBe('#440125');
    expect(resolveInfoTabCardLook(tab, { ...cfg, accordion_style: { cards: true, icon_color: '#652541' } }).iconColor).toBe('#652541');
    expect(resolveInfoTabCardLook({ ...tab, icon_color: '#111111' }, { ...cfg, accordion_style: { cards: true, icon_color: '#652541' } }).iconColor).toBe('#111111');
  });

  it('borda 0 remove a borda do card', () => {
    const cfg = { ...createProductInfo(), accordion_style: { cards: true, card_border_width: 0 } };
    expect(resolveInfoTabCardLook(tab, cfg).border).toBeUndefined();
    expect(productInfoSchema.safeParse(cfg).success).toBe(true);
  });
});

describe('ícones próprios de características (Praxis Petit)', () => {
  it('os quatro novos ícones aparecem no seletor sem remover os existentes', () => {
    const ids = infoIconChoices().map(i => i.id);
    for (const id of ['washer-programs', 'fast-timer', 'quiet-speaker', 'eco-leaf-a']) expect(ids).toContain(id);
    for (const id of ['truck', 'timer', 'leaf', 'shirt', 'list-checks']) expect(ids).toContain(id);
    expect(infoIcon('washer-programs')).toBe(INFO_ICONS['washer-programs']!.Icon);
  });
});

describe('current compact card appearance', () => {
  it('follows the active purchase palette and preserves zero, false and explicit colours', () => {
    const purchase = { model: 'vision', vision: { cart_bg: '#dc5700' } } as never;
    expect(resolveInfoCardAppearance(createProductInfo(), purchase)).toMatchObject({ icon_color: '#dc5700', icon_style: '3d', icon_size: 42 });
    const cfg = productInfoSchema.parse({ ...createProductInfo(), card_appearance: { border_width: 0, radius: 0, glow: false, shadow: false, icon_style: 'line', icon_color: '#652541', border_color: '#123456', icon_size: 24 } });
    expect(resolveInfoCardAppearance(cfg, purchase)).toMatchObject({ border_width: 0, radius: 0, glow: false, shadow: false, icon_color: '#652541', border_color: '#123456', icon_style: 'line', icon_size: 24 });
  });
  it('validates appearance bounds without restoring retired card models', () => {
    for (const card_appearance of [{ border_width: 8 }, { radius: -1 }, { icon_size: 99 }, { icon_color: 'invalid' }, { icon_style: 'highlight' }]) expect(productInfoSchema.safeParse({ ...createProductInfo(), card_appearance }).success).toBe(false);
    expect(productInfoSchema.parse({ ...createProductInfo(), card_style: { premium: true } })).not.toHaveProperty('card_style');
  });
});
