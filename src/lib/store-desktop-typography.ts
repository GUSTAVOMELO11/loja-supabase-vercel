import type { NewCheckoutConfig } from './new-checkout';
import { ncTypography, resolveCheckoutFontStyle } from './checkout-typography';
import { findFontFamily, findFontOption, type TypographyRole, type TypographyRoleSettings } from './store-fonts';

/** Font families/weights follow checkout; the storefront uses a compact reading scale. Explicit role settings still win. */
export function desktopTypography(checkout?: NewCheckoutConfig): Record<TypographyRole, TypographyRoleSettings> {
  const style = resolveCheckoutFontStyle(checkout?.style);
  const roles = ncTypography(style);
  const font = (id: string, fallback: string) => findFontFamily(findFontOption(id).family) ? id : findFontFamily(findFontOption(fallback).family) ? fallback : 'arial';
  return {
    heading: { font: font(roles.title.font, style.font_heading), weight: roles.title.weight },
    product_title: { font: font(roles.product.font, style.font_heading), weight: roles.product.weight },
    subheading: { font: font(roles.title.font, style.font_heading), weight: 600 },
    body: { font: font(roles.content.font, style.font_body), size: 15, weight: roles.content.weight, line_height: 1.6 },
    price: { font: font(roles.total.font, style.font_body), weight: roles.total.weight },
    button: { font: font(roles.button.font, style.font_button), weight: roles.button.weight },
  };
}

export function desktopTypographyVariables(checkout?: NewCheckoutConfig): string {
  const roles = desktopTypography(checkout);
  const declarations = Object.entries(roles).map(([role, value]) => `--desktop-font-${role}:${findFontFamily(findFontOption(value.font).family)!.stack}`);
  declarations.push(`--mobile-body-size:14px`, `--desktop-body-size:${roles.body!.size}px`, `--desktop-body-weight:${roles.body!.weight}`, `--desktop-body-leading:${roles.body!.line_height}`, `--desktop-heading-weight:${roles.heading!.weight}`, `--desktop-button-weight:${roles.button!.weight}`, `--desktop-product-weight:${roles.product_title.weight}`, `--desktop-price-weight:${roles.price.weight}`);
  return `[data-store-typography]{${declarations.join(';')}}`;
}
