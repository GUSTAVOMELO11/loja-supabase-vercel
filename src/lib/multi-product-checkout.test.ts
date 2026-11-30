import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  products: [] as any[],
  orders: [] as any[],
  store: {} as any,
  provider: "wappi",
  pix: vi.fn(),
  card: vi.fn(),
  coupon: vi.fn(),
  reads: [] as { table: string; filters: [string, unknown][] }[],
}));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    let parse = (v: unknown) => v;
    const b = {
      middleware: () => b,
      inputValidator: (fn: typeof parse) => {
        parse = fn;
        return b;
      },
      handler: (h: any) => (v: any) => h({ ...v, data: parse(v?.data) }),
    };
    return b;
  },
}));
vi.mock("@tanstack/react-start/server", () => ({
  getRequestHeader: () => undefined,
  getRequest: () => ({ url: "https://loja.example/checkout-v1" }),
}));
vi.mock("./meta.server", () => ({
  attributionFromHeaders: () => ({}),
  sendPurchaseForOrder: vi.fn(),
}));
vi.mock("./utmify.server", () => ({ syncUtmifyOrder: vi.fn() }));
vi.mock("./coupons.server", () => ({ resolveStoreCoupon: state.coupon }));
vi.mock("./payments/resolve.server", () => ({
  loadStorePayment: async (store_id: string) => ({ store_id, enabled: true, provider: state.provider, pix_config: {} }),
  toGatewayConfig: () => ({}),
}));
vi.mock("./payments/providers.server", () => ({ getProvider: () => ({ createPix: state.pix }) }));
vi.mock("./payments/wappi-card.server", () => ({ createWappiCardCharge: state.card }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: (table: string) => {
      const filters: [string, unknown][] = [];
      const checks: ((r: Record<string, any>) => boolean)[] = [];
      let patch: Record<string, any> | null = null;
      let insert: Record<string, any> | null = null;
      const run = () => {
        state.reads.push({ table, filters: [...filters] });
        let rows =
          table === "products" ? state.products : table === "orders" ? state.orders : [state.store];
        if (insert) {
          const row = {
            ...insert,
            id: `order-${state.orders.length}`,
            access_token: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
            transaction_id: null,
            provider_status: null,
          };
          if (table === "orders") state.orders.push(row);
          rows = [row];
        } else rows = rows.filter((r) => checks.every((c) => c(r)));
        if (patch) rows.forEach((r) => Object.assign(r, patch));
        return { data: structuredClone(rows), error: null };
      };
      const q: any = {
        select: () => q,
        eq: (k: string, v: unknown) => {
          filters.push([k, v]);
          checks.push((r) => r[k] === v);
          return q;
        },
        in: (k: string, v: unknown[]) => {
          filters.push([k, v]);
          checks.push((r) => v.includes(r[k]));
          return q;
        },
        is: (k: string, v: unknown) => {
          checks.push((r) => (r[k] ?? null) === v);
          return q;
        },
        neq: (k: string, v: unknown) => {
          checks.push((r) => r[k] !== v);
          return q;
        },
        or: () => q,
        insert: (v: Record<string, any>) => {
          insert = v;
          return q;
        },
        update: (v: Record<string, any>) => {
          patch = v;
          return q;
        },
        maybeSingle: async () => {
          const r = run();
          return { ...r, data: r.data[0] ?? null };
        },
        single: async () => {
          const r = run();
          return { ...r, data: r.data[0] ?? null };
        },
        then: (yes: (r: unknown) => unknown, no: (e: unknown) => unknown) =>
          Promise.resolve().then(run).then(yes, no),
      };
      return q;
    },
  },
}));

vi.mock("./admin-auth-middleware", () => ({ requireAdminAuth: {} }));
import { renewExpiredPixOrder } from "./pix-recovery.functions";
import { checkCheckoutCoupon } from "./coupons.functions";
import {
  createOrder,
  createPixCharge,
  payOrderWithCard,
  switchOrderToPix,
} from "./store.functions";
const storeId = "eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8";
const input = () => ({
  store_id: storeId,
  slug: "mini",
  quantity: 1,
  variant: {},
  items: [
    { slug: "mini", quantity: 1, variant: {} },
    { slug: "loucas", quantity: 1, variant: {} },
  ],
  shipping_id: "gratis",
  customer: {
    name: "Cliente Teste",
    email: "teste@example.com",
    phone: "11999999999",
    document: "52998224725",
  },
  address: {
    cep: "01001000",
    street: "Rua Teste",
    number: "10",
    complement: "",
    district: "Centro",
    city: "São Paulo",
    state: "SP",
  },
});
const product = (slug: string, price: number, i: number) => ({
  id: `11111111-1111-4111-8111-11111111111${i}`,
  slug,
  title: slug,
  price,
  previous_price: price + 50,
  active: true,
  stock: 10,
  store_id: storeId,
  variants: [],
  variant_combos: [],
  sections: {},
  media: [],
});

beforeEach(() => {
  vi.clearAllMocks();
  state.provider = "wappi";
  state.reads = [];
  state.orders = [];
  state.products = [product("mini", 137.9, 1), product("loucas", 157, 2)];
  state.store = {
    id: storeId,
    checkout: {
      payment_methods: {
        pix: { enabled: true, discount_enabled: true, discount_value: 5 },
        card: { enabled: true, provider: "wappi", max_installments: 6, free_installments: 6 },
      },
    },
    home: {},
  };
  state.pix.mockResolvedValue({
    ok: true,
    transaction_id: "pix-test",
    qr_code: null,
    copy_paste: "PIX-TESTE",
    expires_in: 3600,
  });
  state.card.mockResolvedValue({ ok: true, transaction_id: "card-test", status: "refused" });
  state.coupon.mockResolvedValue({
    ok: true,
    discountCents: 1000,
    coupon: { code: "TESTE", discount_type: "fixed", discount_value: 10 },
  });
});

describe("shared Pix validity across gateways", () => {
  it.each(["wappi", "freepay", "pinpay", "blackcat", "invictuspay", "codefy", "umbrellapag", "westpay", "venuspay", "pixxblack", "medusapay", "mercadopago", "asaas", "laranjinha", "crazypay", "celestefy", "lunarpay"])("persists and reuses the same deadline for %s", async provider => {
    state.provider = provider;
    if (provider === "lunarpay") state.pix.mockResolvedValue({ ok: true, transaction_id: "pix-test", copy_paste: "PIX-TESTE", qr_code: null, expires_in: 1200 });
    const result = await createOrder({ data: input() });
    const order_number = result.ok ? result.order_number : "";
    const created = await createPixCharge({ data: { order_number } });
    expect(created).toMatchObject({ ok: true, expires_in: provider === "lunarpay" ? 1200 : 1800 });
    if (!created.ok) throw new Error("Pix creation failed");
    expect(state.orders[0].pix_expiration_date).toBe(created.expires_at);
    expect(state.orders[0].payment.expiration_date).toBe(created.expires_at);
    const reused = await createPixCharge({ data: { order_number } });
    expect(reused).toMatchObject({ ok: true, expires_at: created.expires_at, copy_paste: created.copy_paste });
    expect(state.pix).toHaveBeenCalledTimes(1);
  });
  it("preserves already generated codes' deadlines instead of retroactively extending them", async () => {
    const result = await createOrder({ data: input() });
    const order_number = result.ok ? result.order_number : "";
    await createPixCharge({ data: { order_number } });
    const existing = new Date(Date.now() + 120_000).toISOString();
    state.orders[0].pix_expiration_date = existing;
    const reused = await createPixCharge({ data: { order_number } });
    expect(reused).toMatchObject({ ok: true, expires_at: existing });
    if (!reused.ok) throw new Error("Pix reopening failed");
    expect(reused.expires_in).toBeLessThanOrEqual(120);
    expect(state.pix).toHaveBeenCalledTimes(1);
  });
});

describe("multiple published shipping methods", () => {
  const shipping = () => ({ default_id: "gratis", options: [
    { id: "gratis", name: "Entrega econômica", price_cents: 0, min_days: 6, max_days: 9 },
    { id: "express", name: "Entrega expressa", price_cents: 990, min_days: 1, max_days: 2 },
  ] });
  it("does not silently use free shipping when the owning store's settings cannot be read", async () => {
    state.store.id = "unavailable-store";
    expect(await createOrder({ data: input() })).toMatchObject({ ok: false, error: expect.stringContaining("opções de entrega") });
    expect(state.orders).toHaveLength(0);
  });
  it("charges a non-default method once for the whole basket and snapshots its stable ID", async () => {
    state.store.home.shipping = shipping();
    const result = await createOrder({ data: { ...input(), shipping_id: "express", shipping_quote_cents: 990, shipping_price: 0 } });
    expect(result).toMatchObject({ ok: true, total: 289.56 });
    expect(state.orders[0]).toMatchObject({ shipping_label: "Entrega expressa", shipping_price: 9.9, product_snapshot: { shipping_option: { id: "express", price_cents: 990 } } });
    await createPixCharge({ data: { order_number: result.ok ? result.order_number : "" } });
    const charge = state.pix.mock.calls[0]?.[1];
    expect(charge).toMatchObject({ amountCents: 28956, shipping: { fee: 990 } });
    expect(charge.items.reduce((sum: number, item: any) => sum + item.unit_price * item.quantity, charge.shipping.fee)).toBe(charge.amountCents);
  });
  it("accepts a selected free method and rejects foreign, removed or stale quotes", async () => {
    state.store.home.shipping = { ...shipping(), default_id: "express" };
    for (const [shipping_id, shipping_quote_cents] of [["foreign-method", 0], ["express", 0], ["express", undefined]] as const) {
      expect(await createOrder({ data: { ...input(), shipping_id, shipping_quote_cents } })).toMatchObject({ ok: false });
    }
    expect(state.orders).toHaveLength(0);
    expect(await createOrder({ data: { ...input(), shipping_quote_cents: 0 } })).toMatchObject({ ok: true, total: 280.15 });
    expect(state.orders[0]).toMatchObject({ shipping_label: "Entrega econômica", shipping_price: 0 });
  });
  it("retains an existing card order's fee after publication and renews an expired Pix using its selected ID", async () => {
    state.store.home.shipping = shipping();
    const result = await createOrder({ data: { ...input(), method: "card", shipping_id: "express", shipping_quote_cents: 990 } });
    expect(result).toMatchObject({ ok: true, total: 304.8 });
    state.store.home.shipping.options[1].price_cents = 1990;
    const order_number = result.ok ? result.order_number : "";
    await switchOrderToPix({ data: { order_number } });
    expect(state.orders[0]).toMatchObject({ shipping_price: 9.9, total: 289.56 });
    state.orders[0].pix_expiration_date = "2020-01-01T00:00:00Z";
    expect(await renewExpiredPixOrder({ data: { token: state.orders[0].access_token } })).toMatchObject({ ok: false });
    expect(state.orders).toHaveLength(1);
    state.store.home.shipping.options[1].price_cents = 990;
    expect(await renewExpiredPixOrder({ data: { token: state.orders[0].access_token } })).toMatchObject({ ok: true });
    expect(state.orders[1]).toMatchObject({ shipping_label: "Entrega expressa", shipping_price: 9.9 });
  });
});

describe("pedidos com vários produtos: validação e cobrança reais com banco/gateways simulados", () => {
  it("charges the published shipping price once on Pix and ignores a browser-supplied fee", async () => {
    state.store.home.shipping = { name: "Entrega da loja", price_cents: 1990, min_days: 3, max_days: 5 };
    const result = await createOrder({ data: { ...input(), shipping_quote_cents: 1990, shipping_price: 0, shipping: { price: 0 } } });
    expect(result).toMatchObject({ ok: true, total: 299.06 });
    expect(state.orders[0]).toMatchObject({ shipping_label: "Entrega da loja", shipping_price: 19.9, subtotal: 294.9, total: 299.06 });
    await createPixCharge({ data: { order_number: result.ok ? result.order_number : "" } });
    const charge = state.pix.mock.calls[0]?.[1];
    expect(charge).toMatchObject({ amountCents: 29906, shipping: { fee: 1990 } });
    expect(charge.items.reduce((sum: number, item: any) => sum + item.unit_price * item.quantity, charge.shipping.fee)).toBe(charge.amountCents);
  });

  it("charges the same published shipping fee on card and retains it when switching to Pix", async () => {
    state.store.home.shipping = { name: "Entrega da loja", price_cents: 1990, min_days: 3, max_days: 5 };
    const result = await createOrder({ data: { ...input(), method: "card", shipping_quote_cents: 1990 } });
    expect(result).toMatchObject({ ok: true, total: 314.8 });
    const order_number = result.ok ? result.order_number : "";
    await payOrderWithCard({ data: { order_number, installments: 1, card_hash: "test-tokenized-card" } });
    expect(state.card.mock.calls[0]?.[1].amountCents).toBe(31480);
    expect(await switchOrderToPix({ data: { order_number } })).toMatchObject({ ok: true });
    expect(state.orders[0]).toMatchObject({ shipping_price: 19.9, total: 299.06 });
  });

  it("rejects a shipping ID that is not the published option before creating an order", async () => {
    expect(await createOrder({ data: { ...input(), shipping_id: "frete-forjado" } })).toMatchObject({ ok: false });
    expect(state.orders).toHaveLength(0);
    expect(state.pix).not.toHaveBeenCalled();
  });

  it("requires reconfirmation when the displayed fee is stale or an old checkout omitted a paid fee", async () => {
    state.store.home.shipping = { price_cents: 1990 };
    for (const shipping_quote_cents of [undefined, 0, 990]) {
      const data = { ...input(), ...(shipping_quote_cents === undefined ? {} : { shipping_quote_cents }) };
      expect(await createOrder({ data })).toMatchObject({ ok: false, error: expect.stringContaining("frete foi atualizado") });
    }
    expect(state.orders).toHaveLength(0);
  });

  it("keeps card item sums exact when paid shipping does not divide evenly by quantity", async () => {
    state.store.home.shipping = { price_cents: 1990 };
    const { items, store_id, ...legacy } = input();
    const result = await createOrder({ data: { ...legacy, quantity: 3, method: "card", shipping_quote_cents: 1990 } });
    expect(result).toMatchObject({ ok: true, total: 433.6 });
    await payOrderWithCard({ data: { order_number: result.ok ? result.order_number : "", installments: 1, card_hash: "test-tokenized-card" } });
    const charge = state.card.mock.calls[0]?.[1];
    expect(charge.amountCents).toBe(43360);
    expect(charge.items.reduce((sum: number, item: any) => sum + item.unit_price * item.quantity, charge.shipping.fee)).toBe(charge.amountCents);
  });

  it("keeps gateway line items positive when the Pix discount also covers part of shipping", async () => {
    state.store.home.shipping = { price_cents: 1_000_000 };
    const result = await createOrder({ data: { ...input(), shipping_quote_cents: 1_000_000 } });
    expect(result).toMatchObject({ ok: true });
    await createPixCharge({ data: { order_number: result.ok ? result.order_number : "" } });
    const charge = state.pix.mock.calls[0]?.[1];
    expect(charge.items.every((item: any) => item.unit_price > 0)).toBe(true);
    expect(charge.items.reduce((sum: number, item: any) => sum + item.unit_price * item.quantity, charge.shipping.fee)).toBe(charge.amountCents);
  });

  it("recalcula todos os produtos no banco e envia o total Pix completo ao gateway, sem confiar nos preços enviados", async () => {
    const data = { ...input(), price: 1, items: input().items.map((i) => ({ ...i, price: 1 })) };
    const result = await createOrder({ data });
    expect(result).toMatchObject({ ok: true, total: 280.15 });
    expect(state.orders[0]?.subtotal).toBe(294.9);
    expect(state.orders[0]?.product_snapshot.cart_items).toHaveLength(2);
    expect(
      state.reads.some(
        (r) =>
          r.table === "products" && r.filters.some(([k, v]) => k === "store_id" && v === storeId),
      ),
    ).toBe(true);
    const charged = await createPixCharge({
      data: { order_number: result.ok ? result.order_number : "" },
    });
    expect(charged).toMatchObject({ ok: true, total: 280.15 });
    expect(state.pix.mock.calls[0]?.[1]).toMatchObject({
      amountCents: 28015,
      items: [{ unit_price: 28015, quantity: 1 }],
    });
    expect(state.pix.mock.calls[0]?.[1].items[0].title).toContain("loucas");
    await createPixCharge({ data: { order_number: result.ok ? result.order_number : "" } });
    expect(state.pix).toHaveBeenCalledTimes(1);
  });
  it("charges every card item and preserves the full order and per-product Pix rules on fallback", async () => {
    state.products[0]!.sections = { pix_discount_percent: 0 };
    state.products[1]!.sections = { pix_discount_percent: 10 };
    const result = await createOrder({ data: { ...input(), method: "card" } });
    expect(result).toMatchObject({ ok: true, total: 294.9 });
    const order_number = result.ok ? result.order_number : "";
    expect(
      await payOrderWithCard({
        data: { order_number, installments: 1, card_hash: "test-tokenized-card" },
      }),
    ).toMatchObject({ status: "refused" });
    expect(state.card.mock.calls[0]?.[1]).toMatchObject({
      amountCents: 29490,
      items: [{ unit_price: 29490, quantity: 1 }],
    });
    expect(await switchOrderToPix({ data: { order_number } })).toMatchObject({ ok: true });
    expect(state.orders[0]!.total).toBe(279.2);
    expect(state.orders[0]!.product_snapshot.cart_items).toHaveLength(2);
    await createPixCharge({ data: { order_number } });
    expect(state.pix.mock.calls[0]?.[1].amountCents).toBe(27920);
  });
  it("applies a coupon to the combined subtotal before the Pix discount", async () => {
    expect(await createOrder({ data: { ...input(), coupon: "TESTE" } })).toMatchObject({
      ok: true,
      total: 270.65,
    });
    expect(state.coupon.mock.calls[0]?.[3]).toBe(29490);
  });
  it.each(["foreign", "inactive", "missing", "stock"])(
    "rejects an invalid secondary item (%s) without creating a partial order",
    async (problem) => {
      if (problem === "foreign") state.products[1]!.store_id = "another-store";
      if (problem === "inactive") state.products[1]!.active = false;
      if (problem === "missing") state.products.pop();
      if (problem === "stock") state.products[1]!.stock = 0;
      expect(await createOrder({ data: input() })).toMatchObject({ ok: false });
      expect(state.orders).toHaveLength(0);
      expect(state.pix).not.toHaveBeenCalled();
    },
  );
  it("merges repeated variants before checking stock, preventing a split-line bypass", async () => {
    const data = input();
    data.items = [
      { slug: "mini", quantity: 6, variant: {} },
      { slug: "mini", quantity: 6, variant: {} },
    ];
    data.quantity = 6;
    expect(await createOrder({ data })).toMatchObject({ ok: false });
    expect(state.orders).toHaveLength(0);
  });
  it("keeps historical single-product orders compatible", async () => {
    const { items: _, store_id: __, ...legacy } = input();
    expect(await createOrder({ data: legacy })).toMatchObject({ ok: true, total: 131 });
    expect(state.orders[0]?.product_snapshot.cart_items).toBeUndefined();
  });
});

it("validates coupon eligibility against the full same-store basket", async () => {
  expect(await checkCheckoutCoupon({ data: { ...input(), code: "TESTE" } })).toMatchObject({
    ok: true,
    discount_cents: 1000,
  });
  expect(state.coupon.mock.calls[0]?.[3]).toBe(29490);
  state.products[1]!.store_id = "foreign";
  state.coupon.mockClear();
  expect(await checkCheckoutCoupon({ data: { ...input(), code: "TESTE" } })).toMatchObject({
    ok: false,
  });
  expect(state.coupon).not.toHaveBeenCalled();
});

it("renews an expired Pix with every original item and revalidates current prices", async () => {
  await createOrder({ data: input() });
  state.orders[0]!.pix_expiration_date = "2020-01-01T00:00:00Z";
  state.products[1]!.price = 200;
  const renewed = await renewExpiredPixOrder({
    data: { token: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa" },
  });
  expect(renewed).toMatchObject({ ok: true });
  expect(state.orders).toHaveLength(2);
  expect(state.orders[1]!.product_snapshot.cart_items).toHaveLength(2);
  expect(state.orders[1]!.subtotal).toBe(337.9);
  expect(state.pix.mock.calls[0]?.[1].amountCents).toBe(32100);
});

it("an explicit renewal creates another order and code with a fresh shared deadline", async () => {
  state.pix.mockImplementation(async (_config, value) => ({
    ok: true, transaction_id: `tx-${value.orderNumber}`, copy_paste: `000201${value.orderNumber}`,
    qr_code: null, expires_in: 86400, expiration_date: "2020-01-01T00:00:00Z", provider_status: "pending",
  }));
  const initial = await createOrder({ data: input() });
  expect(initial.ok).toBe(true);
  if (!initial.ok) return;
  const oldCharge = await createPixCharge({ data: { order_number: initial.order_number } });
  expect(oldCharge.ok).toBe(true);
  const oldTransaction = state.orders[0].transaction_id;
  state.orders[0].pix_expiration_date = new Date(Date.now() - 1000).toISOString();
  const renewed = await renewExpiredPixOrder({ data: { token: state.orders[0].access_token } });
  expect(renewed.ok).toBe(true);
  if (!renewed.ok) return;
  expect(renewed.order_number).not.toBe(initial.order_number);
  expect(renewed.charge.expires_in).toBe(1800);
  expect(renewed.charge.copy_paste).not.toBe(oldCharge.ok ? oldCharge.copy_paste : "");
  expect(state.orders).toHaveLength(2);
  expect(state.pix).toHaveBeenCalledTimes(2);
  expect(state.orders[0].transaction_id).toBe(oldTransaction);
});

it("a renewal with an ambiguous provider result retains the new order reference and blocks another request", async () => {
  state.provider = "crazypay";
  await createOrder({ data: input() });
  state.orders[0].pix_expiration_date = "2020-01-01T00:00:00Z";
  state.pix.mockResolvedValue({ ok: false, uncertain: true, error: "Aguarde a confirmação." });
  const renewed = await renewExpiredPixOrder({ data: { token: state.orders[0].access_token } });
  expect(renewed).toMatchObject({ ok: false, retry_blocked: true, order_number: state.orders[1].order_number });
  expect(state.orders).toHaveLength(2);
  expect(state.pix).toHaveBeenCalledTimes(1);
  expect(state.orders[1].provider_status).toBe("crazypay_uncertain");
});
