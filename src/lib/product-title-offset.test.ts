import { describe, it, expect } from 'vitest';
import { resolveTitleOffset, splitTitleOffset, productTitleSchema } from './product-title';
describe('distância galeria → nome', () => {
  it('sem configuração mantém layout atual', () => expect(resolveTitleOffset(undefined)).toEqual({ custom: false, mobile: 40, desktop: 72 }));
  it('celular independente do computador', () => expect(resolveTitleOffset({ offset: { mobile: 8 } })).toEqual({ custom: true, mobile: 8, desktop: 72 }));
  it('0 cola no topo', () => expect(splitTitleOffset(0)).toEqual({ pt: 0, mt: 0 }));
  it('limite celular 40', () => expect(productTitleSchema.safeParse({ offset: { mobile: 41 } }).success).toBe(false));
});
