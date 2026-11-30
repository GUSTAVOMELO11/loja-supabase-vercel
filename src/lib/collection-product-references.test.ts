import { describe, expect, it } from 'vitest';
import { cleanCollectionProducts, removeCollectionProduct } from './collection-product-references';

describe('Referências de produtos nas coleções', () => {
  it('descarta o produto excluído sem perder coleção, estilo ou ordem dos produtos existentes', () => {
    const collections = [{ id: 'c1', title: 'Cozinha', icon: 'fan', product_ids: ['b', 'deleted', 'a'] }];
    expect(cleanCollectionProducts('nova-loja', collections, [{ id: 'a', store_id: 'nova-loja' }, { id: 'b', store_id: 'nova-loja' }]))
      .toEqual([{ id: 'c1', title: 'Cozinha', icon: 'fan', product_ids: ['b', 'a'] }]);
    expect(collections[0]?.product_ids).toEqual(['b', 'deleted', 'a']);
  });
  it('continua rejeitando produtos existentes de outra loja', () => {
    expect(() => cleanCollectionProducts('nova-loja', [{ product_ids: ['foreign'] }], [{ id: 'foreign', store_id: 'dona' }]))
      .toThrow('Produto não encontrado nesta loja.');
  });
  it('remove o produto excluído de todas as coleções sem excluir as coleções', () => {
    expect(removeCollectionProduct([{ id: 'c1', product_ids: ['deleted', 'a'] }, { id: 'c2', product_ids: ['deleted'] }], 'deleted'))
      .toEqual([{ id: 'c1', product_ids: ['a'] }, { id: 'c2', product_ids: [] }]);
  });
});