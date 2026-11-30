import type { HeaderSettings } from './product-types';
import type { NewCheckoutConfig } from './new-checkout';

export const BRONZE_HEADER_STORE = 'eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8';
export const BRONZE_HEADER_VERSION = 'vivellar-header-bronze-v1';
export const BRONZE_HEADER_COLOR = '#642900';

/** Apply the requested background once, keeping the header model, dimensions,
 * logo, search, destinations and subsequent merchant colour edits intact. */
export function prepareBronzeStoreHeader<T extends { id: string; header?: HeaderSettings }>(store: T): T {
  if (store.id !== BRONZE_HEADER_STORE || store.header?.premium?.bronze_version === BRONZE_HEADER_VERSION) return store;
  const p = store.header?.premium;
  return { ...store, header: { ...store.header, premium: {
    ...p, bronze_version: BRONZE_HEADER_VERSION, surface: 'glass', background: BRONZE_HEADER_COLOR,
    icon_color: '#ffffff', cart_color: '#ffffff',
  } } };
}

/** Only header appearance changes; all other checkout fields retain identity. */
export function prepareBronzeCheckoutHeader(raw: NewCheckoutConfig | undefined, storeId: string): NewCheckoutConfig {
  if (storeId !== BRONZE_HEADER_STORE || raw?.header?.bronze_version === BRONZE_HEADER_VERSION) return raw ?? {};
  return { ...raw, header: {
    ...raw?.header, bronze_version: BRONZE_HEADER_VERSION, visual_finish: 'glass', bg: BRONZE_HEADER_COLOR,
    security_icon_color: '#ffffff', security_text_color: '#ffffff',
  } };
}
