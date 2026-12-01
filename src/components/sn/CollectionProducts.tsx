import { StoreHomeLink } from '@/components/store/StoreBranding';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { collectionPageSection, collectionPageSize } from '@/lib/collection-page';
import { collectionSectionBackground } from '@/lib/home-sections';
import { filterCollectionProducts, initialCollectionFilters, resolveCollectionFilters } from '@/lib/collection-filters';
import type { HomeCollection, StoreSettings } from '@/lib/product-types';
import { HomeCollectionSection } from './HomeCollectionSection';
import { CompleteProductCard } from './CompleteProductCard';
import { CollectionFilters } from './CollectionFilters';
import type { HomeProduct } from './SnHome';

type CollectionProductsProps = { store: StoreSettings; collection: HomeCollection; products: HomeProduct[]; preview?: boolean };
/** The collection page and home share both the current design and renderer. */
export function CollectionProducts(props: CollectionProductsProps) {
  return <CollectionProductsContent key={`${props.store.id}:${props.collection.id}`} {...props} />;
}
function CollectionProductsContent({ store, collection, products, preview = false }: CollectionProductsProps) {
  const pageSize = collectionPageSize(collection);
  const config = resolveCollectionFilters(store.home?.collection_filters, store.id);
  const filtersEnabled = config.enabled && (config.show_sort || config.show_price);
  const [filters, setFilters] = useState(() => initialCollectionFilters(config.default_sort));
  const [visibleCount, setVisibleCount] = useState(pageSize);
  useEffect(() => setVisibleCount(pageSize), [pageSize, filters]);
  useEffect(() => setFilters(initialCollectionFilters(config.default_sort)), [config.enabled, config.show_sort, config.show_price, config.default_sort]);
  const byId = new Map(products.map(product => [product.id, product]));
  const catalog = collection.product_ids.flatMap(id => { const product = byId.get(id); return product ? [product] : []; });
  const filtered = filtersEnabled ? filterCollectionProducts(catalog, filters) : catalog;
  const shown = filtered.slice(0, visibleCount);
  const section = collectionPageSection(store.home, collection);
  const background = section ? collectionSectionBackground(section) : undefined;
  const active = filters.min !== null || filters.max !== null || filters.sort !== config.default_sort;
  const tools = filtersEnabled ? <>
    <p className="collection-page-count" role="status" aria-live="polite">{filtered.length} {filtered.length === 1 ? 'produto encontrado' : 'produtos encontrados'}</p>
    <CollectionFilters config={config} active={active} onApply={value => { setFilters(value); setVisibleCount(pageSize); }} onClear={() => { setFilters(initialCollectionFilters(config.default_sort)); setVisibleCount(pageSize); }} />
  </> : undefined;
  const eyebrow = filtersEnabled ? <p className="collection-page-eyebrow">Categoria</p> : undefined;
  const empty = <p className="py-8 text-sm text-muted-foreground" role="status">{catalog.length ? 'Nenhum produto encontrado. Tente outra faixa de preço ou limpe os filtros.' : 'Nenhum produto disponível nesta coleção.'}</p>;
  return <main style={background ? { background } : undefined}>
    <nav aria-label="Navegação da coleção" className="mx-auto flex max-w-6xl items-center gap-2 px-4 pt-6 text-sm text-muted-foreground md:px-6"><StoreHomeLink store={store}>{filtersEnabled ? 'Início' : `← ${store.name}`}</StoreHomeLink>{filtersEnabled && <><span aria-hidden>/</span><span aria-current="page">{collection.title}</span></>}</nav>
    {section && (catalog.length > 0 || filtersEnabled) ? <>
      {collection.image && <div className="mx-auto mt-6 max-w-6xl px-4 md:px-6"><img src={collection.image} alt={collection.title} className="max-h-80 w-full object-contain" /></div>}
      <HomeCollectionSection section={section} store={store} products={shown} preview={preview} fullCollection headingAs="h1" headingPrefix={eyebrow} beforeProducts={tools} emptyContent={empty} />
    </> : <section className="mx-auto max-w-6xl px-4 py-8 md:px-6">
      {eyebrow}<h1 className="font-sn-display text-3xl font-bold">{collection.title}</h1>
      {collection.description && <p className="mt-3 text-sm text-muted-foreground">{collection.description}</p>}
      {collection.image && <img src={collection.image} alt={collection.title} className="mt-6 max-h-80 w-full object-contain" />}
      {tools}{filtered.length ? <div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-5">{shown.map(product => <CompleteProductCard key={product.id} product={product} store={store} preview={preview} />)}</div> : empty}
    </section>}
    {filtered.length > pageSize && <div className="mx-auto max-w-6xl px-4 pb-8 text-center md:px-6">
      <p className="mb-4 text-sm text-muted-foreground" aria-live="polite">Mostrando {Math.min(visibleCount, filtered.length)} de {filtered.length} produtos</p>
      {visibleCount < filtered.length && <Button type="button" data-store-button className="collection-load-more min-h-11 min-w-36 px-6 font-semibold" onClick={() => setVisibleCount(count => Math.min(count + pageSize, filtered.length))}>Ver mais</Button>}
    </div>}
  </main>;
}
