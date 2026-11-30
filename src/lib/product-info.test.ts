import { describe, expect, it } from 'vitest';
import {
  INFO_ICONS, infoIcon, infoIconChoices, anchorFromOrder, createProductInfo, duplicateById, moveInfoAnchor, parseBasicText, productInfoActive, productInfoSchema,
  productSectionOrder, purchaseIconStyle, resolveInfoCardLook, resolveInfoContent, resolveInfoStyles, resolveInfoTabCardLook, visibleInfoCards, visibleInfoItems, type InfoItem,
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

  it('nova instância segue a referência: Envio rápido, Compra segura, Descrição e Devolução', () => {
    const cfg = createProductInfo();
    expect(cfg.cards?.map(c => c.title)).toEqual(['Envio rápido', 'Compra segura']);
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
    expect(visibleInfoCards(cfg).map(c => c.title)).toEqual(['Envio rápido']);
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

describe('Informações e Garantias · Estilo dos Cards', () => {
  const card = { id: 'c', enabled: true, icon: 'package', title: 'Envio rápido', description: 'x', bg: '#e4ecd8', icon_color: '#2f4527' };

  it('desligado mantém exatamente o visual anterior (fundo e ícone do cartão, sem borda)', () => {
    const look = resolveInfoCardLook(card, undefined, 'minimal');
    expect(look).toMatchObject({ premium: false, background: '#e4ecd8', iconColor: '#2f4527', border: undefined, iconStyle: 'line' });
  });

  it('ligado usa borda fina de 1px e cor própria do cartão vence a cor geral', () => {
    const look = resolveInfoCardLook(card, { premium: true, bg: '#ffffff', icon_color: '#652541' });
    expect(look.background).toBe('#e4ecd8');
    expect(look.iconColor).toBe('#2f4527');
    expect(look.border).toBe('1px solid #eadcf0');
  });

  it('cartão sem cor própria usa as cores gerais; borda individual vence a geral', () => {
    const look = resolveInfoCardLook({ ...card, bg: undefined, icon_color: undefined, border_color: '#8815b2' }, { premium: true, bg: '#f3e8fb', icon_color: '#652541', border_color: '#dddddd', border_width: 2 });
    expect(look).toMatchObject({ background: '#f3e8fb', iconColor: '#652541', border: '2px solid #8815b2' });
  });

  it('"Igual a Compra e pagamento" segue o estilo de ícone do Tema Vision; outros modelos usam traço simples', () => {
    const vision = { model: 'vision', vision: { cards: { benefits_icon_style: 'minimal' } } } as never;
    expect(purchaseIconStyle(vision)).toBe('minimal');
    expect(purchaseIconStyle(undefined)).toBe('line');
    expect(resolveInfoCardLook(card, { premium: true }, purchaseIconStyle(vision)).iconStyle).toBe('minimal');
    expect(resolveInfoCardLook(card, { premium: true, icon_style: '3d' }, 'minimal').iconStyle).toBe('3d');
  });

  it('o estilo novo é aceito na publicação', () => {
    const cfg = { ...createProductInfo(), card_style: { premium: true, bg: '#ffffff', icon_style: 'match' as const, badge_bg: '#ffffff' } };
    expect(productInfoSchema.safeParse(cfg).success).toBe(true);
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

  it('cor do ícone: aba > abas > Estilo dos Cards > vinho padrão', () => {
    const cfg = { ...createProductInfo(), accordion_style: { cards: true } };
    expect(resolveInfoTabCardLook(tab, cfg).iconColor).toBe('#440125');
    expect(resolveInfoTabCardLook(tab, { ...cfg, card_style: { icon_color: '#8815b2' } }).iconColor).toBe('#8815b2');
    expect(resolveInfoTabCardLook(tab, { ...cfg, accordion_style: { cards: true, icon_color: '#652541' }, card_style: { icon_color: '#8815b2' } }).iconColor).toBe('#652541');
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
