import { z } from 'zod';
import type { HomeSettings } from './product-types';

const deviceSchema = z.object({
  sides: z.number().int().min(0).max(80).optional(),
  top: z.number().int().min(0).max(80).optional(),
  bottom: z.number().int().min(0).max(80).optional(),
});
export const bannerLayoutSchema = z.object({ mobile: deviceSchema.optional(), desktop: deviceSchema.optional() });
export type BannerLayout = z.infer<typeof bannerLayoutSchema>;

export function resolveBannerLayout(home: HomeSettings) {
  const resolve = (device: 'mobile' | 'desktop') => ({
    sides: home.banner_layout?.[device]?.sides ?? 16,
    top: home.banner_layout?.[device]?.top ?? 16,
    bottom: home.banner_layout?.[device]?.bottom ?? home.marquee_spacing?.[device] ?? 20,
  });
  return {
    mobile: resolve('mobile'),
    desktop: resolve('desktop'),
  };
}

/** The banner's base and the following ticker are one gap, never two added gaps. */
export function homeAfterBanner(home: HomeSettings): HomeSettings {
  return { ...home, marquee_spacing: {
    ...home.marquee_spacing,
    ...(home.banner_layout?.mobile?.bottom !== undefined ? { mobile: home.banner_layout.mobile.bottom } : {}),
    ...(home.banner_layout?.desktop?.bottom !== undefined ? { desktop: home.banner_layout.desktop.bottom } : {}),
  } };
}