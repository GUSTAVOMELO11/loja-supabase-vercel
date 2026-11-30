import { resolveItemTitleSize } from './product-custom-page';
import { normalizeProductDetailsPage } from './product-custom-page';
import { describe, expect, it } from 'vitest';
import {
  beforeAfterReady, checkLines, clampPercent, resolveStyle, stepLabel, CUSTOM_TYPES,
  MAX_SECTIONS, activeCustomPage, galleryCaption, resolveCaption, visibleItems, createCustomSection, duplicateSection, keepStoreProductPages, productPagesSchema, sectionsAt, setProductPage,
  applyPremiumLook, integratedColumns, isIntegratedBenefits, benefitMobileColumns, mobileRows, isBoxedBlock, stepNumber, isGridCards, resolveGridCards, GRID_CARDS_CENTERED,
  resolveVideoCard, visibleVideoHighlights, videoStackSize, videoFullBleed, applyVideoPremiumLook, customSectionSchema,
  type CustomSection, type ProductPages,
} from './product-custom-page';

const MINI = '11111111-1111-4111-8111-111111111111';
const LAVA = '22222222-2222-4222-8222-222222222222';
const SECADOR = '33333333-3333-4333-8333-333333333333';

describe('Página Personalizada por produto', () => {
  it('preserva o acabamento opcional ao salvar sem alterar as seções ou outros produtos', () => {
    const section = { ...createCustomSection('image_text'), title: 'Mesmo título', image: '/mesma-foto.webp', layout: 'right' as const };
    const pages: ProductPages = { [MINI]: { mode: 'custom', sections: [section] }, [LAVA]: { mode: 'custom', sections: [] } };
    const saved = productPagesSchema.parse(JSON.parse(JSON.stringify(setProductPage(pages, MINI, { ...pages[MINI]!, finish: 'luminous' }))));
    expect(normalizeProductDetailsPage(saved[MINI])?.finish).toBe('luminous');
    expect(saved[MINI]?.sections).toEqual(pages[MINI]?.sections);
    expect(saved[LAVA]).toEqual(pages[LAVA]);
    expect(pages[MINI]).not.toHaveProperty('finish');
  });

  it('novas seções herdam fontes da loja em vez de gravar uma família fixa', () => {
    for (const type of CUSTOM_TYPES) expect(createCustomSection(type).style?.font).toBe('display');
  });
  it('salvar e reabrir preserva a escolha manual de Poppins', () => {
    const section = { ...createCustomSection('reviews'), style: { font: 'poppins' as const } };
    expect(customSectionSchema.parse(JSON.parse(JSON.stringify(section))).style?.font).toBe('poppins');
  });
  it('produto sem personalização usa só o modelo padrão', () => {
    const pages: ProductPages = { [MINI]: { mode: 'custom', sections: [createCustomSection('faq')] } };
    expect(activeCustomPage(pages, SECADOR)).toBeNull();
    expect(activeCustomPage(undefined, MINI)).toBeNull();
  });

  it('desativar volta ao modelo padrão mas mantém as seções salvas', () => {
    const s = createCustomSection('videos');
    const pages: ProductPages = { [MINI]: { mode: 'default', sections: [s] } };
    expect(activeCustomPage(pages, MINI)).toBeNull();
    expect(pages[MINI]?.sections).toHaveLength(1);
    const reactivated = setProductPage(pages, MINI, { ...pages[MINI]!, mode: 'custom' });
    expect(activeCustomPage(reactivated, MINI)?.sections[0]?.id).toBe(s.id);
  });

  it('editar a página de um produto não altera a de outro', () => {
    const lava = { mode: 'custom' as const, sections: [createCustomSection('gallery')] };
    const pages: ProductPages = { [LAVA]: lava };
    const next = setProductPage(pages, MINI, { mode: 'custom', sections: [createCustomSection('benefits')] });
    expect(next[LAVA]).toBe(lava);
    expect(next[MINI]?.sections[0]?.type).toBe('benefits');
    expect(Object.keys(next).sort()).toEqual([MINI, LAVA].sort());
  });

  it('cada ponto de inserção mostra só suas seções visíveis, na ordem da lista', () => {
    const a = { ...createCustomSection('highlight'), anchor: 'after_info' as const };
    const b = { ...createCustomSection('faq'), anchor: 'before_reviews' as const };
    const c = { ...createCustomSection('image_text'), anchor: 'after_info' as const, hidden: true };
    const d = { ...createCustomSection('image_text'), anchor: 'after_info' as const };
    const page = { mode: 'custom' as const, sections: [a, b, c, d] };
    expect(sectionsAt(page, 'after_info').map(s => s.id)).toEqual([a.id, d.id]);
    expect(sectionsAt(page, 'before_reviews').map(s => s.id)).toEqual([b.id]);
    expect(sectionsAt(page, 'after_purchase')).toEqual([]);
  });

  it('permite várias seções do mesmo tipo e duplicar gera nova instância', () => {
    const s = createCustomSection('videos');
    const list = duplicateSection(duplicateSection([s], s.id), s.id);
    expect(list).toHaveLength(3);
    expect(new Set(list.map(x => x.id)).size).toBe(3);
    const full = Array.from({ length: MAX_SECTIONS }, () => createCustomSection('faq'));
    expect(duplicateSection(full, full[0]!.id)).toHaveLength(MAX_SECTIONS);
  });

  it('recusa links de mídia perigosos na publicação', () => {
    const bad = { ...createCustomSection('highlight'), image: 'javascript:alert(1)' };
    expect(productPagesSchema.safeParse({ [MINI]: { mode: 'custom', sections: [bad] } }).success).toBe(false);
    const ok = { ...createCustomSection('highlight'), image: 'https://cdn.exemplo.com/a.jpg' };
    expect(productPagesSchema.safeParse({ [MINI]: { mode: 'custom', sections: [ok] } }).success).toBe(true);
  });

  it('descarta na publicação páginas de produtos que não são da loja', () => {
    const pages: ProductPages = { [MINI]: { mode: 'custom', sections: [] }, [LAVA]: { mode: 'custom', sections: [] } };
    expect(Object.keys(keepStoreProductPages(pages, [MINI]) ?? {})).toEqual([MINI]);
  });

  it('seções novas nascem sem textos prontos e itens vazios ou ocultos não aparecem', () => {
    const faq = createCustomSection('faq');
    expect(faq.items?.[0]?.title).toBe('');
    expect(visibleItems(faq)).toEqual([]);
    const filled = { ...faq, items: [{ id: 'a', title: 'Funciona em 127V?', text: '' }, { id: 'b', title: 'Oculta', text: 'x', hidden: true }] };
    expect(visibleItems(filled).map(i => i.id)).toEqual(['a']);
    const gal = { ...createCustomSection('gallery'), items: [{ id: 'g1', url: '' }, { id: 'g2', url: 'https://cdn.exemplo.com/1.jpg' }] };
    expect(visibleItems(gal).map(i => i.id)).toEqual(['g2']);
  });

  it('galeria: título e descrição opcionais por imagem, sem legenda vazia', () => {
    const gal = createCustomSection('gallery');
    const cap = resolveCaption(gal);
    expect(galleryCaption({ id: 'a', url: '/x.webp', title: 'Design compacto', text: 'Praticidade em pequenos espaços.' }, cap)).toEqual({ title: 'Design compacto', text: 'Praticidade em pequenos espaços.' });
    expect(galleryCaption({ id: 'b', url: '/y.webp', title: '  ', text: '' }, cap)).toBeNull();
    expect(galleryCaption({ id: 'c', url: '/z.webp' }, cap)).toBeNull();
  });

  it('galeria: desativar títulos ou descrições esconde só aquela parte', () => {
    const it2 = { id: 'a', url: '/x.webp', title: 'Abertura superior', text: 'Facilidade para colocar e retirar as peças.' };
    const semTitulo = resolveCaption({ ...createCustomSection('gallery'), caption: { show_title: false } });
    expect(galleryCaption(it2, semTitulo)).toEqual({ title: '', text: 'Facilidade para colocar e retirar as peças.' });
    const nada = resolveCaption({ ...createCustomSection('gallery'), caption: { show_title: false, show_text: false } });
    expect(galleryCaption(it2, nada)).toBeNull();
  });
  it('seções já publicadas continuam válidas e mantêm suas cores após a modernização', () => {
    const legacy = {
      id: 'old', type: 'benefits', anchor: 'after_info', hidden: false, layout: 'grid', columns: 2, icon_bg: '#f3e8ff', icon_color: '#8815b2',
      style: { bg: '', font: 'display', align: 'left', radius: 12, padding: 20, text_size: 15, text_color: '#4b5563', title_size: 22, spacing_top: 24, title_color: '#111111', accent_color: '#8815b2', spacing_bottom: 24 },
      title: 'Pequena no tamanho, grande na praticidade', items: [{ id: 'i1', icon: 'shirt', title: 'Capacidade de 1,2 kg', text: 'Ideal para pequenas quantidades de roupa.' }],
    };
    const parsed = productPagesSchema.parse({ [MINI]: { mode: 'custom', sections: [legacy] } });
    const s = parsed[MINI]!.sections[0]!;
    expect(resolveStyle(s).title_color).toBe('#111111');
    expect(resolveStyle(s).accent_color).toBe('#8815b2');
    expect(visibleItems(s)).toHaveLength(1);
  });

  it('as três novas seções entram no mesmo menu e começam com as cores da Praxis', () => {
    expect(CUSTOM_TYPES).toEqual(expect.arrayContaining(['before_after', 'value_cards', 'steps']));
    const v = createCustomSection('value_cards');
    expect(resolveStyle(v).accent_color).toBe('#440125');
    expect(resolveStyle(v).title_color).toBe('#0b0e0d');
    expect(v.card_border).toBe('#d8dad5');
    expect(productPagesSchema.safeParse({ [MINI]: { mode: 'custom', sections: [v, createCustomSection('steps'), createCustomSection('before_after')] } }).success).toBe(true);
  });

  it('antes e depois só aparece com as duas fotos e a barra fica entre 0 e 100%', () => {
    const ba = createCustomSection('before_after');
    expect(beforeAfterReady(ba)).toBe(false);
    expect(beforeAfterReady({ ...ba, image: '/antes.webp' })).toBe(false);
    expect(beforeAfterReady({ ...ba, image: '/antes.webp', image_after: '/depois.webp' })).toBe(true);
    expect(clampPercent(-20)).toBe(0);
    expect(clampPercent(140)).toBe(100);
    expect(clampPercent(Number.NaN)).toBe(50);
  });

  it('argumentos de valor não vêm com números prontos e só mostram o que o administrador digitou', () => {
    const v = createCustomSection('value_cards');
    expect(visibleItems(v)).toEqual([]);
    const filled = { ...v, items: [{ id: 'a', kicker: 'Capacidade', title: '1,2 kg', text: 'Para pequenas cargas.' }, { id: 'b', kicker: 'Só introdução' }] };
    expect(visibleItems(filled).map(i => i.id)).toEqual(['a']);
  });

  it('como utilizar numera as etapas automaticamente na ordem da lista', () => {
    const s = createCustomSection('steps');
    expect(stepLabel(s, 0)).toBe('Etapa 1');
    expect(stepLabel(s, 2)).toBe('Etapa 3');
    expect(stepLabel({ ...s, step_label: '' }, 1)).toBe('2');
    const withMedia = { ...s, items: [{ id: 'a', url: '/passo.webp' }, { id: 'b' }] };
    expect(visibleItems(withMedia).map(i => i.id)).toEqual(['a']);
  });

  it('cartões comparativos: cada linha vira um item, sem linhas vazias', () => {
    expect(checkLines('168 LEDs\n\n- Bateria de 3.000 mAh\n✓ 23 cm ')).toEqual(['168 LEDs', 'Bateria de 3.000 mAh', '23 cm']);
  });
});

describe('padrão visual premium (cartões integrados)', () => {
  it('Benefícios em grade ou coluna usam o conjunto integrado; separados e deslizantes não', () => {
    const b = createCustomSection('benefits');
    expect(isIntegratedBenefits({ ...b, layout: 'grid' })).toBe(true);
    expect(isIntegratedBenefits({ ...b, layout: 'vertical' })).toBe(true);
    expect(isIntegratedBenefits({ ...b, layout: undefined })).toBe(true);
    expect(isIntegratedBenefits({ ...b, layout: 'cards' })).toBe(false);
    expect(isIntegratedBenefits({ ...b, layout: 'row' })).toBe(false);
  });
  it('colunas no computador: até 4, nunca mais que os benefícios, 1 na coluna única', () => {
    const b = createCustomSection('benefits');
    expect(integratedColumns({ ...b, columns: 4 }, 6)).toBe(4);
    expect(integratedColumns({ ...b, columns: 4 }, 2)).toBe(2);
    expect(integratedColumns({ ...b, layout: 'vertical', columns: 3 }, 6)).toBe(1);
  });
  it('novas seções usam a paleta Praxis e títulos compactos de 20 px', () => {
    const b = createCustomSection('benefits');
    expect(b.style?.title_size).toBe(20);
    expect(b.card_bg).toBe('#f5f6f3');
    expect(b.card_border).toBe('#d8dad5');
    expect(b.item_title_size).toBe(20);
  });
  it('aplicar o padrão premium muda só a apresentação, nunca textos, itens, ordem ou layout', () => {
    const legacy: CustomSection = {
      id: 's1', type: 'benefits', anchor: 'after_info', hidden: false, layout: 'grid', columns: 2,
      title: 'Pequena no tamanho', subtitle: 'Diferenciais', icon_bg: '#f3e8ff', icon_color: '#8815b2',
      items: [{ id: 'i1', icon: 'leaf', title: 'Econômica', text: 'Gasta pouca água' }],
      style: { bg: '', title_color: '#111111', text_color: '#4b5563', accent_color: '#8815b2', font: 'display', title_size: 22, text_size: 15, align: 'center', radius: 12, padding: 20, spacing_top: 24, spacing_bottom: 24 },
    };
    const out = applyPremiumLook(legacy);
    expect(out.items).toEqual(legacy.items);
    expect([out.title, out.subtitle, out.layout, out.columns, out.anchor, out.hidden]).toEqual(['Pequena no tamanho', 'Diferenciais', 'grid', 2, 'after_info', false]);
    expect(out.style?.accent_color).toBe('#440125');
    expect(out.style?.title_color).toBe('#0b0e0d');
    expect(out.style?.text_color).toBe('#58625c');
    expect(out.style?.font).toBe('poppins');
    expect(out.style?.align).toBe('center');
    expect(out.icon_bg).toBe('');
    expect(legacy.style?.accent_color).toBe('#8815b2');
  });

  describe('blocos independentes e formatos dos benefícios', () => {
    it('benefícios sem formato escolhido continuam em lista vertical (1 por linha)', () => {
      const b = createCustomSection('benefits');
      expect(benefitMobileColumns(b)).toBe(1);
      expect(benefitMobileColumns({ ...b, mobile_columns: 2 })).toBe(2);
      expect(benefitMobileColumns({ ...b, mobile_columns: 2, layout: 'row' })).toBe(1);
    });
    it('seis benefícios em duas colunas ocupam três linhas no celular', () => {
      expect(mobileRows(6, 2)).toBe(3);
      expect(mobileRows(6, 1)).toBe(6);
      expect(mobileRows(5, 2)).toBe(3);
    });
    it('trocar o formato não altera os benefícios cadastrados', () => {
      const b = createCustomSection('benefits');
      const next = { ...b, mobile_columns: 2 as const };
      expect(next.items).toBe(b.items);
      expect(productPagesSchema.safeParse({ [MINI]: { mode: 'custom', sections: [next] } }).success).toBe(true);
      expect(productPagesSchema.safeParse({ [MINI]: { mode: 'custom', sections: [{ ...b, mobile_columns: 3 }] } }).success).toBe(false);
    });
    it('bloco com fundo ou borda própria vira cartão; sem nada continua como antes', () => {
      expect(isBoxedBlock(resolveStyle(createCustomSection('faq')))).toBe(false);
      expect(isBoxedBlock({ ...resolveStyle(createCustomSection('faq')), bg: '#f5f6f3' })).toBe(true);
      expect(isBoxedBlock({ ...resolveStyle(createCustomSection('faq')), border_width: 1 })).toBe(true);
    });
    it('fundo da área personalizada e distância entre blocos são opcionais e validados', () => {
      const s = createCustomSection('faq');
      expect(productPagesSchema.safeParse({ [MINI]: { mode: 'custom', sections: [s] } }).success).toBe(true);
      expect(productPagesSchema.safeParse({ [MINI]: { mode: 'custom', sections: [s], bg: '#F7F0F8', block_gap: 24 } }).success).toBe(true);
      expect(productPagesSchema.safeParse({ [MINI]: { mode: 'custom', sections: [s], bg: 'red' } }).success).toBe(false);
    });
    it('passo a passo em lista numera 01, 02, 03', () => {
      expect([0, 1, 2].map(stepNumber)).toEqual(['01', '02', '03']);
    });
  });

  describe('Grade 2 colunas em cards individuais', () => {
    const b = { ...createCustomSection('benefits'), icon_color: '#440125' };
    const ok = (gc: object) => productPagesSchema.safeParse({ [MINI]: { mode: 'custom', sections: [{ ...b, mobile_columns: 2, grid_cards: gc }] } }).success;
    it('só a Grade 2 colunas usa cards; a Lista vertical continua igual', () => {
      expect(isGridCards(b)).toBe(false);
      expect(isGridCards({ ...b, mobile_columns: 1 })).toBe(false);
      expect(isGridCards({ ...b, mobile_columns: 2 })).toBe(true);
      expect(isGridCards({ ...b, mobile_columns: 2, layout: 'row' })).toBe(false);
    });
    it('sem ajustes salvos usa o visual de referência: card cinza-claro, círculo branco e conteúdo à esquerda', () => {
      const g = resolveGridCards({ ...b, mobile_columns: 2 });
      expect(g.bg).toBe('#f3f4f7');
      expect(g.icon_bg_on).toBe(true);
      expect(g.icon_bg).toBe('#ffffff');
      expect(g.icon_color).toBe('#440125');
      expect(g.align).toBe('left');
      expect(g.border_width).toBe(0);
    });
    it('mudar a cor do card não muda o círculo nem o ícone', () => {
      const g = resolveGridCards({ ...b, mobile_columns: 2, grid_cards: { bg: '#f7f0f8' } });
      expect(g.bg).toBe('#f7f0f8');
      expect(g.icon_bg).toBe('#ffffff');
      expect(g.icon_color).toBe('#440125');
    });
    it('título e descrição seguem o alinhamento do card, a menos que tenham o próprio', () => {
      const g = resolveGridCards({ ...b, grid_cards: { align: 'center' } });
      expect([g.title_align, g.text_align]).toEqual(['center', 'center']);
      const h = resolveGridCards({ ...b, grid_cards: { align: 'center', text_align: 'left' } });
      expect([h.title_align, h.text_align]).toEqual(['center', 'left']);
    });
    it('ajustes da grade ficam guardados ao voltar para a Lista vertical, sem mexer nos benefícios', () => {
      const grid = { ...b, mobile_columns: 2 as const, grid_cards: { bg: '#f7f0f8', radius: 24 } };
      const list = { ...grid, mobile_columns: 1 as const };
      expect(isGridCards(list)).toBe(false);
      expect(resolveGridCards({ ...list, mobile_columns: 2 }).bg).toBe('#f7f0f8');
      expect(list.items).toBe(b.items);
    });
    it('limites validados: borda de 0 a 4 px, sem cores inválidas', () => {
      expect(ok({ border_width: 0 })).toBe(true);
      expect(ok({ border_width: 4, border_color: '' })).toBe(true);
      expect(ok({ border_width: 5 })).toBe(false);
      expect(ok({ bg: 'red' })).toBe(false);
      expect(ok({ title_weight: 650 })).toBe(false);
    });
    it('traço dos ícones: sem ajuste salvo continua 1.6; aceita de 1.2 a 2.6', () => {
      expect(resolveGridCards({ ...b, mobile_columns: 2 }).icon_stroke).toBe(1.6);
      expect(resolveGridCards({ ...b, grid_cards: { icon_stroke: 2 } }).icon_stroke).toBe(2);
      expect(ok({ icon_stroke: 3 })).toBe(false);
      expect(ok({ icon_stroke: 1 })).toBe(false);
    });
    it('visual centralizado sugerido usa as cores pedidas e é válido', () => {
      const g = resolveGridCards({ ...b, mobile_columns: 2, grid_cards: GRID_CARDS_CENTERED });
      expect([g.bg, g.icon_bg, g.icon_color, g.title_color, g.text_color]).toEqual(['#f3f4f7', '#ffffff', '#440125', '#440125', '#514a50']);
      expect([g.align, g.title_align, g.text_align]).toEqual(['center', 'center', 'center']);
      expect(ok(GRID_CARDS_CENTERED)).toBe(true);
    });
  });
});

describe('Seção de vídeo (Vídeos demonstrativos)', () => {
  const legacy: CustomSection = { id: 'v1', type: 'videos', anchor: 'after_info', title: 'Veja', controls: true, style: { bg: '#e9d5f0' }, items: [{ id: 'a', url: 'https://cdn.exemplo.com/v.mp4', orientation: 'vertical' }] };

  it('seção antiga continua igual: tamanho automático, fundo em card e sem destaques', () => {
    const v = resolveVideoCard(legacy);
    expect(v.size).toBeNull();
    expect(v.full_bleed).toBe(false);
    expect(videoFullBleed(legacy)).toBe(false);
    expect(videoStackSize(v.size, 'vertical')).toBeNull();
    expect(visibleVideoHighlights(v)).toEqual([]);
  });

  it('tamanho manual do vídeo fica entre 30% e 100%; vertical limitado a 420 px', () => {
    expect(videoStackSize(50, 'vertical')).toEqual({ width: '50%', maxWidth: 420 });
    expect(videoStackSize(10, 'vertical')?.width).toBe('30%');
    expect(videoStackSize(150, 'horizontal')).toEqual({ width: '100%' });
    expect(customSectionSchema.safeParse({ ...legacy, video_card: { size: 29 } }).success).toBe(false);
    expect(customSectionSchema.safeParse({ ...legacy, video_card: { size: 100 } }).success).toBe(true);
  });

  it('fundo em largura total só vale com cor de fundo (ou borda) no bloco', () => {
    expect(videoFullBleed({ ...legacy, video_card: { full_bleed: true } })).toBe(true);
    expect(videoFullBleed({ ...legacy, style: { bg: '' }, video_card: { full_bleed: true } })).toBe(false);
    expect(videoFullBleed({ ...createCustomSection('faq'), style: { bg: '#440125' }, video_card: { full_bleed: true } })).toBe(false);
  });

  it('destaques vazios ou ocultos não aparecem e o máximo é 6', () => {
    const s = { ...legacy, video_card: { highlights: [{ id: '1', text: '5 modos de lavagem' }, { id: '2', text: '  ' }, { id: '3', text: 'Oculto', hidden: true }] } };
    expect(visibleVideoHighlights(resolveVideoCard(s)).map(h => h.text)).toEqual(['5 modos de lavagem']);
    const seven = Array.from({ length: 7 }, (_, i) => ({ id: String(i), text: 'x' }));
    expect(customSectionSchema.safeParse({ ...legacy, video_card: { highlights: seven } }).success).toBe(false);
  });

  it('seção nova mostra só o botão de play e nasce com tamanho ajustável', () => {
    const s = createCustomSection('videos');
    expect(s.controls).toBe(false);
    expect(resolveVideoCard(s).size).toBe(62);
    expect(resolveVideoCard(s).full_bleed).toBe(false);
  });

  it('visual premium de vídeo muda só a aparência', () => {
    const s = { ...legacy, eyebrow: 'Conheça', subtitle: 'Desc', layout: 'carousel' as const, video_card: { size: 45, full_bleed: true, highlights: [{ id: '1', text: 'Rápida' }] } };
    const next = applyVideoPremiumLook(s);
    expect(next.items).toEqual(s.items);
    expect([next.title, next.eyebrow, next.subtitle, next.layout]).toEqual(['Veja', 'Conheça', 'Desc', 'carousel']);
    expect(next.video_card?.highlights).toEqual(s.video_card.highlights);
    expect(next.video_card?.size).toBe(45);
    expect(next.video_card?.full_bleed).toBe(true);
    expect(next.style?.bg).toBe('#440125');
  });
});

describe('Avaliações de Clientes', () => {
  it('nasce vazia, em carrossel, sem depoimentos inventados', async () => {
    const m = await import('./product-custom-page');
    const s = m.createCustomSection('reviews');
    expect(s.items).toEqual([]);
    expect(s.layout).toBe('carousel');
    expect(m.customSectionSchema.safeParse(s).success).toBe(true);
  });
  it('mostra no máximo 10 e ignora sem nome/depoimento ou ocultas', async () => {
    const m = await import('./product-custom-page');
    const full = Array.from({ length: 12 }, (_, i) => ({ id: `r${i}`, name: 'Ana', text: 'Boa' }));
    expect(m.visibleItems({ ...m.createCustomSection('reviews'), items: full }).length).toBe(10);
    const s = { ...m.createCustomSection('reviews'), items: [{ id: 'a', name: '', text: 'x' }, { id: 'b', name: 'B', text: 'y', hidden: true }, { id: 'c', name: 'C', text: 'z' }] };
    expect(m.visibleItems(s).map(i => i.id)).toEqual(['c']);
  });
  it('nota fica entre 1 e 5 e selo verificado nunca é fictício', async () => {
    const m = await import('./product-custom-page');
    expect(m.reviewRating(9)).toBe(5); expect(m.reviewRating(0)).toBe(1); expect(m.reviewRating(undefined)).toBe(5);
    expect(m.reviewVerified({ id: 'x', name: 'A', text: 'B' })).toBe(false);
  });
});

describe('Selo Comprador verificado (Avaliações de Clientes)', async () => {
  const m = await import('./product-custom-page');
  const STORE = '44444444-4444-4444-8444-444444444444';
  const OTHER_STORE = '55555555-5555-4555-8555-555555555555';
  const ORDER = '66666666-6666-4666-8666-666666666666';
  const ORDER2 = '77777777-7777-4777-8777-777777777777';
  const paid = { id: ORDER, store_id: STORE, product_id: MINI, status: 'pago', customer_name: 'Letícia Ribeiro Souza' };
  const pageWith = (items: Array<Record<string, unknown>>): ProductPages => ({ [MINI]: { mode: 'custom', sections: [{ ...m.createCustomSection('reviews'), items: items as never }] } });
  const itemsOf = (pages: ProductPages | undefined) => pages?.[MINI]?.sections[0]?.items ?? [];

  it('sem pedido confirmado o selo fica oculto', () => {
    expect(m.reviewVerified({ id: 'a', name: 'Ana', text: 'Ótimo' })).toBe(false);
    expect(m.reviewVerified({ id: 'a', name: 'Ana', text: 'Ótimo', purchase_verified: true })).toBe(false);
    expect(m.reviewVerified({ id: 'a', name: 'Ana', text: 'Ótimo', purchase_verified: true, purchase_order_id: ORDER })).toBe(true);
  });
  it('avaliação da Shopee nunca recebe o selo e mostra a origem', () => {
    const it = { id: 'a', name: 'Ana', text: 'x', source: 'shopee' as const, purchase_verified: true, purchase_order_id: ORDER };
    expect(m.reviewVerified(it)).toBe(false);
    expect(m.reviewSourceLabel(it)).toBe('Avaliação publicada na Shopee');
    expect(m.reviewSourceLabel({ id: 'b' })).toBeNull();
  });
  it('pedido precisa estar pago, ser desta loja e deste produto e ter o mesmo primeiro nome', () => {
    expect(m.checkReviewPurchase(paid, STORE, MINI, 'leticia R.')).toBe('ok');
    expect(m.checkReviewPurchase(null, STORE, MINI, 'Letícia')).toBe('not_found');
    expect(m.checkReviewPurchase({ ...paid, store_id: OTHER_STORE }, STORE, MINI, 'Letícia')).toBe('other_store');
    expect(m.checkReviewPurchase({ ...paid, product_id: LAVA }, STORE, MINI, 'Letícia')).toBe('other_product');
    expect(m.checkReviewPurchase({ ...paid, status: 'aguardando_pagamento' }, STORE, MINI, 'Letícia')).toBe('not_paid');
    expect(m.checkReviewPurchase({ ...paid, status: 'cancelado' }, STORE, MINI, 'Letícia')).toBe('not_paid');
    expect(m.checkReviewPurchase(paid, STORE, MINI, 'Sofia')).toBe('name_mismatch');
    expect(m.checkReviewPurchase(paid, STORE, MINI, '')).toBe('name_mismatch');
  });
  it('na publicação o selo sem comprovação é removido e o resto da avaliação fica igual', () => {
    const pages = pageWith([
      { id: 'r1', name: 'Letícia', text: 'Funciona', rating: 5, purchase_order_id: ORDER, purchase_verified: true },
      { id: 'r2', name: 'Sofia', text: 'Essencial', purchase_order_id: ORDER2, purchase_verified: true },
      { id: 'r3', name: 'Marcos', text: 'Superou' },
    ]);
    expect(m.reviewPurchaseOrderIds(pages).sort()).toEqual([ORDER, ORDER2].sort());
    const out = itemsOf(m.applyReviewPurchaseChecks(pages, STORE, [paid]));
    expect(out[0]?.purchase_verified).toBe(true);
    expect(out[1]?.purchase_verified).toBeUndefined();
    expect(out[1]).toMatchObject({ name: 'Sofia', text: 'Essencial' });
    expect(out[2]).toEqual({ id: 'r3', name: 'Marcos', text: 'Superou' });
  });
  it('um pedido comprova no máximo uma avaliação', () => {
    const pages = pageWith([
      { id: 'r1', name: 'Letícia', text: 'a', purchase_order_id: ORDER, purchase_verified: true },
      { id: 'r2', name: 'Letícia', text: 'b', purchase_order_id: ORDER, purchase_verified: true },
    ]);
    const out = itemsOf(m.applyReviewPurchaseChecks(pages, STORE, [paid]));
    expect(out.map(i => !!i.purchase_verified)).toEqual([true, false]);
  });
  it('visual inicial do selo é lilás com ícone e texto roxos', () => {
    const look = m.resolveReviewsLook(m.createCustomSection('reviews'));
    expect(look).toMatchObject({ verified_bg: '#F3E8FF', verified_icon_color: '#7A0099', verified_color: '#7A0099' });
  });
  it('botão "Mostrar selo na prévia" exibe o selo só no editor, nunca na loja', () => {
    const it = { id: 'a', name: 'Ana', text: 'Ótimo' };
    expect(m.reviewBadgeShown(it, { preview_badge: true }, true)).toBe(true);
    expect(m.reviewBadgeShown(it, { preview_badge: true }, false)).toBe(false);
    expect(m.reviewBadgeShown(it, { preview_badge: false }, true)).toBe(false);
  });
  it('exibição compacta vem ligada com 5 linhas e "Ler mais"; desligada mostra o texto completo', () => {
    const look = m.resolveReviewsLook(m.createCustomSection('reviews'));
    expect(look).toMatchObject({ compact: true, read_more: true, text_lines: 5, media_ratio: '1/1' });
    expect(m.reviewClampLines(look)).toBe(5);
    expect(m.reviewClampLines({ ...look, read_more: false })).toBeNull();
    expect(m.reviewClampLines({ ...look, compact: false })).toBeNull();
  });
  it('compacta usa a mesma proporção para fotos e vídeos; desligada mantém o formato anterior', () => {
    const look = { compact: true, media_ratio: '4/3' as const };
    expect(m.reviewMediaAspect(look, { media_type: 'video', orientation: 'vertical' })).toBe('4 / 3');
    expect(m.reviewMediaAspect(look, { media_type: 'image' })).toBe('4 / 3');
    expect(m.reviewMediaAspect({ ...look, compact: false }, { media_type: 'image' })).toBe('4 / 5');
    expect(m.reviewMediaAspect({ ...look, compact: false }, { media_type: 'video', orientation: 'vertical' })).toBe('9 / 16');
  });
  it('selo "Avaliação de cliente" aparece na loja quando ligado, sem virar "Comprador verificado"', () => {
    const it = { id: 'a', name: 'Ana', text: 'Ótimo' };
    expect(m.reviewBadgeKind(it, { preview_badge: false, customer_badge: true }, false)).toBe('customer');
    expect(m.reviewBadgeKind(it, { preview_badge: false, customer_badge: false }, false)).toBeNull();
    expect(m.reviewBadgeKind({ ...it, purchase_verified: true, purchase_order_id: ORDER }, { preview_badge: false, customer_badge: true }, false)).toBe('verified');
    expect(m.CUSTOMER_BADGE_TEXT).toBe('Avaliação de cliente');
  });
  it('texto do selo é editável, mas não pode afirmar compra comprovada', () => {
    expect(m.customerBadgeText({ customer_badge_text: 'Cliente satisfeito' })).toBe('Cliente satisfeito');
    expect(m.customerBadgeText({ customer_badge_text: '' })).toBe('Avaliação de cliente');
    expect(m.customerBadgeText({ customer_badge_text: 'Compra Verificada' })).toBe('Avaliação de cliente');
    expect(m.customerBadgeText({ customer_badge_text: 'Comprador comprovado' })).toBe('Avaliação de cliente');
    expect(m.customerBadgeTextProblem('Recomenda o produto')).toBeNull();
  });
  it('publicação mantém o selo "Avaliação de cliente" ligado', () => {
    const pages: ProductPages = { [MINI]: { mode: 'custom', sections: [{ ...m.createCustomSection('reviews'), reviews_look: { customer_badge: true }, items: [{ id: 'a', name: 'Ana', text: 'x' }] }] } };
    expect(m.applyReviewPurchaseChecks(pages, STORE, [])?.[MINI]?.sections[0]?.reviews_look).toEqual({ customer_badge: true });
  });
  it('publicação descarta a visualização do selo', () => {
    const pages: ProductPages = { [MINI]: { mode: 'custom', sections: [{ ...m.createCustomSection('reviews'), reviews_look: { preview_badge: true, card_bg: '#ffffff' }, items: [{ id: 'a', name: 'Ana', text: 'x' }] }] } };
    const look = m.applyReviewPurchaseChecks(pages, STORE, [])?.[MINI]?.sections[0]?.reviews_look;
    expect(look).toEqual({ card_bg: '#ffffff' });
  });
});


describe('campo único de Detalhes do produto', () => {
  it('moves every product section into Details while preserving list order, edits, visibility and page settings', () => {
    const first = { ...createCustomSection('image_text'), id: 'a', anchor: 'after_purchase' as const, title: 'Meu título', hidden: true };
    const second = { ...createCustomSection('faq'), id: 'b', anchor: 'after_description' as const };
    const source = { mode: 'default' as const, bg: '#ffffff', sections: [first, second] };
    const normalized = normalizeProductDetailsPage(source)!;
    expect(normalized.mode).toBe('default');
    expect(normalized.bg).toBe('#ffffff');
    expect(normalized.sections).toEqual([{ ...first, anchor: 'description_start' }, { ...second, anchor: 'description_start' }]);
    expect(source.sections[0]!.anchor).toBe('after_purchase');
    expect(normalizeProductDetailsPage(normalized)).toBe(normalized);
    expect(normalizeProductDetailsPage(null)).toBeNull();
  });
});


describe('tamanhos compactos em Detalhes do produto', () => {
  it('reduces legacy large headings and copy while keeping content and other style settings intact', () => {
    const section = { ...createCustomSection('image_text'), title: 'Meu título', text: 'Meu texto', style: { title_size: 32, text_size: 18, title_color: '#652541', radius: 24 } };
    expect(resolveStyle(section)).toMatchObject({ title_size: 20, text_size: 14, title_color: '#652541', radius: 24 });
    expect(section.style.title_size).toBe(32);
    expect(section.title).toBe('Meu título');
    expect(resolveItemTitleSize({ ...section, item_title_size: 23 }, 20)).toBe(16);
  });

  it('honors an explicit new local size choice instead of making the size controls ineffective', () => {
    const section = { ...createCustomSection('benefits'), item_title_size: 22, style: { font_size_mode: 'custom' as const, title_size: 28, text_size: 18 } };
    expect(resolveStyle(section)).toMatchObject({ title_size: 28, text_size: 18 });
    expect(resolveItemTitleSize(section, 20)).toBe(22);
    expect(productPagesSchema.parse({ [MINI]: { mode: 'custom', sections: [section] } })[MINI]?.sections[0]?.style?.font_size_mode).toBe('custom');
  });
});
