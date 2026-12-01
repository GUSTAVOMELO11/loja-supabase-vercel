import { Link } from "@tanstack/react-router";
import type { StoreSettings } from "@/lib/product-types";
import { useStoreFavicon } from "@/lib/store-favicon";
import { useUtmifyScripts } from "@/lib/utm-tracking";
import { storeHomePath } from '@/lib/storefront-urls';
import { responsiveImage } from '@/lib/media-url';
import { headerLogoWidths } from '@/lib/header-logo';

/** Root-store links use the public domain root; other stores retain their scope. */
export function StoreHomeLink({ store, className, children, 'aria-label': label }: { store: StoreSettings; className?: string; children: React.ReactNode; 'aria-label'?: string }) {
  if (storeHomePath(store.slug) === '/') return <Link to="/" className={className} aria-label={label}>{children}</Link>;
  return <Link to="/loja/$slug" params={{ slug: store.slug }} className={className} aria-label={label}>{children}</Link>;
}

export function StoreLogo({ store, className = "" }: { store: StoreSettings; className?: string }) {
  useStoreFavicon(store.favicon_url);
  useUtmifyScripts(store.id || null);
  if (!store.logo_url) return <span className={`block truncate text-[18px] font-semibold leading-8 ${className}`}>{store.name}</span>;
  const widths = headerLogoWidths(store.header);
  return (
    <img
      {...responsiveImage(store.logo_url, `(min-width: 1024px) ${widths.desktop ?? 170}px, ${widths.mobile ?? 170}px`)}
      alt={store.name}
      draggable={false}
      className={`block h-8 w-auto max-w-[170px] object-contain object-left ${className}`}
    />
  );
}
