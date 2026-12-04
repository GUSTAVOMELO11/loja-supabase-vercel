import { describe, expect, it, vi } from 'vitest';
import { resolveBannerImages } from './banner-formats';
import { storefrontBanners } from './storefront-banners';
import { ROOT_STOREFRONT_ID } from './storefront-urls';

vi.mock('../assets/storefront-banners/734b52d5-aadd-4001-89e7-e601c559be06.webp?url&no-inline', () => ({ default: '/assets/banner-test.webp' }));
const filename = '734b52d5-aadd-4001-89e7-e601c559be06.webp';
const saved = `https://vqmyqhkkyfunzzyanjft.supabase.co/storage/v1/object/sign/product-images/${filename}?token=public-test`;

describe('immutable public Vivellar banner delivery', () => {
  it('uses the local copy without mutating saved data or changing device visibility/link', () => {
    const banners = [{ image: '', desktop_image: null, mobile_image: saved, link: '/colecao/cozinha' }];
    const resolved = storefrontBanners(banners, ROOT_STOREFRONT_ID);
    expect(resolveBannerImages(resolved[0]!)).toEqual({ desktop: '', mobile: '/assets/banner-test.webp', responsive: true });
    expect(resolved[0]!.link).toBe('/colecao/cozinha');
    expect(banners[0]!.mobile_image).toBe(saved);
    expect(storefrontBanners([{ image: `/api/public/media/${filename}` }], ROOT_STOREFRONT_ID)[0]!.image).toBe('/assets/banner-test.webp');
  });
  it('leaves editor previews and other stores unchanged', () => {
    const banners = [{ image: saved }];
    expect(storefrontBanners(banners, ROOT_STOREFRONT_ID, true)).toBe(banners);
    expect(storefrontBanners(banners, 'another-store')).toBe(banners);
  });
  it.each([
    saved.replace('vqmyqhkkyfunzzyanjft.supabase.co', 'other.supabase.co'),
    saved.replace(filename, 'new-upload.webp'),
    `${saved}&width=240`,
    '/api/public/media/new-upload.webp',
    'relative.webp',
  ])('preserves new uploads, other origins and transformed URLs: %s', image => {
    expect(storefrontBanners([{ image }], ROOT_STOREFRONT_ID)[0]!.image).toBe(image);
  });
});
