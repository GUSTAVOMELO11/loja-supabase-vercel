import type { StatusResult } from "./providers.server";

type CrazyOrder = { id: string; store_id: string; transaction_id: string | null; payment_provider: string | null; payment_method: string | null; total: number; total_amount_cents?: number | null; status: string; payment: unknown; paid_at: string | null };

export function crazypayMatchesOrder(result: StatusResult, order: CrazyOrder): boolean {
  const cents = Math.round(Number(order.total) * 100);
  return order.payment_provider === "crazypay" && order.payment_method === "pix" && !!order.transaction_id &&
    result.transaction_id === order.transaction_id && result.payment_method === "pix" && Number.isSafeInteger(cents) && cents > 0 &&
    result.amount_cents === cents && (order.total_amount_cents == null || order.total_amount_cents === cents) &&
    result.metadata?.["order_id"] === order.id && result.metadata?.["store_id"] === order.store_id && result.metadata?.["provider"] === "crazypay";
}

/** Only authenticated GET results enter here; persisted identity + conditional transition prevent cross-store/race confirmation. */
export async function confirmCrazypayOrder(db: any, order: CrazyOrder, result: StatusResult, purchase: (id: string) => Promise<unknown>): Promise<boolean> {
  if (!crazypayMatchesOrder(result, order)) throw new Error("CrazyPay valor ou associação divergente.");
  if (!result.paid || result.status !== "paid") return false;
  if (order.status === "pago") { await purchase(order.id); return true; }
  if (order.status !== "aguardando_pagamento") return false;
  const previous = order.payment && typeof order.payment === "object" ? order.payment : {};
  const { data, error } = await db.from("orders").update({ status: "pago", provider_status: "paid", paid_at: order.paid_at ?? result.paid_at ?? new Date().toISOString(), ...(result.e2e ? { e2e: result.e2e } : {}), payment: { ...previous, status: "pago", gateway_status: "paid" } })
    .eq("id", order.id).eq("store_id", order.store_id).eq("transaction_id", order.transaction_id).eq("payment_provider", "crazypay").eq("payment_method", "pix").eq("total", order.total).eq("status", "aguardando_pagamento").select("id");
  if (error) throw new Error("Não foi possível salvar a confirmação CrazyPay.");
  if (data?.length !== 1) return false;
  // Existing Purchase/UTMify tracking keeps its own idempotency locks.
  await purchase(order.id);
  return true;
}