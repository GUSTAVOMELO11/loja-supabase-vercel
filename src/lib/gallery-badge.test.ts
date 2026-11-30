import { describe, expect, it } from 'vitest';
import { badgeBackground, galleryBadgeSchema, keepStoreProductBadges, pickGalleryBadge, resolveGalleryBadge } from './gallery-badge';

const A = '11111111-1111-4111-8111-111111111111', B = '22222222-2222-4222-8222-222222222222';
describe('Selo Promocional da Galeria', () => {
  it('ausente ou desligado não mostra selo', () => {
    expect(resolveGalleryBadge(undefined)).toBeNull();
    expect(resolveGalleryBadge({ enabled: false, text: 'OFERTA' })).toBeNull();
  });
  it('sem texto digitado não mostra nada (nada automático)', () => {
    expect(resolveGalleryBadge({ enabled: true })).toBeNull();
    expect(resolveGalleryBadge({ enabled: true, text: '   ' })).toBeNull();
  });
  it('mostra o texto do lojista com padrões', () => {
    const b = resolveGalleryBadge({ enabled: true, text: 'ÚLTIMAS 2', mobile: { left: 4 } })!;
    expect(b.text).toBe('ÚLTIMAS 2'); expect(b.icon).toBe('flame'); expect(b.mobile.left).toBe(4); expect(b.desktop.left).toBe(18);
  });
  it('sem ícone fica sem ícone', () => { expect(resolveGalleryBadge({ enabled: true, text: 'X', icon: null })!.icon).toBeNull(); });
  it('selo do produto substitui só aquele produto', () => {
    const g = { enabled: true, text: 'GERAL' }, per = { [A]: { enabled: true, text: 'SÓ A' } };
    expect(pickGalleryBadge(g, per, A)?.text).toBe('SÓ A');
    expect(pickGalleryBadge(g, per, B)?.text).toBe('GERAL');
  });
  it('publicação descarta selos de produtos de outra loja', () => {
    expect(Object.keys(keepStoreProductBadges({ [A]: {}, [B]: {} }, [A]))).toEqual([A]);
  });
  it('transparência e limites', () => {
    expect(badgeBackground('#ff0000', 50)).toBe('rgba(255, 0, 0, 0.5)');
    expect(galleryBadgeSchema.safeParse({ text: 'x'.repeat(41) }).success).toBe(false);
  });
});

import { badgeEffects as _fx, resolveGalleryBadge as _r } from './gallery-badge';
describe('efeitos do selo', () => {
  it('sem efeitos ligados mantém o visual atual', () => {
    const b = _r({ enabled: true, text: 'MAIS VENDIDO' })!;
    const fx = _fx(b);
    expect(fx.iconFilter).toBeUndefined(); expect(fx.textShadow).toBeUndefined();
    expect(fx.boxShadow).toBe('0 4px 14px rgba(0,0,0,0.140)');
    expect(b.icon_pulse).toBe(false);
  });
  it('brilho do ícone e do texto usam cor e intensidade', () => {
    const fx = _fx(_r({ enabled: true, text: 'X', icon_glow: true, icon_glow_color: '#ff0000', icon_glow_intensity: 10, icon_glow_opacity: 50, text_glow: true, text_glow_color: '#00ff00', text_glow_intensity: 4 })!);
    expect(fx.iconFilter).toBe('drop-shadow(0 0 10px rgba(255, 0, 0, 0.5))');
    expect(fx.textShadow).toBe('0 0 4px #00ff00');
  });
});
