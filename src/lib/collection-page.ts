import { createHomeSection, homeSectionVisible, orderedHomeIds, type HomeSection } from './home-sections';
import type { HomeCollection, HomeSettings } from './product-types';

export const DEFAULT_COLLECTION_PAGE_SIZE = 5;
export const MAX_COLLECTION_PAGE_SIZE = 100;
export function collectionPageSize(collection: Pick<HomeCollection, 'page_size'>): number {
  const value = collection.page_size;
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= MAX_COLLECTION_PAGE_SIZE ? value : DEFAULT_COLLECTION_PAGE_SIZE;
}

/** Read the current home design on every render, never copy it into a second
 * collection configuration. The owning collection always supplies its products. */
export function collectionPageSection(home: HomeSettings | undefined, collection: HomeCollection): HomeSection | undefined {
  if (!home) return undefined;
  const byId = new Map((home.sections ?? []).map(section => [section.id, section]));
  const sections = orderedHomeIds(home).flatMap(id => {
    const section = byId.get(id);
    return section?.type === 'featured-collection' ? [section] : [];
  });
  const visible = sections.filter(section => section.enabled && homeSectionVisible(home, section.id));
  const source = visible.find(section => section.collection_id === collection.id)
    ?? sections.find(section => section.collection_id === collection.id)
    ?? visible[0]
    ?? (collection.page_layout === 'carousel' ? createHomeSection('featured-collection', `collection-${collection.id}`) : undefined);
  if (!source) return undefined;
  const own = source.collection_id === collection.id;
  const mode = collection.page_layout === 'carousel' ? 'carousel' : 'grid';
  return { ...source, enabled: true, collection_id: collection.id,
    title: own ? source.title : collection.title,
    subtitle: (own ? source.subtitle : '') || collection.description || '',
    mobile: { ...source.mobile, mode }, desktop: { ...source.desktop, mode },
  };
}
