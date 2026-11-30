import { describe, expect, it } from 'vitest';
import { bannerLayoutSchema, homeAfterBanner, resolveBannerLayout } from './home-banner-layout';

describe('banner layout', () => {
  it('preserves legacy spacing', () => {
    expect(resolveBannerLayout({})).toEqual({ mobile: { sides: 16, top: 16, bottom: 20 }, desktop: { sides: 16, top: 16, bottom: 20 } });
  });
  it('fills sides without changing the other device', () => {
    const layout = resolveBannerLayout({ banner_layout: { desktop: { sides: 0 } } });
    expect(layout.desktop.sides).toBe(0);
    expect(layout.mobile.sides).toBe(16);
  });
  it('allows the banner to meet the header', () => {
    expect(resolveBannerLayout({ banner_layout: { desktop: { top: 0 } } }).desktop.top).toBe(0);
  });
  it('removes the following ticker gap without adding two gaps', () => {
    const home = homeAfterBanner({ marquee_spacing: { mobile: 12, desktop: 20 }, banner_layout: { desktop: { bottom: 0 } } });
    expect(home.marquee_spacing).toEqual({ mobile: 12, desktop: 0 });
  });
  it('keeps ticker spacing when no banner override exists', () => {
    expect(homeAfterBanner({ marquee_spacing: { mobile: 4, desktop: 6 } }).marquee_spacing).toEqual({ mobile: 4, desktop: 6 });
  });
  it('accepts zero and rejects negative spacing', () => {
    expect(bannerLayoutSchema.safeParse({ desktop: { sides: 0, top: 0, bottom: 0 } }).success).toBe(true);
    expect(bannerLayoutSchema.safeParse({ desktop: { top: -1 } }).success).toBe(false);
  });
});