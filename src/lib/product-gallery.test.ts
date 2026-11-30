import { describe, expect, it } from 'vitest';
import { effectiveGalleryCard, galleryCardStyle, galleryLayout, productGallerySchema, resolveGalleryCard } from './product-gallery';

describe('card da Galeria de imagens', () => {
  it('sem configuração mantém a galeria atual (sem card)', () => {
    expect(resolveGalleryCard(undefined).enabled).toBe(false);
    expect(galleryCardStyle(resolveGalleryCard(undefined))).toBeNull();
  });

  it('aplica cor de fundo, cor e espessura da borda e arredondamento escolhidos', () => {
    const card = resolveGalleryCard({ card: { enabled: true, bg: '#fafafa', border_color: '#440125', border_width: 2, radius: 24 } });
    expect(galleryCardStyle(card)).toEqual({ background: '#fafafa', border: '2px solid #440125', borderRadius: 24 });
  });

  it('espessura 0 remove a borda', () => {
    expect(galleryCardStyle(resolveGalleryCard({ card: { enabled: true, border_width: 0 } }))?.border).toBe('none');
  });

  it('padrão ao ligar: fundo branco, borda fina cinza e cantos suaves', () => {
    expect(galleryCardStyle(resolveGalleryCard({ card: { enabled: true } }))).toEqual({ background: '#ffffff', border: '1px solid #e5e5e5', borderRadius: 16 });
  });

  it('modelo com miniaturas é opcional; ausente mantém o clássico', () => {
    expect(galleryLayout(undefined)).toBe('classic');
    expect(galleryLayout({ layout: 'thumbs' })).toBe('thumbs');
    expect(productGallerySchema.safeParse({ layout: 'grade' }).success).toBe(false);
  });

  it('modelo com miniaturas sempre usa o card com os mesmos controles', () => {
    expect(galleryCardStyle(effectiveGalleryCard({ layout: 'thumbs', card: { radius: 20 } }))?.borderRadius).toBe(20);
    expect(galleryCardStyle(effectiveGalleryCard({ layout: 'classic' }))).toBeNull();
  });

  it('rejeita valores fora dos limites', () => {
    expect(productGallerySchema.safeParse({ card: { border_width: 7 } }).success).toBe(false);
    expect(productGallerySchema.safeParse({ card: { radius: 41 } }).success).toBe(false);
    expect(productGallerySchema.safeParse({ card: { bg: 'red' } }).success).toBe(false);
  });
});
