import type { PixChargeResult } from "./providers.server";

/** No stale-lock expiry: POST /charges has no documented idempotency guarantee. */
export async function claimLaranjinhaCharge(
  db: any,
  orderId: string,
  payment: unknown,
): Promise<boolean> {
  const previous = payment && typeof payment === "object" ? payment : {};
  const { data, error } = await db
    .from("orders")
    .update({
      payment_provider: "laranjinha",
      payment_method: "pix",
      provider_status: "creating",
      updated_at: new Date().toISOString(),
      payment: { ...previous, provider: "laranjinha", method: "pix", status: "pendente" },
    })
    .eq("id", orderId)
    .eq("status", "aguardando_pagamento")
    .is("transaction_id", null)
    .or(
      "provider_status.is.null,and(provider_status.neq.creating,provider_status.neq.laranjinha_uncertain)",
    )
    .select("id");
  return !error && Array.isArray(data) && data.length === 1;
}

export async function holdLaranjinhaCharge(db: any, orderId: string): Promise<void> {
  await db
    .from("orders")
    .update({ provider_status: "laranjinha_uncertain" })
    .eq("id", orderId)
    .eq("payment_provider", "laranjinha")
    .eq("provider_status", "creating");
}

/** The callback may win this race; never overwrite its paid state/JSON with pending data. */
export async function saveLaranjinhaCharge(
  db: any,
  order: { id: string; payment: unknown },
  charge: Extract<PixChargeResult, { ok: true }>,
  amountCents: number,
): Promise<boolean> {
  const previous = order.payment && typeof order.payment === "object" ? order.payment : {};
  const { data, error } = await db
    .from("orders")
    .update({
      transaction_id: charge.transaction_id,
      payment_method: "pix",
      provider_status: charge.provider_status ?? "pending",
      pix_expiration_date: charge.expiration_date,
      total_amount_cents: amountCents,
      payment: {
        ...previous,
        provider: "laranjinha",
        method: "pix",
        status: "pendente",
        qr_code: charge.qr_code,
        copy_paste: charge.copy_paste,
        expires_in: charge.expires_in,
        expiration_date: charge.expiration_date,
      },
    })
    .eq("id", order.id)
    .eq("payment_provider", "laranjinha")
    .eq("status", "aguardando_pagamento")
    .eq("provider_status", "creating")
    .is("transaction_id", null)
    .select("id");
  if (error) {
    await holdLaranjinhaCharge(db, order.id);
    return false;
  }
  if (data?.length === 1) return true;
  const { data: current, error: readError } = await db
    .from("orders")
    .select("status,transaction_id,payment_provider")
    .eq("id", order.id)
    .maybeSingle();
  return (
    !readError &&
    current?.status === "pago" &&
    current.payment_provider === "laranjinha" &&
    current.transaction_id === charge.transaction_id
  );
}
