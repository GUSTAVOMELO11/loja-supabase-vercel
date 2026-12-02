import { describe, expect, it } from 'vitest';
import { galleryCardStyle, productGallerySchema, resolveGalleryCard } from './product-gallery';

describe('card da Galeria de imagens', () => {
  it('sem configuração usa o card padrão da galeria com miniaturas', () => {
    expect(galleryCardStyle(resolveGalleryCard(undefined))).toEqual({ background: '#ffffff', border: '1px solid #e5e5e5', borderRadius: 16 });
  });

  it('aplica cor de fundo, cor e espessura da borda e arredondamento escolhidos', () => {
    const card = resolveGalleryCard({ card: { bg: '#fafafa', border_color: '#440125', border_width: 2, radius: 24 } });
    expect(galleryCardStyle(card)).toEqual({ background: '#fafafa', border: '2px solid #440125', borderRadius: 24 });
  });

  it('espessura 0 remove a borda', () => {
    expect(galleryCardStyle(resolveGalleryCard({ card: { border_width: 0 } })).border).toBe('none');
  });

  it('padrão ao ligar: fundo branco, borda fina cinza e cantos suaves', () => {
    expect(galleryCardStyle(resolveGalleryCard({ card: {} }))).toEqual({ background: '#ffffff', border: '1px solid #e5e5e5', borderRadius: 16 });
  });

  it('configurações antigas não podem restaurar o modelo removido', () => {
    expect(productGallerySchema.parse({ layout: 'classic' }).layout).toBe('thumbs');
    expect(productGallerySchema.parse({ layout: 'thumbs' }).layout).toBe('thumbs');
    expect(productGallerySchema.parse({ layout: 'grade' }).layout).toBe('thumbs');
  });

  it('modelo com miniaturas sempre usa o card com os mesmos controles', () => {
    const old = productGallerySchema.parse({ layout: 'classic', card: { enabled: false, radius: 20 }, badge: { enabled: true, text: 'Antigo' }, product_badges: { old: { text: 'Antigo' } } });
    expect(galleryCardStyle(resolveGalleryCard(old)).borderRadius).toBe(20);
    expect(old.card).not.toHaveProperty('enabled');
    expect(old).not.toHaveProperty('badge');
    expect(old).not.toHaveProperty('product_badges');
  });

  it('rejeita valores fora dos limites', () => {
    expect(productGallerySchema.safeParse({ card: { border_width: 7 } }).success).toBe(false);
    expect(productGallerySchema.safeParse({ card: { radius: 41 } }).success).toBe(false);
    expect(productGallerySchema.safeParse({ card: { bg: 'red' } }).success).toBe(false);
  });
});
