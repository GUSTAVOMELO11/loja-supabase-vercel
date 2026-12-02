import type React from "react";
import { FLORITA_STORE_ID, WINE_PALETTE } from './store-wine-palette';

/** Cor principal do checkout definida por loja (formato #RRGGBB). */
export function checkoutTheme(store: { id?: string; checkout?: { primary_color?: string | null } | null }): React.CSSProperties | undefined {
  const background: React.CSSProperties | undefined = store.id === FLORITA_STORE_ID
    ? { '--background': WINE_PALETTE.page, '--surface': WINE_PALETTE.page, '--card': WINE_PALETTE.white } as React.CSSProperties
    : undefined;
  const color = store.checkout?.primary_color;
  if (!color || !/^#[0-9a-fA-F]{6}$/.test(color)) return background;
  return { ...background, ["--primary" as string]: color } as React.CSSProperties;
}
