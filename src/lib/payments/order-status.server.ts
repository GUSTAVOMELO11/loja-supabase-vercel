/** Consulta o status do pagamento de um pedido. Credenciais ficam só no servidor. */
export async function checkOrderPaymentStatus(orderNumber: string): Promise<{ found: boolean; status: string; paid_at: string | null }> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: row } = await supabaseAdmin
    .from("orders")
    .select("id, status, store_id, transaction_id, payment, paid_at, payment_provider, payment_method, total, total_amount_cents")
    .eq("order_number", orderNumber)
    .maybeSingle();
  if (!row) return { found: false, status: "desconhecido", paid_at: null };
  const current = { found: true, status: row.status as string, paid_at: (row.paid_at as string | null) ?? null };
  if (row.status !== "aguardando_pagamento" || !row.transaction_id || !row.store_id) return current;

  const { loadOrderPayment, toGatewayConfig } = await import("./resolve.server");
  const settings = await loadOrderPayment(row.store_id as string, row);
  if (!settings || settings.provider === "none") return current;
  const persistedLunarReference = (row.payment as { external_id?: unknown } | null)?.external_id;
  if (row.payment_provider === "lunarpay" || settings.provider === "lunarpay") {
    if (typeof persistedLunarReference !== "string" || settings.provider !== "lunarpay" || row.payment_provider !== "lunarpay" || row.payment_method !== "pix" || settings.store_id !== row.store_id) return current;
    const { lunarpayReference } = await import("./lunarpay-reference");
    const { lunarpayMatchesOrder } = await import("./lunarpay-confirm.server");
    const cents = Math.round(Number(row.total) * 100);
    if (!lunarpayMatchesOrder({ paid: false, status: "pending", transaction_id: row.transaction_id, payment_method: "pix", amount_cents: cents, metadata: { external_id: lunarpayReference(row.store_id, row.id) } }, { ...row, store_id: row.store_id, total: Number(row.total) })) return current;
  }
  if ((row.payment_provider === "celestefy" || settings.provider === "celestefy") && (row.payment_provider !== settings.provider || row.payment_method !== "pix" || settings.store_id !== row.store_id)) return current;
  if (row.payment_provider === "celestefy") {
    const { celestefyMatchesOrder } = await import("./celestefy-confirm.server");
    if (!celestefyMatchesOrder({ paid: false, status: "pending", transaction_id: row.transaction_id, payment_method: "pix" }, { ...row, store_id: row.store_id, total: Number(row.total) })) return current;
  }
  if ((row.payment_provider === "crazypay" || settings.provider === "crazypay") && (row.payment_provider !== settings.provider || row.payment_method !== "pix" || settings.store_id !== row.store_id)) return current;
  if ((row.payment_provider === "westpay" || settings.provider === "westpay") && row.payment_provider !== settings.provider) return current;
  const { getProvider } = await import("./providers.server");
  const gateway = getProvider(settings.provider);
  if (!gateway) return current;

  try {
    const result = row.payment_provider === "lunarpay" && typeof persistedLunarReference === "string"
      ? await gateway.getStatus(toGatewayConfig(settings), row.transaction_id, { external_id: persistedLunarReference })
      : await gateway.getStatus(toGatewayConfig(settings), row.transaction_id as string);
    if (row.payment_provider === "lunarpay") {
      const { confirmLunarpayOrder } = await import("./lunarpay-confirm.server");
      const { sendPurchaseForOrder } = await import("../meta.server");
      const paid = await confirmLunarpayOrder(supabaseAdmin, { ...row, store_id: row.store_id, total: Number(row.total) }, result, sendPurchaseForOrder);
      return paid ? { found: true, status: "pago", paid_at: row.paid_at ?? new Date().toISOString() } : current;
    }
    if (row.payment_provider === "celestefy") {
      const { confirmCelestefyOrder } = await import("./celestefy-confirm.server");
      const { sendPurchaseForOrder } = await import("../meta.server");
      const paid = await confirmCelestefyOrder(supabaseAdmin, { ...row, store_id: row.store_id, total: Number(row.total) }, result, sendPurchaseForOrder);
      return paid ? { found: true, status: "pago", paid_at: row.paid_at ?? new Date().toISOString() } : current;
    }
    if (row.payment_provider === "crazypay") {
      const { confirmCrazypayOrder } = await import("./crazypay-confirm.server");
      const { sendPurchaseForOrder } = await import("../meta.server");
      const paid = await confirmCrazypayOrder(supabaseAdmin, { ...row, store_id: row.store_id as string, total: Number(row.total) }, result, sendPurchaseForOrder);
      return paid ? { found: true, status: "pago", paid_at: row.paid_at ?? result.paid_at ?? new Date().toISOString() } : current;
    }
    if (row.payment_provider === "laranjinha") {
      const { confirmLaranjinhaOrder } = await import("./laranjinha-confirm.server");
      const { sendPurchaseForOrder } = await import("../meta.server");
      const paid = await confirmLaranjinhaOrder(supabaseAdmin, { ...row, store_id: row.store_id as string }, row.transaction_id as string, result, sendPurchaseForOrder);
      return paid ? { found: true, status: "pago", paid_at: row.paid_at ?? result.paid_at ?? new Date().toISOString() } : current;
    }
    const { orderPaymentMethod } = await import("../order-payment");
    if (orderPaymentMethod(row) === "card") {
      const { confirmCardOrder } = await import("./card-confirm.server");
      const { sendPurchaseForOrder } = await import("../meta.server");
      const status = await confirmCardOrder(supabaseAdmin, row, result, sendPurchaseForOrder);
      return status === "paid" ? { found: true, status: "pago", paid_at: row.paid_at ?? result.paid_at ?? new Date().toISOString() } : current;
    }
    if (row.payment_provider === "westpay") {
      const { confirmWestpayOrder } = await import("./westpay-confirm.server");
      const { sendPurchaseForOrder } = await import("@/lib/meta.server");
      const paid = await confirmWestpayOrder(supabaseAdmin, { ...row, store_id: row.store_id as string, total: Number(row.total) }, result, sendPurchaseForOrder);
      return paid ? { found: true, status: "pago", paid_at: row.paid_at ?? result.paid_at ?? new Date().toISOString() } : current;
    }
    if (!result.paid) return current;
    const paidAt = new Date().toISOString();
    const payment = (row.payment ?? {}) as Record<string, unknown>;
    await supabaseAdmin
      .from("orders")
      .update({
        status: "pago",
        paid_at: paidAt,
        provider_status: "paid",
        ...(result.e2e ? { e2e: result.e2e } : {}),
        payment: { ...payment, status: "pago", gateway_status: result.status },
      } as never)
      .eq("id", row.id)
      .neq("status", "pago");
    const { sendPurchaseForOrder } = await import("@/lib/meta.server");
    await sendPurchaseForOrder(row.id as string);
    return { found: true, status: "pago", paid_at: paidAt };
  } catch {
    return current;
  }
}
