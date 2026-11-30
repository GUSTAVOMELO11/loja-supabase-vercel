import type { StatusResult } from "./providers.server";

export type LaranjinhaOrder = {
  id: string;
  store_id: string;
  total: number | string;
  status: string;
  transaction_id: string | null;
  payment_provider: string | null;
  payment_method: string | null;
};

/** API verification and atomic database checks are shared by callback and polling. */
export async function confirmLaranjinhaOrder(
  db: any,
  order: LaranjinhaOrder,
  transactionId: string,
  result: StatusResult,
  purchase: (id: string) => Promise<unknown>,
  deliveryId?: string,
) {
  if (
    order.payment_provider !== "laranjinha" ||
    order.payment_method !== "pix" ||
    (order.transaction_id && order.transaction_id !== transactionId) ||
    result.amount_cents !== Math.round(Number(order.total) * 100) ||
    result.metadata?.["order_id"] !== order.id ||
    result.metadata?.["store_id"] !== order.store_id
  ) {
    throw new Error("LARANJINHA_ORDER_MISMATCH");
  }
  if (!result.paid || result.status !== "paid") return false;
  const paidAt = result.paid_at ?? new Date().toISOString();
  const { data, error } = await db.rpc("confirm_laranjinha_payment", {
    p_store_id: order.store_id,
    p_order_id: order.id,
    p_transaction_id: transactionId,
    p_amount_cents: result.amount_cents,
    p_paid_at: paidAt,
    p_delivery_id: deliveryId ?? null,
  });
  if (error || !data || typeof data.paid !== "boolean")
    throw new Error("LARANJINHA_CONFIRM_UNAVAILABLE");
  // Existing analytics/shipping helpers own their own locks and retries. Receipts deduplicate the financial transition.
  if (data.paid) await purchase(order.id);
  return data.paid as boolean;
}
