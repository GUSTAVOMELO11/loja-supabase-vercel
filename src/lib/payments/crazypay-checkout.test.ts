// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createPixCharge } from "../store.functions";
import { claimCrazypayCharge } from "./crazypay-charge.server";
import { crazypay, CRAZYPAY_BASE } from "./crazypay.server";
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
    provider: "crazypay",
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
  transaction_id: "tx-fixture",
  copy_paste: "000201fixture",
  qr_code: "data:image/png;base64,AAAA",
  amount_cents: 13100,
  expires_in: 3600,
  expiration_date: new Date(Date.now() + 3_600_000).toISOString(),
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
              (!value.includes("crazypay_uncertain") ||
                row["provider_status"] !== "crazypay_uncertain")),
        );
        return q;
      },
      maybeSingle: async () => ({ data: run().data?.[0] ?? null, error: null }),
      then: (resolve: (value: unknown) => unknown) => Promise.resolve(resolve(run())),
    };
    return q;
  });
});

afterEach(() => vi.unstubAllGlobals());

describe("CrazyPay no fluxo existente do checkout", () => {
  it.each([0, 1490, 1790])("checkout com frete de %i centavos chega ao POST com o total salvo e desconto Pix", async (fee) => {
    const grossCents = 14600 + fee;
    const discountCents = Math.round(grossCents * 0.05);
    const totalCents = grossCents - discountCents;
    Object.assign(mocks.order, {
      unit_price: 146,
      shipping_price: fee / 100,
      total: totalCents / 100,
      customer: { ...mocks.order["customer"], phone: "11999999999" },
      address: { street: "Rua teste", number: "1", cep: "01001000", district: "Centro", city: "São Paulo", state: "SP" },
      product_snapshot: { pix_discount: { amount: discountCents / 100 } },
    });
    const fetchMock = vi.fn().mockImplementation(async (_url, init) => {
      const body = JSON.parse(init.body);
      return Response.json({ success: true, data: { id: "tx-fixture", amount: body.amount, payment_method: "pix", status: "PENDING", metadata: body.metadata, pix: { qr_code: "000201fixture", expiration_date: new Date(Date.now() + 3_600_000).toISOString() } } });
    });
    vi.stubGlobal("fetch", fetchMock);
    mocks.create.mockImplementation((_config, input) => crazypay.createPix({ provider: "crazypay", environment: "production", secrets: { public_key: "fixture-public", secret_key: "fixture-secret" }, publicData: {} }, input));

    expect(await invoke()).toMatchObject({ ok: true, copy_paste: "000201fixture" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(`${CRAZYPAY_BASE}/v1/payment-transaction/create`);
    const body = JSON.parse(fetchMock.mock.calls[0]?.[1].body);
    expect(body.amount).toBe(totalCents);
    expect(mocks.create.mock.calls[0]?.[1]).toMatchObject({
      amountCents: totalCents,
      shipping: { fee: 0 },
      items: [{ title: "Mini lavadora", unit_price: totalCents, quantity: 1 }],
    });
    expect(body.items).toEqual([{ title: "Mini lavadora", unit_price: totalCents, quantity: 1, tangible: true, external_ref: "product-fixture" }]);
    expect(body.shipping).toMatchObject({ fee: 0, address: { zip_code: "01001000", country: "BR" } });
    expect(body.items.reduce((sum: number, item: { unit_price: number; quantity: number }) => sum + item.unit_price * item.quantity, 0)).toBe(totalCents);
    expect(mocks.order).toMatchObject({ total: totalCents / 100, total_amount_cents: totalCents, shipping_price: fee / 100, transaction_id: "tx-fixture" });
    expect(await invoke()).toMatchObject({ ok: true, copy_paste: "000201fixture" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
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
    expect(mocks.order["payment"]).toMatchObject({ custom: "preserve", provider: "crazypay" });
  });
  it("trava atomicamente quando dois pedidos já fizeram a leitura inicial", async () => {
    const db = { from: mocks.from };
    const claimed = await Promise.all([
      claimCrazypayCharge(db, { id: mocks.order["id"], store_id: mocks.order["store_id"], payment: mocks.order["payment"] }),
      claimCrazypayCharge(db, { id: mocks.order["id"], store_id: mocks.order["store_id"], payment: mocks.order["payment"] }),
    ]);
    expect(claimed.filter(Boolean)).toHaveLength(1);
  });
  it("cada Pix recebe 30 minutos e recarregar conserva a validade", async () => {
    const created = await invoke();
    expect(created.expires_in).toBe(1800);
    const restored = await invoke();
    expect(restored.copy_paste).toBe(created.copy_paste);
    expect(restored.expires_at).toBe(created.expires_at);
    expect(mocks.create).toHaveBeenCalledTimes(1);
  });
  it("Pix recém-gerado e pendente com data passada recebe prazo e mantém o Copia e Cola", async () => {
    mocks.create.mockResolvedValue({
      ...charge(),
      qr_code: null,
      expiration_date: "0001-01-01T00:00:00Z",
      expires_in: 0,
    });

    const created = await invoke();
    expect(created).toMatchObject({ ok: true, copy_paste: "000201fixture", expires_in: 1800 });
    expect(Date.parse(created.expires_at)).toBeGreaterThan(Date.now());
    expect(await invoke()).toMatchObject({
      copy_paste: created.copy_paste,
      expires_at: created.expires_at,
    });
    expect(mocks.create).toHaveBeenCalledTimes(1);
  });
  it("limita a janela do checkout a 30 minutos quando o gateway oferece mais tempo", async () => {
    const expiration_date = new Date(Date.now() + 86_400_000).toISOString();
    mocks.create.mockResolvedValue({ ...charge(), expiration_date });

    const result = await invoke();
    expect(result.expires_in).toBe(1800);
    expect(result.expires_at).not.toBe(expiration_date);
    expect(mocks.order["pix_expiration_date"]).toBe(result.expires_at);
  });
  it("respeita a expiração quando o gateway indica que o Pix venceu", async () => {
    const expiration_date = "2020-01-01T00:00:00.000Z";
    mocks.create.mockResolvedValue({ ...charge(), provider_status: "expired", expiration_date });

    const result = await invoke();
    expect(result.expires_in).toBe(0);
    expect(Date.parse(result.expires_at)).toBeLessThanOrEqual(Date.now());
  });
  it("timeout mantém bloqueio mesmo após a janela antiga de 60 segundos", async () => {
    mocks.create.mockResolvedValue({ ok: false, uncertain: true, error: "confirmar" });
    expect(await invoke()).toMatchObject({ ok: false, retry_blocked: true });
    mocks.order["updated_at"] = "2020-01-01T00:00:00Z";
    expect(await invoke()).toMatchObject({ ok: false, retry_blocked: true });
    expect(mocks.create).toHaveBeenCalledTimes(1);
    expect(mocks.order["provider_status"]).toBe("crazypay_uncertain");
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
  it("recusa CrazyPay expõe somente o diagnóstico controlado e libera a trava sem criar transação", async () => {
    const provider_diagnostic = { http_status: 422, fields: ["amount"], terms: ["amount", "total"] };
    mocks.create.mockResolvedValueOnce({ ok: false, uncertain: false, error: "recusa", provider_diagnostic });
    expect(await invoke()).toMatchObject({ ok: false, provider_diagnostic, retry_blocked: false });
    expect(mocks.order["provider_status"]).toBeNull();
    expect(mocks.order["transaction_id"]).toBeNull();
  });
  it("transação persistida sem código nunca permite outro POST", async () => {
    mocks.order["payment_provider"] = "crazypay";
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
