import type { HeaderSettings } from "./product-types";

export const HEADER_LOGO_FORMAT = { width: 300, height: 54 } as const;
export const HEADER_LOGO_LIMITS = { mobile: { min: 60, max: 170 }, desktop: { min: 80, max: 300 } } as const;
export function clampLogoWidth(value: number, device: keyof typeof HEADER_LOGO_LIMITS): number {
  const { min, max } = HEADER_LOGO_LIMITS[device];
  return Math.min(max, Math.max(min, Math.round(Number.isFinite(value) ? value : min)));
}
export function headerLogoWidths(header?: HeaderSettings) {
  return {
    mobile: header?.logo_width_mobile === undefined ? undefined : clampLogoWidth(header.logo_width_mobile, "mobile"),
    desktop: header?.logo_width_desktop === undefined ? undefined : clampLogoWidth(header.logo_width_desktop, "desktop"),
  };
}