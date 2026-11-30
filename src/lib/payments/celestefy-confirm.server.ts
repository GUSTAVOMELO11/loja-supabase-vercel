import { z } from "zod";
import type { StatusResult } from "./providers.server";

type CelestefyOrder = { id: string; store_id: string; transaction_id: string | null; payment_provider: string | null; payment_method: string | null; total: number; total_amount_cents?: number | null; status: string; payment: unknown; paid_at: string | null };
export function celestefyMatchesOrder(result: StatusResult, order: CelestefyOrder): boolean {
  const payment = order.payment && typeof order.payment === "object" ? order.payment as Record<string, unknown> : {};
  const cents = Math.round(Number(order.total) * 100);
  return order.payment_provider === "celestefy" && order.payment_method === "pix" && z.string().uuid().safeParse(order.transaction_id).success &&
    result.transaction_id === order.transaction_id && result.payment_method === "pix" &&
    Number.isSafeInteger(cents) && cents >= 500 && cents <= 100000000 && order.total_amount_cents === cents &&
    payment["provider"] === "celestefy" && payment["authenticated_creation"] === true && payment["creation_order_id"] === order.id &&
    payment["creation_store_id"] === order.store_id && payment["creation_transaction_id"] === order.transaction_id && payment["creation_amount_cents"] === cents;
}
/** Public HTTPS lookup only for identity saved by authenticated creation; amount remains the immutable local snapshot. */
export async function confirmCelestefyOrder(db: any, order: CelestefyOrder, result: StatusResult, purchase: (id: string) => Promise<unknown>): Promise<boolean> {
  if (!celestefyMatchesOrder(result, order)) throw new Error("Celestefy: associação ou snapshot divergente.");
  if (!result.paid || result.status !== "paid") return false;
  if (order.status === "pago") { await purchase(order.id); return true; }
  if (order.status !== "aguardando_pagamento") return false;
  const previous = order.payment && typeof order.payment === "object" ? order.payment : {};
  const { data, error } = await db.from("orders").update({ status: "pago", provider_status: "paid", paid_at: order.paid_at ?? new Date().toISOString(), payment: { ...previous, provider: "celestefy", status: "pago", gateway_status: "paid" } })
    .eq("id", order.id).eq("store_id", order.store_id).eq("transaction_id", order.transaction_id).eq("payment_provider", "celestefy").eq("payment_method", "pix").eq("total", order.total).eq("total_amount_cents", order.total_amount_cents).eq("status", "aguardando_pagamento").select("id");
  if (error) throw new Error("Não foi possível salvar a confirmação Celestefy.");
  if (data?.length !== 1) return false;
  await purchase(order.id);
  return true;
}