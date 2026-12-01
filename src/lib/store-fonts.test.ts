import { describe, it, expect, vi } from 'vitest';
vi.mock('../assets/fonts/poppins/poppins.css?url', () => ({ default: '/assets/poppins-test.css' }));
import { customFontFamilies, effectiveProductTitle, storeTypographySchema, typographyCss, typographyFontsHref, hasAppliedTypography, SUGGESTED_TYPOGRAPHY, FONT_FAMILIES, FONT_OPTIONS, TYPOGRAPHY_ROLES } from './store-fonts';

describe('Central de Fontes', () => {
  it('herança separa títulos, subtítulos, textos e botões por variáveis vivas da loja', () => {
    expect(customFontFamilies('display')).toEqual({ body: 'var(--store-font-body, var(--font-sn-body))', heading: 'var(--store-font-heading, var(--font-sn-display))', subheading: 'var(--store-font-subheading, var(--store-font-body, var(--font-sn-body)))', button: 'var(--store-font-button, var(--store-font-body, var(--font-sn-body)))' });
  });
  it('seleção explícita da fonte de textos usa essa família também nos títulos', () => {
    expect(customFontFamilies('body').heading).toBe('var(--store-font-body, var(--font-sn-body))');
  });
  it('Poppins explícita preserva sua família em todos os papéis locais', () => {
    expect(Object.values(customFontFamilies('poppins'))).toEqual(Array(4).fill('"Poppins", ui-sans-serif, system-ui, sans-serif'));
  });
  it('Outfit explícita fica restrita aos papéis da seção, sem alterar a tipografia global', () => {
    expect(Object.values(customFontFamilies('outfit'))).toEqual(Array(4).fill('"Outfit", ui-sans-serif, system-ui, sans-serif'));
    expect(typographyCss({})).toBe('');
  });
  it('Plus Jakarta Sans disponibiliza exatamente os pesos 400, 500, 600, 700 e 800', () => {
    expect(FONT_FAMILIES.find(f => f.id === 'plus-jakarta-sans')?.weights).toEqual([400, 500, 600, 700, 800]);
    expect(FONT_OPTIONS.find(f => f.id === 'plus-jakarta-sans')?.family).toBe('plus-jakarta-sans');
  });
  it('Plus Jakarta Sans preserva escolha e peso em todos os papéis após serialização', () => {
    for (const role of TYPOGRAPHY_ROLES) {
      for (const weight of [400, 500, 600, 700, 800]) {
        const value = { [role]: { font: 'plus-jakarta-sans', weight } };
        expect(storeTypographySchema.parse(JSON.parse(JSON.stringify(value)))).toEqual(value);
      }
    }
  });
  it('Plus Jakarta Sans só é carregada quando escolhida, uma única vez e com display swap', () => {
    expect(typographyFontsHref(undefined)).toBeNull();
    expect(typographyFontsHref({body: {font: 'inter'}})).not.toContain('Jakarta');
    const href = typographyFontsHref({heading: {font: 'plus-jakarta-sans'}, body: {font: 'plus-jakarta-sans'}}) ?? '';
    expect(href).toBe('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:ital,wght@0,400..800;1,400..800&display=swap');
  });
  it('sem tipografia configurada a loja não recebe nenhuma regra de fonte', () => {
    expect(typographyCss(undefined)).toBe('');
    expect(typographyCss({ saved: [{ id: 'a', name: 'Elegante', roles: SUGGESTED_TYPOGRAPHY }] })).toBe('');
    expect(typographyCss({ heading: { font: 'current' }, body: { font: 'current' } })).toBe('');
  });
  it('cada papel muda somente seus próprios elementos', () => {
    const css = typographyCss({ heading: { font: 'playfair-display' } });
    expect(css).toContain(':is(h1,h2,h3){font-family:"Playfair Display"');
    expect(css).not.toContain('h4');
    expect(css).not.toContain('button');
  });
  it('Montserrat SemiBold aplica peso 600 nos botões', () => {
    expect(typographyCss({ button: { font: 'montserrat-semibold' } })).toMatch(/button.*font-weight:600/);
  });
  it('tamanho, altura da linha e espaçamento só entram quando escolhidos', () => {
    expect(typographyCss({ heading: { font: 'inter' } })).not.toMatch(/font-size|line-height|letter-spacing/);
    const css = typographyCss({ body: { font: 'inter', size: 15, line_height: 1.6, letter_spacing: 0.02 } });
    expect(css).toContain('font-size:15px');
    expect(css).toContain('line-height:1.6');
    expect(css).toContain('letter-spacing:0.02em');
  });
  it('carrega somente as famílias escolhidas', () => {
    const href = typographyFontsHref({ heading: { font: 'playfair-display' }, body: { font: 'current' } }) ?? '';
    expect(href).toContain('Playfair+Display');
    expect(href).not.toContain('Montserrat');
    expect(typographyFontsHref({ body: { font: 'current' } })).toBeNull();
  });
  it('a publicação rejeita fontes fora da biblioteca e preserva combinações salvas', () => {
    expect(() => storeTypographySchema.parse({ heading: { font: 'comic-sans' } })).toThrow();
    const parsed = storeTypographySchema.parse({ ...SUGGESTED_TYPOGRAPHY, saved: [{ id: 'x1', name: 'Moderna', roles: { body: { font: 'inter' } } }] });
    expect(parsed.saved?.[0]?.name).toBe('Moderna');
    expect(hasAppliedTypography(parsed)).toBe(true);
  });
  it('Helvetica Neue e Arial usam a fonte do aparelho e não baixam nenhum arquivo', () => {
    expect(typographyFontsHref({ heading: { font: 'helvetica-neue' }, body: { font: 'arial' } })).toBeNull();
    const href = typographyFontsHref({ heading: { font: 'helvetica-neue' }, body: { font: 'inter' } }) ?? '';
    expect(href).toContain('Inter');
    expect(href).not.toContain('Helvetica');
    expect(typographyCss({ heading: { font: 'arial' } })).toContain('font-family:Arial,');
  });
  it('a biblioteca não tem fontes duplicadas e Helvetica Neue não anuncia SemiBold', () => {
    const names = FONT_FAMILIES.map(f => f.name);
    expect(new Set(names).size).toBe(names.length);
    expect(names.filter(n => n === 'Inter')).toHaveLength(1);
    expect(FONT_FAMILIES.find(f => f.id === 'helvetica-neue')?.weights).not.toContain(600);
    expect(FONT_FAMILIES.find(f => f.id === 'arial')?.weights).toEqual([400, 700]);
  });
  it('a fonte dos preços muda somente os elementos de preço', () => {
    const css = typographyCss({ price: { font: 'inter', weight: 600 } });
    expect(css).toContain('[data-price]{font-family:"Inter"');
    expect(css).toContain('font-weight:600');
    expect(css).not.toContain('h1');
    expect(typographyCss({ price: { font: 'current' } })).toBe('');
  });
  it('Poppins está disponível com os pesos 300 a 900 sem mudar fontes já aplicadas', () => {
    const poppins = FONT_FAMILIES.find(f => f.id === 'poppins');
    expect(poppins?.weights).toEqual([300, 400, 500, 600, 700, 800, 900]);
    expect(storeTypographySchema.safeParse({ heading: { font: 'poppins', weight: 800 } }).success).toBe(true);
    const href = typographyFontsHref({ heading: { font: 'poppins', weight: 800 } }) ?? '';
    expect(href).toContain('poppins');
    expect(href).not.toContain('fonts.googleapis.com');
    const mixed = typographyFontsHref({ heading: { font: 'poppins', weight: 800 }, body: { font: 'inter' } }) ?? '';
    expect(mixed).toContain('fonts.googleapis.com');
    for (const w of [300, 400, 500, 600, 700, 800, 900]) expect(mixed).toContain(`0,${w}`);
    expect(typographyCss({ heading: { font: 'poppins', weight: 300 } })).toContain('font-family:"Poppins"');
    expect(typographyCss({ heading: { font: 'poppins', weight: 300 } })).toContain('font-weight:300');
    expect(typographyFontsHref({ heading: { font: 'inter' } })).not.toContain('Poppins');
    expect(typographyCss(undefined)).toBe('');
  });
  it('nome do produto herda fonte e peso dos títulos quando não há configuração própria', () => {
    const css = typographyCss({ heading: { font: 'poppins', weight: 800, size: 23 } });
    expect(css).toContain('[data-product-title]{font-family:"Poppins", ui-sans-serif, system-ui, sans-serif !important;font-weight:800 !important}');
    expect(css).not.toMatch(/\[data-product-title\][^}]*font-size/);
  });
  it('"Título do produto" próprio vence os títulos e não muda os demais títulos', () => {
    const t = { heading: { font: 'poppins', weight: 800 }, product_title: { font: 'inter', weight: 600 } };
    expect(effectiveProductTitle(t)).toMatchObject({ family: { id: 'inter' }, weight: 600 });
    const css = typographyCss(t);
    expect(css).toContain(':is(h1,h2,h3){font-family:"Poppins"');
    expect(css).toContain('[data-product-title]{font-family:"Inter", ui-sans-serif, system-ui, sans-serif !important;font-weight:600 !important}');
  });
  it('"Mesma fonte dos títulos" com peso próprio troca só o peso', () => {
    expect(effectiveProductTitle({ heading: { font: 'poppins', weight: 800 }, product_title: { font: 'current', weight: 500 } })).toMatchObject({ family: { id: 'poppins' }, weight: 500 });
  });
  it('sem títulos nem título do produto configurados, o nome do produto não recebe regra', () => {
    expect(typographyCss({ body: { font: 'inter' } })).not.toContain('data-product-title');
    expect(typographyCss({ product_title: { font: 'current' } })).toBe('');
  });
  it('a fonte do título do produto é baixada e validada na publicação', () => {
    expect(typographyFontsHref({ product_title: { font: 'poppins' } })).toContain('poppins');
    expect(() => storeTypographySchema.parse({ product_title: { font: 'comic-sans' } })).toThrow();
  });
});
