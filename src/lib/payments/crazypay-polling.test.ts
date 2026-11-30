// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ row: {} as Record<string, unknown>, settings: {} as Record<string, unknown>, from: vi.fn(), load: vi.fn(), status: vi.fn(), purchase: vi.fn(), updateCount: 0 }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: mocks.from } }));
vi.mock("./resolve.server", () => ({ loadOrderPayment: mocks.load, toGatewayConfig: (row: unknown) => row }));
vi.mock("./providers.server", () => ({ getProvider: () => ({ getStatus: mocks.status }) }));
vi.mock("../meta.server", () => ({ sendPurchaseForOrder: mocks.purchase }));
import { checkOrderPaymentStatus } from "./order-status.server";

beforeEach(() => {
  vi.clearAllMocks(); mocks.updateCount = 0;
  mocks.row = { id: "order-fixture", order_number: "MOCK-1234", status: "aguardando_pagamento", store_id: "store-fixture", transaction_id: "tx-fixture", payment: { provider: "crazypay", method: "pix" }, paid_at: null, payment_provider: "crazypay", payment_method: "pix", total: 12.34, total_amount_cents: 1234 };
  mocks.settings = { store_id: "store-fixture", provider: "crazypay", enabled: false, secret_data: { public_key: "private-fixture", secret_key: "private-fixture" }, public_data: {} };
  mocks.load.mockImplementation(async () => mocks.settings);
  mocks.status.mockResolvedValue({ paid: true, status: "paid", transaction_id: "tx-fixture", payment_method: "pix", amount_cents: 1234, metadata: { order_id: "order-fixture", store_id: "store-fixture", provider: "crazypay" } });
  mocks.from.mockImplementation(() => {
    let update: Record<string, unknown> | null = null; const filters: Record<string, unknown> = {};
    const q = {
      select: () => q, eq: (k: string, v: unknown) => { filters[k] = v; return q; }, maybeSingle: async () => ({ data: { ...mocks.row }, error: null }),
      update: (patch: Record<string, unknown>) => { update = patch; return q; },
      then: (resolve: (value: unknown) => unknown) => {
        const matches = Object.entries(filters).every(([k,v]) => mocks.row[k] === v);
        if (matches && update) { Object.assign(mocks.row, update); mocks.updateCount++; }
        return Promise.resolve(resolve({ data: matches ? [{ id: mocks.row["id"] }] : [], error: null }));
      },
    }; return q;
  });
});
describe("Polling CrazyPay usa associação histórica e tracking existente", () => {
  it("consulta o gateway original mesmo desabilitado e salva pagamento autenticado", async () => {
    expect(await checkOrderPaymentStatus("MOCK-1234")).toMatchObject({ found: true, status: "pago" });
    expect(mocks.load).toHaveBeenCalledWith("store-fixture", expect.objectContaining({ payment_provider: "crazypay" }));
    expect(mocks.status).toHaveBeenCalledExactlyOnceWith(mocks.settings, "tx-fixture");
    expect(mocks.row["status"]).toBe("pago"); expect(mocks.updateCount).toBe(1); expect(mocks.purchase).toHaveBeenCalledExactlyOnceWith("order-fixture");
    expect((await checkOrderPaymentStatus("MOCK-1234")).status).toBe("pago"); expect(mocks.updateCount).toBe(1);
  });
  it("valor autenticado divergente mantém pedido pendente e não faz tracking", async () => {
    mocks.status.mockResolvedValue({ paid: true, status: "paid", transaction_id: "tx-fixture", payment_method: "pix", amount_cents: 1200, metadata: { order_id: "order-fixture", store_id: "store-fixture", provider: "crazypay" } });
    expect((await checkOrderPaymentStatus("MOCK-1234")).status).toBe("aguardando_pagamento"); expect(mocks.updateCount).toBe(0); expect(mocks.purchase).not.toHaveBeenCalled();
  });
  it.each([{ store_id: "other-store" }, { provider: "freepay" }])("configuração de outra loja/provedor não é consultada: %j", async patch => {
    Object.assign(mocks.settings, patch);
    expect((await checkOrderPaymentStatus("MOCK-1234")).status).toBe("aguardando_pagamento"); expect(mocks.status).not.toHaveBeenCalled(); expect(mocks.updateCount).toBe(0);
  });
  it("falha de rede não confirma nem cobra", async () => {
    mocks.status.mockRejectedValue(new Error("private-fixture"));
    expect((await checkOrderPaymentStatus("MOCK-1234")).status).toBe("aguardando_pagamento"); expect(mocks.updateCount).toBe(0); expect(mocks.purchase).not.toHaveBeenCalled();
  });
});