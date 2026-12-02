import { describe, expect, it } from "vitest";
import { BANNER_FORMATS, bannerConnectionOrigin, bannersForDevice, matchesBannerFormat, resolveBannerImages } from "./banner-formats";

describe("Mobile banner recommendations", () => {
  it("uses the requested 353 by 461 reference", () => {
    expect(BANNER_FORMATS.mobile.width).toBe(353);
    expect(BANNER_FORMATS.mobile.height).toBe(461);
  });
  it.each([[353, 461], [706, 922], [1059, 1383]])("accepts proportional dimensions %i x %i", (width, height) => {
    expect(matchesBannerFormat(width, height)).toBe(true);
  });
  it("flags images outside the recommended proportion without blocking uploads", () => {
    expect(matchesBannerFormat(1600, 700)).toBe(false);
    expect(matchesBannerFormat(461, 353)).toBe(false);
    expect(matchesBannerFormat(353, 353)).toBe(false);
  });
  it("rejects invalid dimensions", () => {
    expect(matchesBannerFormat(0, 461)).toBe(false);
    expect(matchesBannerFormat(353, NaN)).toBe(false);
  });
});

describe("Independent desktop and mobile banners", () => {
  it('connects only to the common initial image origin, without signed query strings', () => {
    expect(bannerConnectionOrigin([{ image: 'https://images.example/desktop.webp?token=public-image', mobile_image: 'https://images.example/mobile.webp?token=public-image' }])).toBe('https://images.example');
    expect(bannerConnectionOrigin([{ image: 'https://desktop.example/a.webp', mobile_image: 'https://mobile.example/b.webp' }])).toBeUndefined();
    expect(bannerConnectionOrigin([{ image: '/local.webp' }])).toBeUndefined();
    expect(bannerConnectionOrigin([])).toBeUndefined();
  });
  it("rotates only slides with an image for the selected device, preserving order", () => {
    const desktop = { image: 'desktop.jpg' }, mobile = { image: '', mobile_image: 'mobile.jpg' }, both = { image: 'both.jpg', mobile_image: 'both-mobile.jpg' };
    expect(bannersForDevice([desktop, mobile, both], 'mobile')).toEqual([mobile, both]);
    expect(bannersForDevice([desktop, mobile, both], 'desktop')).toEqual([desktop, both]);
    expect(bannersForDevice([desktop], 'mobile')).toEqual([]);
  });
  it("uses the requested desktop reference and accepts larger proportional images", () => {
    expect(BANNER_FORMATS.desktop.width).toBe(1600);
    expect(BANNER_FORMATS.desktop.height).toBe(700);
    expect(matchesBannerFormat(3200, 1400, BANNER_FORMATS.desktop)).toBe(true);
    expect(matchesBannerFormat(353, 461, BANNER_FORMATS.desktop)).toBe(false);
  });
  it("selects independent device images", () => {
    expect(resolveBannerImages({ image: "old.jpg", desktop_image: "desktop.jpg", mobile_image: "mobile.jpg" })).toEqual({ desktop: "desktop.jpg", mobile: "mobile.jpg", responsive: true });
  });
  it("never copies one device image into the other", () => {
    expect(resolveBannerImages({ image: "", mobile_image: "mobile.jpg" }).desktop).toBe("");
    expect(resolveBannerImages({ image: "", desktop_image: "desktop.jpg" }).mobile).toBe("");
  });
  it("preserves existing images and layout until explicitly edited", () => {
    expect(resolveBannerImages({ image: "legacy.jpg" })).toEqual({ desktop: "legacy.jpg", mobile: "", responsive: false });
  });
  it("does not resurrect a legacy image after explicit removal", () => {
    expect(resolveBannerImages({ image: "legacy.jpg", desktop_image: null, mobile_image: null }).desktop).toBe("");
  });
});
