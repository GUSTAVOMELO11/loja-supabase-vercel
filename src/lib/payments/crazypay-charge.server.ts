import type { PixChargeResult } from "./providers.server";

/** Durable, store-scoped claim: no timeout unlock for ambiguous non-idempotent POSTs. */
export async function claimCrazypayCharge(db: any, order: { id: string; store_id: string; payment: unknown }): Promise<boolean> {
  const previous = order.payment && typeof order.payment === "object" ? order.payment : {};
  const { data, error } = await db.from("orders").update({ payment_provider: "crazypay", payment_method: "pix", provider_status: "creating", updated_at: new Date().toISOString(), payment: { ...previous, provider: "crazypay", method: "pix", status: "pendente" } })
    .eq("id", order.id).eq("store_id", order.store_id).eq("status", "aguardando_pagamento").is("transaction_id", null)
    .or("provider_status.is.null,and(provider_status.neq.creating,provider_status.neq.crazypay_uncertain)").select("id");
  return !error && data?.length === 1;
}
export async function holdCrazypayCharge(db: any, order: { id: string; store_id: string }): Promise<void> {
  await db.from("orders").update({ provider_status: "crazypay_uncertain" }).eq("id", order.id).eq("store_id", order.store_id).eq("payment_provider", "crazypay").eq("provider_status", "creating");
}
export async function saveCrazypayCharge(db: any, order: { id: string; store_id: string; payment: unknown }, charge: Extract<PixChargeResult, { ok: true }>, amountCents: number): Promise<boolean> {
  const previous = order.payment && typeof order.payment === "object" ? order.payment : {};
  try {
    const { data, error } = await db.from("orders").update({ transaction_id: charge.transaction_id, payment_method: "pix", provider_status: charge.provider_status ?? "pending", pix_expiration_date: charge.expiration_date, total_amount_cents: amountCents, e2e: charge.e2e ?? null,
      payment: { ...previous, provider: "crazypay", method: "pix", status: "pendente", qr_code: charge.qr_code, copy_paste: charge.copy_paste, expires_in: charge.expires_in, expiration_date: charge.expiration_date } })
      .eq("id", order.id).eq("store_id", order.store_id).eq("payment_provider", "crazypay").eq("status", "aguardando_pagamento").eq("provider_status", "creating").is("transaction_id", null).select("id");
    if (!error && data?.length === 1) return true;
  } catch { /* The durable creating lock must remain even if the database is unreachable. */ }
  await holdCrazypayCharge(db, order);
  return false;
}