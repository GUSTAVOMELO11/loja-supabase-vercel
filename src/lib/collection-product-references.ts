/** Missing products are stale references; existing products from another store are forbidden. */
export function cleanCollectionProducts<T extends { product_ids: string[] }>(
  storeId: string,
  collections: T[],
  products: Array<{ id: string; store_id: string | null }>,
): T[] {
  const rows = new Map(products.map(product => [product.id, product]));
  return collections.map(collection => ({
    ...collection,
    product_ids: collection.product_ids.filter(id => {
      const product = rows.get(id);
      if (!product) return false;
      if (product.store_id !== storeId) throw new Error('Produto não encontrado nesta loja.');
      return true;
    }),
  }));
}

export function removeCollectionProduct<T extends { product_ids: string[] }>(collections: T[], productId: string): T[] {
  return collections.map(collection => ({ ...collection, product_ids: collection.product_ids.filter(id => id !== productId) }));
}