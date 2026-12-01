import type { CSSProperties } from "react";
import { StoreLogo } from "@/components/store/StoreBranding";
import { headerLogoWidths } from "@/lib/header-logo";
import type { StoreSettings } from "@/lib/product-types";

export function HeaderLogo({ store, height = 28, centered = false }: { store: StoreSettings; height?: number; centered?: boolean }) {
  const widths = headerLogoWidths(store.header);
  const style = {
    "--header-logo-mobile": widths.mobile === undefined ? undefined : `${widths.mobile}px`,
    "--header-logo-desktop": widths.desktop === undefined ? undefined : `${widths.desktop}px`,
    "--header-logo-height": `${height}px`,
    "--header-logo-max-height": `${Math.max(16, (store.header?.model === "ourplace" ? store.header.header_height ?? 56 : 60) - 16)}px`,
  } as CSSProperties;
  return <span style={style} className={`header-logo block ${centered ? "header-logo-centered" : ""} ${widths.mobile !== undefined ? "header-logo-mobile-sized" : ""} ${widths.desktop !== undefined ? "header-logo-desktop-sized" : ""}`}>
    <StoreLogo store={store} />
  </span>;
}