import { NC_DEFAULTS, type NewCheckoutConfig } from "./new-checkout";

const PRAXIS_STORE = "eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8";
export const CARD_NOTICE_TEXT = "PARCELAMENTO COM JUROS DE ATÉ 6% POR PARCELA";

/** Presentation only: never changes the merchant's installment rates or charge handlers. */
export function prepareCheckoutCard(
  raw: NewCheckoutConfig | undefined,
  storeId: string,
): NewCheckoutConfig {
  if (storeId !== PRAXIS_STORE || raw?.card_presentation_version === 1) return raw ?? {};
  return {
    ...raw,
    card_presentation_version: 1,
    payment: {
      ...raw?.payment,
      card_model: raw?.payment?.card_model ?? "clean",
      card_text:
        raw?.payment?.card_text === undefined ||
        raw.payment.card_text === NC_DEFAULTS.payment.card_text
          ? "Preencha os dados do seu cartão"
          : raw.payment.card_text,
      card_notice_visible: raw?.payment?.card_notice_visible ?? true,
      card_notice_text: raw?.payment?.card_notice_text ?? CARD_NOTICE_TEXT,
      card_notice_bg: raw?.payment?.card_notice_bg ?? "#fce8eb",
      card_notice_color: raw?.payment?.card_notice_color ?? "#e32636",
    },
    finish: {
      ...raw?.finish,
      security_text:
        raw?.finish?.security_text === undefined ||
        raw.finish.security_text === NC_DEFAULTS.finish.security_text
          ? "Seus dados são protegidos"
          : raw.finish.security_text,
    },
  };
}
