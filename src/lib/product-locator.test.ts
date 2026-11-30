import { describe, expect, it } from 'vitest';
import { productSections } from './theme-editor-registry';
import { createProductInfo } from './product-info';
import {
  createLocatorBlock, createProductLocator, locatorAnchorFromOrder, productLocatorActive, productLocatorSchema,
  productSectionOrderWithLocator,
} from './product-locator';
import { createCustomSection, customSectionSchema, duplicateSection, hasLocatorSection, showStandardLocator, type ProductCustomPage } from './product-custom-page';
import { DEFAULT_SERVICE_LOCATOR } from './service-locator';
import { createHomeSection } from './home-sections';

const base = productSections.map(s => s.id);
const customWith = (hidden = false, mode: ProductCustomPage['mode'] = 'custom'): ProductCustomPage => ({ mode, sections: [{ ...createCustomSection('service_locator'), hidden }] });

describe('Localizar Assistência Técnica na página de produto', () => {
  it('sem adicionar, a seção não existe na página padrão', () => {
    expect(productLocatorActive(undefined)).toBe(false);
    expect(productSectionOrderWithLocator(base, undefined, undefined)).not.toContain('product-locator');
  });

  it('ao adicionar usa a mesma seção e a mesma busca da Página inicial (sem resultados inventados)', () => {
    const cfg = createProductLocator();
    expect(cfg.section.type).toBe('service-locator');
    expect(cfg.section.locator?.unavailable_message).toBe(DEFAULT_SERVICE_LOCATOR.unavailable_message);
    expect(productLocatorSchema.safeParse(cfg).success).toBe(true);
    expect(productLocatorActive(cfg)).toBe(true);
  });

  it('ocultar preserva a configuração e só esconde a seção', () => {
    const cfg = createProductLocator();
    expect(productLocatorActive({ ...cfg, section: { ...cfg.section, enabled: false } })).toBe(false);
  });

  it('entra logo depois do bloco escolhido; no mesmo ponto fica abaixo de Informações e Garantias', () => {
    const order = productSectionOrderWithLocator(base, undefined, { ...createProductLocator(), position: 'price' });
    expect(order[order.indexOf('product-locator') - 1]).toBe('price');
    const both = productSectionOrderWithLocator(base, createProductInfo(), { ...createProductLocator(), position: 'price' });
    expect(both.slice(both.indexOf('price'), both.indexOf('price') + 3)).toEqual(['price', 'product-info', 'product-locator']);
  });

  it('arrastar define a posição pelo bloco fixo imediatamente acima', () => {
    expect(locatorAnchorFromOrder(['header', 'gallery', 'title', 'product-locator', 'rating'])).toBe('title');
    expect(locatorAnchorFromOrder(['header', 'price', 'product-info', 'product-locator', 'benefits'])).toBe('price');
  });

  it('aparência de cada local é independente', () => {
    const a = createLocatorBlock('a'), b = createLocatorBlock('b');
    a.section.section_bg = '#440125';
    expect(b.section.section_bg).toBe('#f3edf9');
  });

  it('new instances clone the home configuration without sharing editable objects', () => {
    const source=createHomeSection('service-locator','home');
    source.title='Atendimento da loja';source.locator!.button_width='full';
    const cfg=createProductLocator(source), block=createLocatorBlock('custom',source);
    expect(cfg.section).toEqual({...source,id:cfg.section.id});
    expect(block.section.id).toBe('custom');
    expect(productLocatorSchema.parse(cfg).home_model_version).toBe(1);
    block.section.locator!.button_width='auto';
    expect(source.locator!.button_width).toBe('full');
  });
});

describe('Localizar Assistência Técnica na Página Personalizada', () => {
  it('nova seção personalizada é válida e guarda a própria aparência', () => {
    const s = createCustomSection('service_locator');
    expect(s.locator?.section.type).toBe('service-locator');
    expect(customSectionSchema.safeParse(s).success).toBe(true);
  });

  it('nunca duas buscas na mesma página: a página personalizada ativa substitui a do modelo padrão', () => {
    const cfg = createProductLocator();
    expect(showStandardLocator(cfg, null)).toBe(true);
    expect(showStandardLocator(cfg, customWith())).toBe(false);
    expect(showStandardLocator(cfg, customWith(true))).toBe(true);
  });

  it('só uma por página personalizada e não pode ser duplicada', () => {
    const page = customWith();
    expect(hasLocatorSection(page)).toBe(true);
    const id = page.sections[0]!.id;
    expect(duplicateSection(page.sections, id)).toHaveLength(1);
  });
});
