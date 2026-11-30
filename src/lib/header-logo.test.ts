import { describe, expect, it } from "vitest";
import { HEADER_LOGO_FORMAT, clampLogoWidth, headerLogoWidths } from "./header-logo";
describe("Header logo sizing", () => {
  it("recommends 300 x 54 and proportional higher resolution images", () => {
    expect(HEADER_LOGO_FORMAT).toEqual({ width: 300, height: 54 });
    for (const [w, h] of [[600, 108], [900, 162]] as const) expect(w / h).toBe(300 / 54);
  });
  it("keeps mobile and desktop settings independent", () => {
    expect(headerLogoWidths({ logo_width_mobile: 120, logo_width_desktop: 260 })).toEqual({ mobile: 120, desktop: 260 });
    expect(headerLogoWidths({ logo_width_mobile: 150 })).toEqual({ mobile: 150, desktop: undefined });
  });
  it("preserves existing logo sizes until a control is adjusted", () => {
    expect(headerLogoWidths({ logo_size: 28 })).toEqual({ mobile: undefined, desktop: undefined });
  });
  it("bounds widths to compact header-safe limits", () => {
    expect(clampLogoWidth(999, "mobile")).toBe(170);
    expect(clampLogoWidth(1, "mobile")).toBe(60);
    expect(clampLogoWidth(999, "desktop")).toBe(300);
    expect(clampLogoWidth(1, "desktop")).toBe(80);
  });
});