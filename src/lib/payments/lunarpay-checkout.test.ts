// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPixCharge } from "../store.functions";
import { claimLunarpayCharge } from "./lunarpay-charge.server";
const mocks = vi.hoisted(() => ({
  order: {} as Record<string, any>,
  create: vi.fn(),
  from: vi.fn(),
  failSave: false,
}));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    const b = { middleware: () => b, inputValidator: () => b, handler: (fn: unknown) => fn };
    return b;
  },
}));
vi.mock("@tanstack/react-start/server", () => ({
  getRequest: () => new Request("https://store.example/checkout"),
}));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: mocks.from } }));
vi.mock("./resolve.server", () => ({
  loadStorePayment: async () => ({
    provider: "lunarpay",
    store_id: "eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8",
    enabled: true,
    pix_config: {},
    secret_data: {},
    public_data: {},
  }),
  toGatewayConfig: (row: unknown) => row,
}));
vi.mock("./providers.server", () => ({ getProvider: () => ({ createPix: mocks.create }) }));
vi.mock("../utmify.server", () => ({ syncUtmifyOrder: vi.fn() }));
const invoke = () =>
  (createPixCharge as unknown as (args: { data: { order_number: string } }) => Promise<any>)({
    data: { order_number: "TEST-1234" },
  });
const charge = () => ({
  ok: true,
  transaction_id: "f47ac10b-58cc-4372-a567-0e02b2c3d479",
  copy_paste: "000201fixture",
  qr_code: "data:image/png;base64,AAAA",
  amount_cents: 13100,
  expires_in: 1200,
  expiration_date: new Date(Date.now() + 1_200_000).toISOString(),
  provider_status: "pending",
});

beforeEach(async () => {
  // Warm the mocked dynamic import before concurrent handler calls (Vitest module-mock initialization).
  await import("@/integrations/supabase/client.server");
  vi.clearAllMocks();
  mocks.failSave = false;
  mocks.order = {
    id: "b34b25ab-ade5-4fb6-9b37-e815d76069a8",
    order_number: "TEST-1234",
    total: 131,
    unit_price: 137.9,
    shipping_price: 0,
    quantity: 1,
    status: "aguardando_pagamento",
    store_id: "eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8",
    product_id: "product-fixture",
    customer: { name: "Ana Silva", email: "ana@example.com", document: "52998224725" },
    payment: { custom: "preserve" },
    transaction_id: null,
    provider_status: null,
    payment_provider: null,
    payment_method: "pix",
    product_snapshot: { pix_discount: { amount: 6.9 } },
  };
  mocks.create.mockImplementation(async () => charge());
  mocks.from.mockImplementation((table: string) => {
    let patch: Record<string, unknown> | undefined;
    const filters: Array<(row: Record<string, any>) => boolean> = [];
    const product = {
      id: "product-fixture",
      title: "Mini lavadora",
      store_id: mocks.order["store_id"],
      active: true,
    };
    const run = () => {
      const row = table === "orders" ? mocks.order : product;
      if (patch?.["transaction_id"] && mocks.failSave)
        return { data: null, error: { message: "storage unavailable" } };
      if (!filters.every((test) => test(row))) return { data: [], error: null };
      if (patch) Object.assign(row, patch);
      return { data: [{ ...row }], error: null };
    };
    const q = {
      select: () => q,
      update: (value: Record<string, unknown>) => {
        patch = value;
        return q;
      },
      eq: (key: string, value: unknown) => {
        filters.push((row) => row[key] === value);
        return q;
      },
      is: (key: string, value: unknown) => {
        filters.push((row) => row[key] === value);
        return q;
      },
      or: (value: string) => {
        filters.push(
          (row) =>
            row["provider_status"] == null ||
            (row["provider_status"] !== "creating" &&
              (!value.includes("lunarpay_uncertain") ||
                row["provider_status"] !== "lunarpay_uncertain")),
        );
        return q;
      },
      maybeSingle: async () => ({ data: run().data?.[0] ?? null, error: null }),
      then: (resolve: (value: unknown) => unknown) => Promise.resolve(resolve(run())),
    };
    return q;
  });
});

describe("LunarPay no fluxo existente do checkout", () => {
  it("duas solicitações concorrentes enviam só uma cobrança com valor e IDs do servidor", async () => {
    let release: () => void = () => {};
    let started: () => void = () => {};
    const inGateway = new Promise<void>((resolve) => {
      started = resolve;
    });
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    mocks.create.mockImplementation(async () => {
      started();
      await gate;
      return charge();
    });
    const first = invoke();
    await inGateway;
    const second = invoke();
    release();
    const results = await Promise.all([first, second]);
    expect(results.filter((result) => result.ok)).toHaveLength(1);
    expect(mocks.create).toHaveBeenCalledTimes(1);
    expect(mocks.create.mock.calls[0]?.[1]).toMatchObject({
      amountCents: 13100,
      amount: 131,
      metadata: { order_id: mocks.order["id"], store_id: mocks.order["store_id"] },
    });
    expect(mocks.order["payment"]).toMatchObject({ custom: "preserve", provider: "lunarpay", external_id: `lunar:${mocks.order["store_id"]}:${mocks.order["id"]}`, creation_transaction_id: charge().transaction_id, creation_amount_cents: 13100 });
  });
  it("trava atomicamente quando dois pedidos já fizeram a leitura inicial", async () => {
    const db = { from: mocks.from };
    const claimed = await Promise.all([
      claimLunarpayCharge(db, { id: mocks.order["id"], store_id: mocks.order["store_id"], payment: mocks.order["payment"] }),
      claimLunarpayCharge(db, { id: mocks.order["id"], store_id: mocks.order["store_id"], payment: mocks.order["payment"] }),
    ]);
    expect(claimed.filter(Boolean)).toHaveLength(1);
  });
  it("preserva o limite real de 20 minutos da LunarPay e não o reinicia ao recarregar", async () => {
    const created = await invoke();
    expect(created.expires_in).toBeGreaterThanOrEqual(1198);
    expect(created.expires_in).toBeLessThanOrEqual(1200);
    const restored = await invoke();
    expect(restored.copy_paste).toBe(created.copy_paste);
    expect(restored.expires_at).toBe(created.expires_at);
    expect(mocks.create).toHaveBeenCalledTimes(1);
  });
  it("timeout mantém bloqueio mesmo após a janela antiga de 60 segundos", async () => {
    mocks.create.mockResolvedValue({ ok: false, uncertain: true, error: "confirmar" });
    expect(await invoke()).toMatchObject({ ok: false, retry_blocked: true });
    mocks.order["updated_at"] = "2020-01-01T00:00:00Z";
    expect(await invoke()).toMatchObject({ ok: false, retry_blocked: true });
    expect(mocks.create).toHaveBeenCalledTimes(1);
    expect(mocks.order["provider_status"]).toBe("lunarpay_uncertain");
  });
  it("exceção de criação e falha ao salvar também bloqueiam um novo POST", async () => {
    mocks.create.mockRejectedValueOnce(new Error("connection lost"));
    expect(await invoke()).toMatchObject({ ok: false, retry_blocked: true });
    expect(await invoke()).toMatchObject({ ok: false, retry_blocked: true });
    expect(mocks.create).toHaveBeenCalledTimes(1);
    mocks.order["provider_status"] = null;
    mocks.failSave = true;
    expect(await invoke()).toMatchObject({ ok: false, retry_blocked: true });
    expect(await invoke()).toMatchObject({ ok: false, retry_blocked: true });
    expect(mocks.create).toHaveBeenCalledTimes(2);
  });
  it("não regride pago se a confirmação ganhar a corrida contra o salvamento da criação", async () => {
    mocks.create.mockImplementation(async () => {
      const result = charge();
      Object.assign(mocks.order, {
        status: "pago",
        transaction_id: result.transaction_id,
        provider_status: "paid",
        payment: { status: "pago", gateway_status: "paid" },
      });
      return result;
    });
    expect(await invoke()).toMatchObject({ ok: false, retry_blocked: true });
    expect(mocks.order["status"]).toBe("pago");
    expect(mocks.order["provider_status"]).toBe("paid");
    expect(mocks.order["payment"]).toEqual({ status: "pago", gateway_status: "paid" });
  });
  it("recusa comprovada libera correção, mas pedido cancelado nunca envia cobrança", async () => {
    mocks.create.mockResolvedValueOnce({ ok: false, uncertain: false, error: "invalid payer" });
    expect((await invoke()).ok).toBe(false);
    expect(mocks.order["provider_status"]).toBeNull();
    expect((await invoke()).ok).toBe(true);
    mocks.order["status"] = "cancelado";
    mocks.order["transaction_id"] = null;
    mocks.order["provider_status"] = null;
    expect((await invoke()).ok).toBe(false);
    expect(mocks.create).toHaveBeenCalledTimes(2);
  });
  it("transação persistida sem código nunca permite outro POST", async () => {
    mocks.order["payment_provider"] = "lunarpay";
    mocks.order["transaction_id"] = "persisted-tx";
    expect(await invoke()).toMatchObject({ ok: false, retry_blocked: true });
    expect(mocks.create).not.toHaveBeenCalled();
  });
  it("não envia postback nem perde loja/itens no fluxo existente", async () => {
    expect((await invoke()).ok).toBe(true);
    const payload = mocks.create.mock.calls[0]?.[1];
    expect(payload).toMatchObject({ amountCents: 13100, items: [{ unit_price: 13100, quantity: 1, tangible: true }] });
    expect(payload).not.toHaveProperty("postbackUrl");
  });
});
