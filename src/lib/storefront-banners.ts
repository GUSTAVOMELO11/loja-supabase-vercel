import bannerImage from '@/assets/storefront-banners/734b52d5-aadd-4001-89e7-e601c559be06.webp?url&no-inline';
import type { HomeBanner } from './product-types';
import { ROOT_STOREFRONT_ID } from './storefront-urls';

// Byte-identical copy of this immutable, already-public Vivellar banner.
// New uploads/other hosts keep their saved URL. Never inline the image in JS.
const bannerFile = '734b52d5-aadd-4001-89e7-e601c559be06.webp';
function localBannerImage(value: string | null) {
  if (!value) return value;
  if (value === `/api/public/media/${bannerFile}`) return bannerImage;
  try {
    const url = new URL(value);
    if (url.origin === 'https://vqmyqhkkyfunzzyanjft.supabase.co'
      && url.pathname === `/storage/v1/object/sign/product-images/${bannerFile}`
      && [...url.searchParams.keys()].every(key => key === 'token')) return bannerImage;
  } catch { /* Relative and unlisted URLs retain their existing loading path. */ }
  return value;
}

export function storefrontBanners(banners: HomeBanner[], storeId: string, preview = false): HomeBanner[] {
  if (preview || storeId !== ROOT_STOREFRONT_ID) return banners;
  return banners.map(banner => ({
    ...banner,
    image: localBannerImage(banner.image) ?? '',
    ...(banner.desktop_image !== undefined ? { desktop_image: localBannerImage(banner.desktop_image) } : {}),
    ...(banner.mobile_image !== undefined ? { mobile_image: localBannerImage(banner.mobile_image) } : {}),
  }));
}
