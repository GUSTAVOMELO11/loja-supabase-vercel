import type { NewCheckoutConfig } from "./new-checkout";
import { prepareHeaderGradientLine } from "./header-gradient";
import { prepareBronzeCheckoutHeader } from './header-bronze';

/** Use the approved storefront finish only for Vivellar. An explicit choice,
 * including standard or an untinted logo, survives draft restore/publication. */
export function prepareCheckoutHeader(
  raw: NewCheckoutConfig | undefined,
  storeId: string,
): NewCheckoutConfig {
  if (storeId !== "eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8") return raw ?? {};
  raw = prepareBronzeCheckoutHeader(raw, storeId);
  const gradient = prepareHeaderGradientLine(raw?.header?.gradient_line, storeId);
  if (raw?.header?.visual_finish !== undefined && gradient === raw.header.gradient_line) return raw;
  return { ...raw, header: { ...raw?.header, visual_finish: raw?.header?.visual_finish ?? "luminous", gradient_line: gradient } };
}
