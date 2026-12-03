import { describe, expect, it } from 'vitest';
import { IMG_WIDTHS, imageSrcSet, responsiveImage, sizedImage } from './media-url';
import { STOREFRONT_IMAGE_VARIANTS } from './storefront-image-variants';
const image = '/api/public/media/uploads/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.webp';
describe('responsive public images', () => {
  it('maps unsupported thumbnail widths to a server-supported width instead of falling back to the original', () => {
    expect(sizedImage(image, 160)).toBe(image + '?w=240');
    expect(sizedImage(image, 400)).toBe(image + '?w=480');
    expect(sizedImage(image, 9999)).toBe(image + '?w=1080');
    for (const width of IMG_WIDTHS) expect(sizedImage(image, width)).toBe(image + '?w=' + width);
  });
  it('resolves expiring uploads through stable media paths, exposes retina candidates and preserves external/SVG sources', () => {
    const signed = 'https://example.supabase.co/storage/v1/object/sign/product-images/uploads/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.webp?token=old';
    expect(responsiveImage(signed).src).toBe(image + '?w=480');
    expect(responsiveImage(signed).sizes).toMatch(/^auto,/);
    expect(imageSrcSet(signed)).toContain('?w=1080 1080w');
    expect(responsiveImage('https://example.test/image.jpg').src).toBe('https://example.test/image.jpg');
    expect(responsiveImage('https://example.test/image.jpg').srcSet).toBeUndefined();
    expect(sizedImage('/brand.svg', 240)).toBe('/brand.svg');
  });
  it('uses small cached product photos while keeping the original available for large screens and zoom', () => {
    for (const [url, variants] of Object.entries(STOREFRONT_IMAGE_VARIANTS)) {
      expect(sizedImage(url, 480)).not.toContain('/api/public/media/');
      expect(sizedImage(url, 9999)).toBe(url);
      expect(imageSrcSet(url)).toContain(`${url} ${variants.width}w`);
      const widths = imageSrcSet(url, 480)!.split(', ').map(s => Number(s.match(/ (\d+)w$/)![1]));
      expect(widths.every(width => width <= 480)).toBe(true);
      expect(responsiveImage(url).sizes).toMatch(/^auto,/);
    }
  });
});
