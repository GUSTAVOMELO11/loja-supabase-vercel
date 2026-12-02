import type { HomeBanner } from "./product-types";

/** Shared recommendations and safe fallback for legacy banners. */
export const BANNER_FORMATS = {
  desktop: { width: 1600, height: 700, previewClass: "aspect-[16/7]", imageClass: "h-auto" },
  mobile: {
    width: 353,
    height: 461,
    previewClass: "aspect-[353/461]",
    imageClass: "h-auto",
  },
} as const;

export function matchesBannerFormat(width: number, height: number, format: { width: number; height: number } = BANNER_FORMATS.mobile): boolean {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return false;
  // Allow a pixel of rounding when an image has been resized proportionally.
  return Math.abs(width - height * format.width / format.height) <= 1;
}

export function resolveBannerImages(banner: HomeBanner) {
  const desktop = banner.desktop_image === undefined ? banner.image : banner.desktop_image;
  const mobile = banner.mobile_image;
  // Never cross-fill: a missing device image stays empty and that device hides the slide.
  return { desktop: desktop || "", mobile: mobile || "", responsive: banner.desktop_image !== undefined || banner.mobile_image !== undefined };
}

export function bannersForDevice(banners: HomeBanner[], device: 'mobile' | 'desktop'): HomeBanner[] {
  return banners.filter(banner => !!resolveBannerImages(banner)[device]);
}

/** Hint only a shared HTTPS origin of the initial visible device images.
 * Different/local device origins stay on their normal loading path. */
export function bannerConnectionOrigin(banners: HomeBanner[]): string | undefined {
  const urls = (['mobile', 'desktop'] as const).map(device => {
    const first = bannersForDevice(banners, device)[0];
    return first ? resolveBannerImages(first)[device] : '';
  }).filter(Boolean);
  if (!urls.length) return undefined;
  try {
    const parsed = urls.map(url => new URL(url));
    const origins = new Set(parsed.map(url => url.origin));
    return parsed.every(url => url.protocol === 'https:') && origins.size === 1 ? parsed[0]!.origin : undefined;
  } catch { return undefined; }
}
