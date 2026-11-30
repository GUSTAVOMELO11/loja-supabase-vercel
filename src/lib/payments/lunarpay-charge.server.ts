import { lunarpayReference } from "./lunarpay-reference";
import type { PixChargeResult } from "./providers.server";

/** Durable, store-scoped claim: no timeout unlock for ambiguous non-idempotent POSTs. */
export async function claimLunarpayCharge(db: any, order: { id: string; store_id: string; payment: unknown }): Promise<boolean> {
  const previous = order.payment && typeof order.payment === "object" ? order.payment : {};
  const { data, error } = await db.from("orders").update({ payment_provider: "lunarpay", payment_method: "pix", provider_status: "creating", updated_at: new Date().toISOString(), payment: { ...previous, provider: "lunarpay", method: "pix", status: "pendente", external_id: lunarpayReference(order.store_id, order.id) } })
    .eq("id", order.id).eq("store_id", order.store_id).eq("status", "aguardando_pagamento").is("transaction_id", null)
    .or("provider_status.is.null,and(provider_status.neq.creating,provider_status.neq.lunarpay_uncertain)").select("id");
  return !error && data?.length === 1;
}
export async function holdLunarpayCharge(db: any, order: { id: string; store_id: string }): Promise<void> {
  await db.from("orders").update({ provider_status: "lunarpay_uncertain" }).eq("id", order.id).eq("store_id", order.store_id).eq("payment_provider", "lunarpay").eq("provider_status", "creating");
}
export async function saveLunarpayCharge(db: any, order: { id: string; store_id: string; payment: unknown }, charge: Extract<PixChargeResult, { ok: true }>, amountCents: number): Promise<boolean> {
  const previous = order.payment && typeof order.payment === "object" ? order.payment : {};
  try {
    const { data, error } = await db.from("orders").update({ transaction_id: charge.transaction_id, payment_method: "pix", provider_status: charge.provider_status ?? "pending", pix_expiration_date: charge.expiration_date, total_amount_cents: amountCents, e2e: charge.e2e ?? null,
      payment: { ...previous, provider: "lunarpay", method: "pix", status: "pendente", authenticated_creation: true, creation_order_id: order.id, creation_store_id: order.store_id, creation_transaction_id: charge.transaction_id, creation_amount_cents: amountCents, external_id: lunarpayReference(order.store_id, order.id), qr_code: charge.qr_code, copy_paste: charge.copy_paste, expires_in: charge.expires_in, expiration_date: charge.expiration_date } })
      .eq("id", order.id).eq("store_id", order.store_id).eq("payment_provider", "lunarpay").eq("status", "aguardando_pagamento").eq("provider_status", "creating").eq("total", amountCents / 100).is("transaction_id", null).select("id");
    if (!error && data?.length === 1) return true;
  } catch { /* The durable creating lock must remain even if the database is unreachable. */ }
  await holdLunarpayCharge(db, order);
  return false;
}