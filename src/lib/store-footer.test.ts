import { describe, expect, it } from 'vitest';
import { companyLines, createDefaultFooter, createFooterLink, createFooterSocial, createFooterTab, footerLinkHref, footerPhoneHref, footerTrackingHref, missingLegalFields, normalizeFooter, resolveFooterTracking, socialHref, storeFooterSchema, visibleImages, visibleSocials } from './store-footer';

const store = { slug: 'nova-loja', footer_logo_url: null, logo_url: null, footer_text: null, tagline: null, support_email: 'contato@nova-loja.com', whatsapp: null };

describe('rodapé premium', () => {
  it('lojas sem configuração continuam com o rodapé clássico', () => {
    expect(normalizeFooter(undefined)).toBeNull();
  });
  it('modelo inicial é vinho/roxo e não inventa redes, imagens nem dados da empresa', () => {
    const f = createDefaultFooter(store);
    expect(storeFooterSchema.safeParse(f).success).toBe(true);
    expect(f.appearance.bg_mode).toBe('gradient');
    expect(f.socials.items).toEqual([]);
    expect(f.payments.items).toEqual([]);
    expect(f.trust.items).toEqual([]);
    expect(f.partners.items).toEqual([]);
    expect(f.company.fields.cnpj.value).toBe('');
    expect(f.company.fields.email.value).toBe('contato@nova-loja.com');
    expect(f.slogan.enabled).toBe(false);
  });
  it('abas vinculam páginas reais da loja selecionada', () => {
    const link = createFooterLink({ target: 'page', page: 'privacy', label: 'Privacidade' });
    expect(footerLinkHref(link, { slug: 'nova-loja' })).toBe('/politica-de-privacidade?loja=nova-loja');
    expect(footerLinkHref({ ...link, page: 'tracking' }, { slug: 'principal' })).toBe('/rastrear-pedido');
    expect(footerLinkHref({ ...link, page: 'collection:x' }, { slug: 'nova-loja' }, [])).toBeNull();
    expect(footerLinkHref({ ...link, page: 'collection:c1' }, { slug: 'nova-loja' }, [{ id: 'c1', title: 'Cozinha', enabled: true, product_ids: [], slug: 'cozinha' }])).toBe('/colecao/cozinha');
  });
  it('bloqueia links inseguros', () => {
    expect(footerLinkHref(createFooterLink({ url: 'javascript:alert(1)' }), store)).toBeNull();
    const tab = { ...createFooterTab('Ajuda'), links: [createFooterLink({ label: 'x', url: 'javascript:alert(1)' })] };
    expect(storeFooterSchema.safeParse({ ...createDefaultFooter(store), tabs: { ...createDefaultFooter(store).tabs, items: [tab] } }).success).toBe(false);
  });
  it('redes sociais sem link válido ou ocultas não aparecem', () => {
    const ok = { ...createFooterSocial('instagram'), url: 'https://instagram.com/nova-loja' };
    expect(socialHref({ ...ok, url: 'http://instagram.com/nova-loja' })).toBeNull();
    expect(visibleSocials([ok, { ...ok, id: 'b', enabled: false }, { ...ok, id: 'c', url: '' }])).toHaveLength(1);
    expect(socialHref({ ...createFooterSocial('email'), url: 'oi@nova-loja.com' })).toBe('mailto:oi@nova-loja.com');
  });
  it('permite mais de quatro abas', () => {
    const f = createDefaultFooter(store);
    const items = Array.from({ length: 12 }, (_, i) => createFooterTab(`Aba ${i}`));
    expect(storeFooterSchema.safeParse({ ...f, tabs: { ...f.tabs, items } }).success).toBe(true);
  });
  it('dados da empresa respeitam o que o lojista escolheu exibir', () => {
    const f = createDefaultFooter(store);
    const fields = { ...f.company.fields, legal_name: { value: 'Praxy Ltda.', show: true }, cnpj: { value: '00.000.000/0001-00', show: false }, city: { value: 'Fortaleza', show: true }, state: { value: 'CE', show: true } };
    const lines = companyLines(fields);
    expect(lines[0]).toBe('Praxy Ltda.');
    expect(lines.join(' ')).not.toContain('CNPJ');
    expect(lines[1]).toBe('Fortaleza (CE)');
    expect(missingLegalFields(fields)).toEqual(['CNPJ', 'Endereço']);
  });
  it('imagens desativadas ficam fora do rodapé', () => {
    expect(visibleImages([{ id: 'a', url: 'https://x/a.png', alt: '', enabled: false }, { id: 'b', url: 'https://x/b.png', alt: '', enabled: true }]).map(i => i.id)).toEqual(['b']);
  });
  it('completa contatos antigos e preserva a escolha de ocultar cada número ao salvar', () => {
    const footer = createDefaultFooter(store);
    const old = { ...footer, contact: { enabled: true, show_email: true, show_address: true, icon_color: '#e32636' } };
    expect(normalizeFooter(old)?.contact).toMatchObject({ show_phone: true, show_whatsapp: true });
    const saved = storeFooterSchema.parse({ ...footer, contact: { ...footer.contact, show_phone: false, show_whatsapp: false } });
    expect(normalizeFooter(saved)?.contact).toMatchObject({ show_phone: false, show_whatsapp: false });
    expect(storeFooterSchema.safeParse(old).success).toBe(true);
  });
  it('monta os links sem inventar DDD, duplicar DDI ou completar números incompletos', () => {
    expect(footerPhoneHref('9484424529', 'phone')).toBe('tel:9484424529');
    expect(footerPhoneHref('9484424529', 'whatsapp')).toBe('https://wa.me/559484424529');
    expect(footerPhoneHref('+55 (11) 99999-8888', 'whatsapp')).toBe('https://wa.me/5511999998888');
    expect(footerPhoneHref('55999998888', 'whatsapp')).toBe('https://wa.me/5555999998888');
    expect(footerPhoneHref('+351 912 345 678', 'whatsapp')).toBe('https://wa.me/351912345678');
    expect(footerPhoneHref('99999-8888', 'whatsapp')).toBeNull();
    expect(footerPhoneHref('javascript:alert(1234567890)', 'phone')).toBeNull();
  });
  it('mantém o link antigo de outras lojas e prepara somente o cartão aprovado da Praxis', () => {
    const f = createDefaultFooter(store);
    const original = structuredClone(f);
    expect(resolveFooterTracking(f, 'other-store').mode).toBe('link');
    expect(resolveFooterTracking(f, 'eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8').mode).toBe('card');
    expect(f).toEqual(original);
    f.tabs.items = [];
    expect(resolveFooterTracking(f, 'eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8').mode).toBe('link');
  });
  it('preserva modelo, textos e cores após salvar, normalizar e alternar para o link', () => {
    const f = createDefaultFooter(store);
    f.tracking = { mode: 'card', title: 'Meu pedido', description: 'Texto próprio', button_label: 'Consultar entrega', button_bg: '#123456' };
    const saved = normalizeFooter(storeFooterSchema.parse(JSON.parse(JSON.stringify(f))))!;
    expect(resolveFooterTracking(saved)).toMatchObject(f.tracking!);
    saved.tracking!.mode = 'link';
    expect(resolveFooterTracking(normalizeFooter(saved)!, 'eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8')).toMatchObject({ mode: 'link', title: 'Meu pedido', button_bg: '#123456' });
    const { tracking: _tracking, ...old } = createDefaultFooter(store);
    expect(storeFooterSchema.safeParse(old).success).toBe(true);
    expect(footerTrackingHref({ slug: 'nova-loja' })).toBe('/rastrear-pedido?loja=nova-loja');
    expect(footerTrackingHref({ slug: 'outra loja' })).toBe('/rastrear-pedido?loja=outra%20loja');
    expect(footerTrackingHref({ slug: 'principal' })).toBe('/rastrear-pedido');
  });
});
