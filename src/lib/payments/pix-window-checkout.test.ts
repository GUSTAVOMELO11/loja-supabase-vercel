// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createPixCharge } from "../store.functions";
import { PAYMENT_PROVIDERS } from "./catalog";
const mocks = vi.hoisted(() => ({
  order: {} as Record<string, any>,
  create: vi.fn(),
  from: vi.fn(),
  failSave: false,
  provider: "freepay",
  background: false,
  tasks: [] as Promise<unknown>[],
  sync: vi.fn(),
}));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    const b = { middleware: () => b, inputValidator: () => b, handler: (fn: unknown) => fn };
    return b;
  },
}));
vi.mock("@tanstack/react-start/server", () => ({
  getRequest: () => Object.assign(new Request("https://store.example/checkout"), mocks.background ? { waitUntil: (task: Promise<unknown>) => { mocks.tasks.push(task); } } : {}),
}));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: mocks.from } }));
vi.mock("./resolve.server", () => ({
  loadStorePayment: async () => ({
    provider: mocks.provider,
    store_id: "eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8",
    enabled: true,
    pix_config: {},
    secret_data: {},
    public_data: {},
  }),
  toGatewayConfig: (row: unknown) => row,
}));
vi.mock("./providers.server", () => ({ getProvider: () => ({ createPix: mocks.create }) }));
vi.mock("../utmify.server", () => ({ syncUtmifyOrder: mocks.sync }));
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
  expires_in: 3600,
  expiration_date: new Date(Date.now() + 3_600_000).toISOString(),
  provider_status: "pending",
});

beforeEach(async () => {
  // Warm the mocked dynamic import before concurrent handler calls (Vitest module-mock initialization).
  await import("@/integrations/supabase/client.server");
  vi.clearAllMocks();
  mocks.failSave = false;
  mocks.background = false;
  mocks.tasks = [];
  mocks.sync.mockReset().mockResolvedValue(true);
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
              (!value.includes("celestefy_uncertain") ||
                row["provider_status"] !== "celestefy_uncertain")),
        );
        return q;
      },
      maybeSingle: async () => ({ data: run().data?.[0] ?? null, error: null }),
      then: (resolve: (value: unknown) => unknown) => Promise.resolve(resolve(run())),
    };
    return q;
  });
});


afterEach(() => vi.useRealTimers());
const providers = PAYMENT_PROVIDERS.filter(p => p.supportsPix).map(p => p.id);
describe("shared Pix deadline in every registered checkout provider", () => {
  it('returns the persisted Codefy charge before analytics finish and reopens that same charge', async () => {
    mocks.provider = 'codefy'; mocks.background = true;
    let finish!: () => void;
    const hold = new Promise<void>(resolve => { finish = resolve; });
    mocks.sync.mockImplementation(() => { expect(mocks.order['transaction_id']).toBe('f47ac10b-58cc-4372-a567-0e02b2c3d479'); return hold; });
    const result = await invoke();
    expect(result).toMatchObject({ ok: true, total: 131, copy_paste: '000201fixture', qr_code: 'data:image/png;base64,AAAA' });
    expect(mocks.tasks).toHaveLength(1); await vi.waitFor(() => expect(mocks.sync).toHaveBeenCalledTimes(1));
    expect(mocks.order['payment']).toMatchObject({ copy_paste: result.copy_paste, expiration_date: result.expires_at });
    expect(await invoke()).toMatchObject({ ok: true, copy_paste: result.copy_paste, expires_at: result.expires_at });
    expect(mocks.create).toHaveBeenCalledTimes(1); expect(mocks.tasks).toHaveLength(1);
    finish(); await mocks.tasks[0]; expect(mocks.sync).toHaveBeenCalledTimes(1);
  });
  it.each(providers)("%s saves a 30-minute deadline for a fresh pending code with a stale date and never resets it", async provider => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const now = Date.parse("2026-11-21T12:00:00Z");
    vi.setSystemTime(now);
    mocks.provider = provider;
    mocks.create.mockResolvedValue({ ...charge(), expires_in: 86400, expiration_date: "2026-11-21T11:59:59Z", provider_status: "PENDING" });
    const created = await invoke();
    expect(created).toMatchObject({ ok: true, expires_in: 1800, expires_at: "2026-11-21T12:30:00.000Z" });
    expect(mocks.order["pix_expiration_date"]).toBe(created.expires_at);
    expect(mocks.order["payment"]).toMatchObject({ copy_paste: "000201fixture", expires_in: 1800, expiration_date: created.expires_at });
    vi.setSystemTime(now + 120000);
    const reopened = await invoke();
    expect(reopened).toMatchObject({ ok: true, expires_in: 1680, expires_at: created.expires_at, copy_paste: created.copy_paste });
    expect(mocks.create).toHaveBeenCalledTimes(1);
  });
  it.each(providers)("%s honors a real shorter provider validity instead of extending the bank deadline", async provider => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(Date.parse("2026-11-21T12:00:00Z"));
    mocks.provider = provider;
    mocks.create.mockResolvedValue({ ...charge(), expires_in: 1200, expiration_date: "2026-11-21T12:20:00Z" });
    expect(await invoke()).toMatchObject({ ok: true, expires_in: 1200, expires_at: "2026-11-21T12:20:00.000Z" });
  });
});
