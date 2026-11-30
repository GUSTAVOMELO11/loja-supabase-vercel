import { describe, expect, it } from 'vitest';
import { createHomeSection, homeSectionSchema, orderedHomeIds, removeHomeSection, reorderIds } from './home-sections';
import { serviceContactHref, DEFAULT_SERVICE_LOCATOR } from './service-locator';

describe('Localizar Assistência Técnica', () => {
  it('nasce com os textos padrão pedidos e sem afirmar rede credenciada', () => {
    const s = createHomeSection('service-locator');
    expect(s.title).toBe('Encontre uma Assistência Técnica');
    expect(s.locator?.search_placeholder).toBe('Digite sua cidade ou CEP');
    expect(s.locator?.button_label).toBe('Buscar');
    expect(`${s.subtitle} ${s.locator?.card_title} ${s.locator?.card_description}`).not.toMatch(/credenciad|todo o brasil/i);
  });
  it('não tem contato configurado por padrão e não gera números fictícios', () => {
    expect(DEFAULT_SERVICE_LOCATOR.contact_value).toBe('');
    expect(serviceContactHref(DEFAULT_SERVICE_LOCATOR)).toBeNull();
    expect(serviceContactHref({contact_type:'whatsapp', contact_value:'55 (11) 91234-5678'})).toBe('https://wa.me/5511912345678');
    expect(serviceContactHref({contact_type:'whatsapp', contact_value:'123'})).toBeNull();
    expect(serviceContactHref({contact_type:'link', contact_value:'javascript:alert(1)'})).toBeNull();
    expect(serviceContactHref({contact_type:'link', contact_value:'/rastrear-pedido'})).toBe('/rastrear-pedido');
  });
  it('salva e restaura as configurações, inclusive ao ocultar', () => {
    const s = createHomeSection('service-locator');
    s.enabled = false; if (s.locator) s.locator.card_title = 'Atendimento';
    const restored = homeSectionSchema.parse(JSON.parse(JSON.stringify(s)));
    expect(restored.enabled).toBe(false);
    expect(restored.locator?.card_title).toBe('Atendimento');
  });
  it('pode ir para logo abaixo do banner e a exclusão remove só esta seção', () => {
    const s = createHomeSection('service-locator', 'loc');
    const badges = createHomeSection('info-badges', 'badges');
    const home = {sections:[badges, s]};
    const order = reorderIds(orderedHomeIds(home), 'loc', 'home-marquee');
    expect(order.indexOf('loc')).toBe(order.indexOf('home-banner') + 1);
    const after = removeHomeSection({...home, section_order:order}, 'loc');
    expect(after.sections?.map(x => x.id)).toEqual(['badges']);
  });
});
