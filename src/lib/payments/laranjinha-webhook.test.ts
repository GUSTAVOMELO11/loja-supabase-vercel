// @vitest-environment node
import { beforeEach, afterEach, describe, it, expect, vi } from "vitest";
import { createHmac } from "node:crypto";
import { handleLaranjinhaWebhook } from "./laranjinha-webhook.server";
import { laranjinha } from "./laranjinha.server";
import { confirmLaranjinhaOrder } from "./laranjinha-confirm.server";

const mocks = vi.hoisted(() => ({ load: vi.fn(), rpc: vi.fn(), purchase: vi.fn(), from: vi.fn() }));
vi.mock("./resolve.server", () => ({
  loadStorePayment: mocks.load,
  toGatewayConfig: (row: unknown) => row,
}));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: { from: mocks.from, rpc: mocks.rpc },
}));
vi.mock("../meta.server", () => ({ sendPurchaseForOrder: mocks.purchase }));
const storeId = "eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8";
const order = {
  id: "b34b25ab-ade5-4fb6-9b37-e815d76069a8",
  store_id: storeId,
  total: 131,
  status: "aguardando_pagamento",
  transaction_id: "charge-123",
  payment_provider: "laranjinha",
  payment_method: "pix",
  paid_at: null,
  payment: { provider: "laranjinha" },
};
const confirmed = {
  paid: true,
  status: "paid",
  amount_cents: 13100,
  paid_at: "2026-11-18T12:00:00Z",
  metadata: { order_id: order.id, store_id: storeId },
};
let status: ReturnType<typeof vi.spyOn>;
function request(
  event = "sale.paid",
  overrides: Record<string, unknown> = {},
  headers: Record<string, string> = {},
) {
  const raw = JSON.stringify({
    id: "event-1",
    event,
    data: { event, intent_id: "charge-123", amount_cents: 13100, ...overrides },
  });
  const timestamp = String(Math.floor(Date.now() / 1000));
  return new Request(`https://store.example/api/public/webhooks/laranjinha?store_id=${storeId}`, {
    method: "POST",
    body: raw,
    headers: {
      "X-Laranjinha-Event": event,
      "X-Laranjinha-Delivery": "delivery-1",
      "X-Laranjinha-Timestamp": timestamp,
      "X-Laranjinha-Signature": `t=${timestamp},v1=${createHmac("sha256", "webhook-fixture").update(`${timestamp}.${raw}`).digest("hex")}`,
      ...headers,
    },
  });
}
beforeEach(() => {
  vi.clearAllMocks();
  mocks.load.mockResolvedValue({
    provider: "laranjinha",
    environment: "production",
    secrets: { api_key: "sk_live_fixture", webhook_secret: "webhook-fixture" },
  });
  mocks.rpc.mockResolvedValue({
    data: { paid: true, transitioned: true, duplicate: false },
    error: null,
  });
  mocks.purchase.mockResolvedValue(undefined);
  mocks.from.mockImplementation(() => {
    const query = {
      select: () => query,
      eq: vi.fn(() => query),
      maybeSingle: async () => ({ data: order, error: null }),
    };
    return query;
  });
  status = vi.spyOn(laranjinha, "getStatus").mockResolvedValue(confirmed);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("Webhook Laranjinha", () => {
  it("só confirma venda assinada, reconfirmada e da loja/provedor originais", async () => {
    expect((await handleLaranjinhaWebhook(request())).status).toBe(200);
    expect(mocks.load).toHaveBeenCalledWith(storeId, "laranjinha");
    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith(
      "confirm_laranjinha_payment",
      expect.objectContaining({
        p_store_id: storeId,
        p_order_id: order.id,
        p_transaction_id: "charge-123",
        p_amount_cents: 13100,
        p_delivery_id: "delivery-1",
      }),
    );
    expect(mocks.purchase).toHaveBeenCalledExactlyOnceWith(order.id);
  });
  it("recusa assinatura ausente ou inválida antes de consultar cobrança ou confirmar pedido", async () => {
    for (const value of ["", "t=123,v1=bad"])
      expect(
        (
          await handleLaranjinhaWebhook(
            request("sale.paid", {}, { "X-Laranjinha-Signature": value }),
          )
        ).status,
      ).toBe(401);
    expect(status).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("eventos de QR criado e MED nunca liberam pedidos", async () => {
    for (const event of ["sale.created", "med.updated"])
      expect((await handleLaranjinhaWebhook(request(event))).status).toBe(200);
    expect(status).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.purchase).not.toHaveBeenCalled();
  });
  it("não aceita cabeçalho de evento divergente nem valor divergente do GET", async () => {
    expect(
      (
        await handleLaranjinhaWebhook(
          request("sale.paid", {}, { "X-Laranjinha-Event": "sale.created" }),
        )
      ).status,
    ).toBe(400);
    expect(
      (await handleLaranjinhaWebhook(request("sale.paid", { amount_cents: 13099 }))).status,
    ).toBe(400);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it.each([
    { paid: false, status: "pending" },
    { metadata: { order_id: order.id, store_id: "another-store" } },
    { amount_cents: 13000 },
  ])("pagamento pendente ou referências/valor inválidos não confirmam: %j", async (patch) => {
    status.mockResolvedValue({ ...confirmed, ...patch });
    expect((await handleLaranjinhaWebhook(request())).status).toBeGreaterThanOrEqual(400);
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.purchase).not.toHaveBeenCalled();
  });
  it("erro transitório não é reconhecido como entrega concluída", async () => {
    status.mockRejectedValue(new Error("network"));
    expect((await handleLaranjinhaWebhook(request())).status).toBe(503);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("reentrega mantém a mesma chave de recibo e deixa a deduplicação na transação do banco", async () => {
    await handleLaranjinhaWebhook(request());
    mocks.rpc.mockResolvedValue({
      data: { paid: true, transitioned: false, duplicate: true },
      error: null,
    });
    expect((await handleLaranjinhaWebhook(request())).status).toBe(200);
    expect(mocks.rpc.mock.calls[1]).toEqual(mocks.rpc.mock.calls[0]);
  });
  it("recupera criação incerta apenas com referência validada na API", async () => {
    const purchase = vi.fn();
    expect(
      await confirmLaranjinhaOrder(
        { rpc: mocks.rpc },
        { ...order, transaction_id: null },
        "charge-123",
        confirmed,
        purchase,
      ),
    ).toBe(true);
    await expect(
      confirmLaranjinhaOrder(
        { rpc: mocks.rpc },
        { ...order, payment_provider: "freepay" },
        "charge-123",
        confirmed,
        purchase,
      ),
    ).rejects.toThrow("MISMATCH");
    await expect(
      confirmLaranjinhaOrder({ rpc: mocks.rpc }, order, "wrong-charge", confirmed, purchase),
    ).rejects.toThrow("MISMATCH");
  });
  it("respeita recusa do banco e não entrega para pedido cancelado/reembolsado", async () => {
    mocks.rpc.mockResolvedValue({
      data: { paid: false, transitioned: false, duplicate: false },
      error: null,
    });
    expect((await handleLaranjinhaWebhook(request())).status).toBe(200);
    expect(mocks.purchase).not.toHaveBeenCalled();
  });
  it("responde antes de 15 segundos quando uma dependência trava e permite nova entrega", async () => {
    vi.useFakeTimers();
    status.mockImplementation(() => new Promise(() => {}));
    const response = handleLaranjinhaWebhook(request());
    await vi.advanceTimersByTimeAsync(12_001);
    expect((await response).status).toBe(503);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});
