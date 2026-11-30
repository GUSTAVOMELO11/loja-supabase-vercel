import type { HomeSettings } from "./product-types";
import { prepareReferenceCheckout } from "./checkout-reference";
import { prepareCheckoutNotice } from "./checkout-notice";
import { prepareCheckoutPix } from "./checkout-pix-presentation";
import { prepareCheckoutPixStatus } from "./checkout-pix-status";
import { prepareCheckoutCard } from "./checkout-card-presentation";
import { prepareCheckoutHeader } from "./checkout-header-finish";

export type HomeDraftPatch =
  Partial<HomeSettings> | ((current: HomeSettings) => Partial<HomeSettings>);

/** Resolve presentation presets only when loading a draft, never while typing. */
export function prepareCheckoutEditorDraft<T extends { id: string; home?: HomeSettings }>(
  store: T,
): T {
  const original = store.home?.new_checkout;
  const reference = prepareReferenceCheckout(original, store.id);
  const notice = prepareCheckoutNotice(reference, store.id);
  const pix = prepareCheckoutPix(notice, store.id);
  const status = prepareCheckoutPixStatus(pix, store.id);
  const checkout = prepareCheckoutHeader(prepareCheckoutCard(status, store.id), store.id);
  if (checkout === original || (!original && !Object.keys(checkout).length)) return store;
  return { ...store, home: { ...store.home, new_checkout: checkout } };
}

export function applyHomeDraftPatch(current: HomeSettings, patch: HomeDraftPatch): HomeSettings {
  return { ...current, ...(typeof patch === "function" ? patch(current) : patch) };
}
