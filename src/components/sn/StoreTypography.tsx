import './store-desktop.css';
import { preload } from 'react-dom';
import { TYPOGRAPHY_ROLES, typographyCss, typographyFontsHref, findFontOption, type StoreTypography as Typography } from '@/lib/store-fonts';
import { desktopTypography, desktopTypographyVariables } from '@/lib/store-desktop-typography';
import type { NewCheckoutConfig } from '@/lib/new-checkout';

/** Defaults responsivos inspirados no checkout; personalização é aplicada somente quando escolhida na Central de Fontes. */
export function StoreTypography({ typography, checkout }: { typography: Typography | undefined; checkout?: NewCheckoutConfig | undefined }) {
  const defaults = desktopTypography(checkout);
  const custom = typography?.source === 'custom';
  const inheritsFonts = !custom || TYPOGRAPHY_ROLES.some(role => !findFontOption(typography?.[role]?.font).family);
  const href = typographyFontsHref(custom ? typography : undefined, inheritsFonts ? Object.values(defaults).flatMap(role => findFontOption(role.font).family ?? []) : []);
  if (href?.startsWith('/')) preload(href, { as: 'style' });
  return <>
    {href?.startsWith('https://fonts.googleapis.com/') && <><link rel="preconnect" href="https://fonts.googleapis.com" /><link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" /></>}
    {href && <link rel="stylesheet" href={href} />}
    {/* CSS gerado somente a partir da biblioteca validada (sem texto livre). */}
    <style dangerouslySetInnerHTML={{ __html: desktopTypographyVariables(checkout) + '\n' + (custom ? typographyCss(typography) : `[data-store-typography] main h1[data-product-title]{font-family:var(--desktop-font-product_title)!important;font-weight:var(--desktop-product-weight)!important;line-height:1.35!important;font-size:20px!important}@media(min-width:1024px){[data-store-typography] main h1[data-product-title]{font-size:24px!important}}`) }} />
  </>;
}
