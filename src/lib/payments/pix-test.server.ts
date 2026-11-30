import type { PixChargeInput, PixChargeResult } from "./providers.server";
import type { PixTestAttempt, PixTestProfile } from "./pix-test";
import { newPixWindow } from "@/lib/pix-time";

/** Exercise the production adapter with a private test reference, without creating an order. */
export function pixTestChargeInput(
  storeId: string,
  id: string,
  provider: string,
  profile: PixTestProfile,
  checkoutUrl: string,
): PixChargeInput {
  return {
    orderNumber: `TESTE-PIX-${id}`,
    amount: profile.amount_cents / 100,
    amountCents: profile.amount_cents,
    description: "Teste administrativo de Pix",
    customer: profile.customer,
    items: [
      {
        title: "Teste administrativo de Pix",
        unit_price: profile.amount_cents - profile.shipping_cents,
        quantity: 1,
        tangible: true,
        external_ref: id,
      },
    ],
    shipping: { fee: profile.shipping_cents, address: profile.address },
    checkoutUrl,
    metadata: {
      store_id: storeId,
      order_id: id,
      order_number: `TESTE-PIX-${id}`,
      provider,
      administrative_test: "true",
    },
  };
}

export async function pixTestChargeResult(
  charge: Extract<PixChargeResult, { ok: true }>,
  expectedCents: number,
  now = Date.now(),
): Promise<PixTestAttempt["result"]> {
  if (
    !charge.transaction_id ||
    (charge.amount_cents != null && charge.amount_cents !== expectedCents)
  )
    return {
      error:
        "O gateway retornou um valor ou uma referência divergente. Confira a cobrança no painel do gateway.",
    };
  const copyPaste =
    charge.copy_paste?.startsWith("000201") && charge.copy_paste.length <= 20000
      ? charge.copy_paste
      : null;
  let qr: string | null = null;
  if (copyPaste) {
    const QR = await import("qrcode");
    qr = await QR.toDataURL(copyPaste, { width: 280, margin: 1, errorCorrectionLevel: "M" });
  } else if (
    charge.qr_code &&
    charge.qr_code.length < 2000000 &&
    /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(charge.qr_code)
  )
    qr = charge.qr_code;
  if (!qr && !copyPaste)
    return {
      error:
        "A cobrança foi criada, mas o gateway não retornou um QR Code utilizável. Confira a referência antes de gerar outro Pix.",
    };
  const window = newPixWindow(charge, now);
  return {
    qr_code: qr,
    copy_paste: copyPaste,
    expires_at: window.expiration_date,
    ...(charge.provider_status ? { provider_status: charge.provider_status } : {}),
  };
}
