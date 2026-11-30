import { describe, it, expect } from 'vitest';
import { pickGalleryBadge, resolveGalleryBadge } from './gallery-badge';

describe('Selo individual do produto', () => {
  const global = { enabled: true, text: 'GERAL' };
  it('selo do produto vence o geral', () => {
    expect(resolveGalleryBadge(pickGalleryBadge(global, undefined, 'a', { enabled: true, text: 'MAIS VENDIDO' }))?.text).toBe('MAIS VENDIDO');
  });
  it('selo do produto desligado esconde o selo neste produto', () => {
    expect(resolveGalleryBadge(pickGalleryBadge(global, undefined, 'a', { enabled: false, text: 'X' }))).toBeNull();
  });
  it('sem selo próprio usa o padrão; padrão desligado não cria selo', () => {
    expect(resolveGalleryBadge(pickGalleryBadge(global, undefined, 'b', undefined))?.text).toBe('GERAL');
    expect(resolveGalleryBadge(pickGalleryBadge(undefined, undefined, 'b', undefined))).toBeNull();
  });
});
