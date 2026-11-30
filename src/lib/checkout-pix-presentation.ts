import type { NewCheckoutConfig } from "./new-checkout";

const PRAXIS_STORE = "eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8";

/** Approved presentation only. Saved editor choices survive subsequent reads;
 * no identity, intermediary name, charge or expiry is inferred from this preset. */
export function prepareCheckoutPix(
  raw: NewCheckoutConfig | undefined,
  storeId: string,
): NewCheckoutConfig {
  if (storeId !== PRAXIS_STORE || raw?.pix_presentation_version === 1) return raw ?? {};
  const pix = raw?.pix;
  return {
    ...raw,
    pix_presentation_version: 1,
    pix: {
      ...pix,
      layout: pix?.layout ?? "clean",
      show_notice: pix?.show_notice ?? true,
      notice: pix?.notice ?? "Após pagar, aguarde a confirmação nesta página.",
      show_seals: pix?.show_seals ?? true,
    },
  };
}
