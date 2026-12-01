import { HeaderGradientLine } from "@/components/sn/HeaderGradientLine";
import { StoreHomeLink } from '@/components/store/StoreBranding';
import { Heart, Menu, Search, ShoppingCart } from "lucide-react";
import { SnMenuDrawer } from "./SnMenuDrawer";
import { useState, type CSSProperties } from "react";

import { HeaderLogo } from "./HeaderLogo";
import { SnHeaderOurPlace } from "@/components/sn/SnHeaderOurPlace";
import { SnHeaderPremium } from "@/components/sn/SnHeaderPremium";
import { useCartCount } from "@/lib/checkout-store";
import { useMarkActiveStore } from "@/lib/pix-orders";
import type { StoreSettings } from "@/lib/product-types";
import { AnnouncementTicker } from "./AnnouncementTicker";

type SnHeaderProps = { store: StoreSettings; onCart?: (() => void) | undefined };

export function SnHeader({ store, onCart }: SnHeaderProps) {
  const ticker = store.header?.ticker?.enabled ? <AnnouncementTicker config={store.header.ticker} /> : null;
  const model = store.header?.model === "premium" ? <SnHeaderPremium store={store} onCart={onCart} /> : store.header?.model === "ourplace" ? <SnHeaderOurPlace store={store} onCart={onCart} /> : <SnHeaderDefault store={store} onCart={onCart} />;
  return ticker ? <>{ticker}{model}</> : model;
}

function SnHeaderDefault({ store, onCart }: SnHeaderProps) {
  useMarkActiveStore(store.id || null);
  const cart = useCartCount(store.id);
  const [menu, setMenu] = useState(false);
  return (
    <>
      <div style={store.home?.palette_version ? { background: store.header?.topbar_bg, color: store.header?.topbar_text_color } : undefined} className="bg-sn-topbar py-1.5 text-center font-sn-body text-[12px] text-sn-ink">
        Frete grátis para todo o Brasil
      </div>
      <header style={store.home?.palette_version ? { backgroundColor: store.header?.header_bg, color: store.header?.icon_color, "--sn-ink": store.header?.icon_color } as CSSProperties : undefined} data-store-palette={store.home?.palette_version} className="sticky top-0 z-30 bg-card font-sn-body shadow-[0_2px_6px_-2px_var(--sn-line)]">
        <div className="mx-auto flex h-[60px] max-w-[1200px] items-center justify-between px-4">
          <div className="flex min-w-0 items-center gap-3">
          <button type="button" aria-label="Menu" onClick={() => setMenu(true)} className="shrink-0 text-sn-ink"><Menu size={22} strokeWidth={1.8} /></button>
          <StoreHomeLink store={store} className="flex min-w-0 max-w-[calc(100vw-190px)] items-center">
            <HeaderLogo store={store} />
          </StoreHomeLink>
          </div>
          <div className="flex shrink-0 items-center gap-4 text-sn-ink">
            <button type="button" aria-label="Buscar"><Search size={20} strokeWidth={1.8} /></button>
            <button type="button" aria-label="Favoritos"><Heart size={20} strokeWidth={1.8} /></button>
            <button type="button" aria-label="Carrinho" onClick={onCart} className="relative">
              <ShoppingCart size={20} strokeWidth={1.8} />
              {cart > 0 && (
                <span className="absolute -right-2 -top-2 grid size-4 place-items-center rounded-full bg-sn-topbar text-[10px] text-sn-ink">{cart}</span>
              )}
            </button>
          </div>
        </div>
        <HeaderGradientLine header={store.header} storeId={store.id} />
      </header>
      <SnMenuDrawer store={store} open={menu} onClose={() => setMenu(false)} />
    </>
  );
}
