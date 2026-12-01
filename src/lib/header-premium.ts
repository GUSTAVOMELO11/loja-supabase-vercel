import { z } from "zod";
import type { HeaderSettings } from "./product-types";

const color = z.string().regex(/^#[0-9a-f]{6}$/i);
export const premiumHeaderSchema = z.object({
  bronze_version: z.string().max(60).optional(),
  background: color.optional(),
  background_end: color.optional(),
  logo_glow: z.boolean().optional(),
  surface: z.enum(["classic", "glass", "luminous"]).optional(),
  luminous_icon_color: color.optional(),
  luminous_cart_color: color.optional(),
  luminous_tint_logo: z.boolean().optional(),
  icon_color: color.optional(),
  logo_position: z.enum(["left", "center"]).optional(),
  desktop_layout: z.enum(["stacked", "reference"]).optional(),
  show_account: z.boolean().optional(),
  show_tracking: z.boolean().optional(),
  show_cart: z.boolean().optional(),
  cart_highlight: z.boolean().optional(),
  show_search: z.boolean().optional(),
  search_placeholder: z.string().max(80).optional(),
  search_bg: color.optional(),
  search_button_bg: color.optional(),
  search_icon_color: color.optional(),
  cart_color: color.optional(),
  search_leading_icon: z.string().max(80).optional(),
  row_height: z.number().int().min(56).max(100).optional(),
});
export type PremiumHeaderSettings = z.infer<typeof premiumHeaderSchema>;

export function premiumHeaderConfig(header?: HeaderSettings, storeId?: string) {
  const p = header?.premium ?? {};
  const surface = p.surface ?? (storeId === "eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8" ? "luminous" : "classic");
  const iconColor = surface === "luminous" ? p.luminous_icon_color ?? p.background ?? "#b35309" : p.icon_color || "var(--header-premium-foreground)";
  const background = p.background || "var(--header-premium-background)";
  return {
    surface,
    tint_logo: p.luminous_tint_logo !== false,
    background,
    background_image: p.background_end ? `linear-gradient(115deg, ${background}, ${p.background_end})` : undefined,
    logo_glow: p.logo_glow === true,
    logo_filter: p.logo_glow ? 'brightness(0) invert(1) drop-shadow(0 0 1px #ffffffaa) drop-shadow(0 0 5px #ffffff66)' : p.luminous_tint_logo !== false ? 'brightness(.36) sepia(1) saturate(2)' : 'none',
    icon_color: iconColor,
    logo_position: p.logo_position ?? "left",
    desktop_layout:
      p.desktop_layout ??
      (storeId === "eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8" ? "reference" : "stacked"),
    show_account: p.show_account !== false,
    show_tracking: p.show_tracking !== false,
    show_cart: p.show_cart !== false,
    cart_highlight: p.cart_highlight !== false,
    show_search: p.show_search !== false,
    search_placeholder: p.search_placeholder ?? "Encontre o eletro perfeito!",
    search_bg: p.search_bg || "var(--header-premium-search-surface)",
    search_button_bg: p.search_button_bg || "var(--header-premium-search-accent)",
    search_icon_color: p.search_icon_color || "var(--header-premium-foreground)",
    cart_color: surface === "luminous" ? p.luminous_cart_color ?? iconColor : p.cart_color || p.icon_color || "var(--header-premium-foreground)",
    search_leading_icon: p.search_leading_icon ?? "sparkles",
    row_height: p.row_height ?? 76,
  };
}
