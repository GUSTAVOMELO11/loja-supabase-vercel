import { SnHeaderPremium } from "./SnHeaderPremium";
import { AnnouncementTicker } from "./AnnouncementTicker";
import type { StoreSettings } from "@/lib/product-types";

/** The modern header is the only storefront renderer, including new installations. */
export function SnHeader({ store, onCart }: { store: StoreSettings; onCart?: (() => void) | undefined }) {
  return <>{store.header?.ticker?.enabled && <AnnouncementTicker config={store.header.ticker} />}<SnHeaderPremium store={store} onCart={onCart} /></>;
}
