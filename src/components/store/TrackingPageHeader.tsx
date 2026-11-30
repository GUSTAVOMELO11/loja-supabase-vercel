import type { CSSProperties } from 'react';
import { Link } from '@tanstack/react-router';
import type { StoreSettings } from '@/lib/product-types';
import { premiumHeaderConfig } from '@/lib/header-premium';
import { HeaderGradientLine } from '@/components/sn/HeaderGradientLine';
import '@/components/sn/premium-glass-header.css';

/** Compact tracking branding follows the store header, without mounting its menu/cart/search. */
export function TrackingPageHeader({ store }: { store: StoreSettings }) {
  const premium = store.header?.model === 'premium';
  const look = premiumHeaderConfig(store.header, store.id);
  const style = {
    '--premium-bg': look.background,
    '--premium-ink': look.icon_color,
    '--premium-logo-filter': look.tint_logo ? 'brightness(.36) sepia(1) saturate(2)' : 'none',
    '--header-logo-height': '32px',
    backgroundColor: premium ? undefined : store.header?.header_bg || '#ffffff',
    color: premium ? look.icon_color : store.header?.icon_color,
  } as CSSProperties;
  return <header className={`tracking-store-header border-b border-black/10 ${premium ? 'premium-header premium-glass-surface font-sn-body' : ''}`} data-store-id={store.id} data-store-palette={store.home?.palette_version} data-header-surface={premium ? look.surface : undefined} style={style}>
    {premium && look.surface === 'luminous' && <span className="premium-header-shine" aria-hidden="true" />}
    <div className="premium-glass-content flex items-center justify-center px-4 py-4">
      <Link to="/" className="header-logo block min-w-0 max-w-full">
        {store.logo_url ? <img src={store.logo_url} alt={store.name} className="block h-8 w-auto max-w-[200px] object-contain" /> : <span className="block truncate text-lg font-semibold">{store.name}</span>}
      </Link>
    </div>
    <HeaderGradientLine header={store.header} storeId={store.id} />
  </header>;
}
