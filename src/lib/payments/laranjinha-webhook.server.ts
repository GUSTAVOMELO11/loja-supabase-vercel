import { z } from "zod";
import { laranjinha, verifyLaranjinhaSignature } from "./laranjinha.server";
import { confirmLaranjinhaOrder } from "./laranjinha-confirm.server";

const sale = z.object({
  event: z.string().max(60),
  data: z.object({
    event: z.string().max(60),
    intent_id: z.string().trim().min(1).max(100),
    amount_cents: z.number().int().min(100).max(10_000_000),
  }),
});

async function readBody(request: Request): Promise<string | null> {
  const reader = request.body?.getReader();
  if (!reader) return "";
  const parts: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 64_000) {
        await reader.cancel();
        return null;
      }
      parts.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const body = new Uint8Array(size);
  let offset = 0;
  for (const part of parts) {
    body.set(part, offset);
    offset += part.byteLength;
  }
  return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(body);
}

async function processWebhook(request: Request): Promise<Response> {
  const storeId = z.string().uuid().safeParse(new URL(request.url).searchParams.get("store_id"));
  const delivery = request.headers.get("x-laranjinha-delivery") ?? "";
  if (!storeId.success || !/^[\x21-\x7e]{1,100}$/.test(delivery))
    return new Response("invalid reference", { status: 400 });
  const signature = request.headers.get("x-laranjinha-signature");
  const timestamp = request.headers.get("x-laranjinha-timestamp");
  if (!signature || !timestamp) return new Response("signature required", { status: 401 });
  const raw = await readBody(request);
  if (raw === null) return new Response("payload too large", { status: 413 });
  const { loadStorePayment, toGatewayConfig } = await import("./resolve.server");
  // Explicit store + provider; today's active gateway never supplies an old payment's credentials.
  const settings = await loadStorePayment(storeId.data, "laranjinha");
  if (!settings || settings.provider !== "laranjinha")
    return new Response("not configured", { status: 401 });
  const config = toGatewayConfig(settings);
  if (!verifyLaranjinhaSignature(raw, signature, timestamp, config.secrets["webhook_secret"] ?? ""))
    return new Response("invalid signature", { status: 401 });
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return new Response("invalid JSON", { status: 400 });
  }
  const event = z.object({ event: z.string().max(60) }).safeParse(body);
  if (!event.success || event.data.event !== request.headers.get("x-laranjinha-event"))
    return new Response("invalid event", { status: 400 });
  // sale.created and med.updated cannot release an order or mutate a balance.
  if (event.data.event !== "sale.paid") return new Response("ok");
  const parsed = sale.safeParse(body);
  if (!parsed.success || parsed.data.data.event !== "sale.paid")
    return new Response("invalid sale", { status: 400 });
  const tx = parsed.data.data.intent_id;
  const confirmed = await laranjinha.getStatus(config, tx);
  if (!confirmed.paid || confirmed.status !== "paid")
    return new Response("payment not confirmed", { status: 503 });
  if (confirmed.amount_cents !== parsed.data.data.amount_cents)
    return new Response("amount mismatch", { status: 400 });
  const orderId = z.string().uuid().safeParse(confirmed.metadata?.["order_id"]);
  if (!orderId.success || confirmed.metadata?.["store_id"] !== storeId.data)
    return new Response("reference mismatch", { status: 400 });
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: order, error } = await supabaseAdmin
    .from("orders")
    .select("id,store_id,total,status,transaction_id,payment_provider,payment_method")
    .eq("id", orderId.data)
    .eq("store_id", storeId.data)
    .eq("payment_provider", "laranjinha")
    .maybeSingle();
  if (error) return new Response("unavailable", { status: 503 });
  if (!order || order.store_id !== storeId.data)
    return new Response("order unavailable", { status: 503 });
  const { sendPurchaseForOrder } = await import("../meta.server");
  await confirmLaranjinhaOrder(
    supabaseAdmin,
    { ...order, store_id: storeId.data },
    tx,
    confirmed,
    sendPurchaseForOrder,
    delivery,
  );
  return new Response("ok");
}

/** A slow dependency returns retryable 503 before the provider's 15s deadline; never acknowledge unfinished work. */
export async function handleLaranjinhaWebhook(request: Request): Promise<Response> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      processWebhook(request).catch(() => new Response("unavailable", { status: 503 })),
      new Promise<Response>((resolve) => {
        timer = setTimeout(() => resolve(new Response("retry later", { status: 503 })), 12_000);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}
