import type { NewCheckoutConfig } from "./new-checkout";

const PRAXIS_STORE = "eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8";
export const PIX_BANK_NOTICE =
  "Alguns bancos podem exibir avisos de segurança ao pagar via Pix para novos recebedores. Confira o nome do recebedor e o valor. Se houver suspeita de fraude, consulte seu banco antes de confirmar.";

/** Approved once for this store; later merchant text/visibility choices survive publication. */
export function prepareCheckoutPixStatus(
  raw: NewCheckoutConfig | undefined,
  storeId: string,
): NewCheckoutConfig {
  if (storeId !== PRAXIS_STORE || raw?.pix_status_version === 1) return raw ?? {};
  return {
    ...raw,
    pix_status_version: 1,
    pix: {
      ...raw?.pix,
      show_pending: true,
      pending_text: "Aguardando pagamento...",
      pending_color: raw?.pix?.pending_color ?? "#667085",
      pending_spinner_color: raw?.pix?.pending_spinner_color ?? "#ff365e",
      show_notice: true,
      notice: PIX_BANK_NOTICE,
      notice_icon: true,
      show_seals: false,
    },
  };
}
