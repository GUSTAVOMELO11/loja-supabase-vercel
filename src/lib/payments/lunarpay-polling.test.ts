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
  mocks.row = { id: "order-fixture", order_number: "MOCK-1234", status: "aguardando_pagamento", store_id: "store-fixture", transaction_id: "f47ac10b-58cc-4372-a567-0e02b2c3d479", payment: { provider: "lunarpay", method: "pix", authenticated_creation: true, creation_order_id: "order-fixture", creation_store_id: "store-fixture", creation_transaction_id: "f47ac10b-58cc-4372-a567-0e02b2c3d479", creation_amount_cents: 1234, external_id: "lunar:store-fixture:order-fixture" }, paid_at: null, payment_provider: "lunarpay", payment_method: "pix", total: 12.34, total_amount_cents: 1234 };
  mocks.settings = { store_id: "store-fixture", provider: "lunarpay", enabled: false, secret_data: { public_key: "private-fixture", secret_key: "private-fixture" }, public_data: {} };
  mocks.load.mockImplementation(async () => mocks.settings);
  mocks.status.mockResolvedValue({ paid: true, status: "paid", transaction_id: "f47ac10b-58cc-4372-a567-0e02b2c3d479", payment_method: "pix", amount_cents: 1234, metadata: { external_id: "lunar:store-fixture:order-fixture" } });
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
describe("Polling LunarPay usa associação histórica e tracking existente", () => {
  it.each([{ amount_cents: 1235 }, { metadata: { external_id: "foreign" } }, { transaction_id: "foreign" }, { payment_method: "card" }])("divergência na consulta não muda status nem tracking %j", async patch => {
    mocks.status.mockResolvedValue({ paid: true, status: "paid", transaction_id: "f47ac10b-58cc-4372-a567-0e02b2c3d479", payment_method: "pix", amount_cents: 1234, metadata: { external_id: "lunar:store-fixture:order-fixture" }, ...patch });
    expect((await checkOrderPaymentStatus("MOCK-1234")).status).toBe("aguardando_pagamento"); expect(mocks.updateCount).toBe(0); expect(mocks.purchase).not.toHaveBeenCalled();
  });
  it("POST ambíguo sem pix_id não consulta nem vincula rótulo não exclusivo", async () => {
    mocks.row["transaction_id"] = null;
    expect((await checkOrderPaymentStatus("MOCK-1234")).status).toBe("aguardando_pagamento"); expect(mocks.status).not.toHaveBeenCalled(); expect(mocks.purchase).not.toHaveBeenCalled();
  });
  it("consulta o gateway original mesmo desabilitado e salva pagamento autenticado", async () => {
    expect(await checkOrderPaymentStatus("MOCK-1234")).toMatchObject({ found: true, status: "pago" });
    expect(mocks.load).toHaveBeenCalledWith("store-fixture", expect.objectContaining({ payment_provider: "lunarpay" }));
    expect(mocks.status).toHaveBeenCalledExactlyOnceWith(mocks.settings, "f47ac10b-58cc-4372-a567-0e02b2c3d479", { external_id: "lunar:store-fixture:order-fixture" });
    expect(mocks.row["status"]).toBe("pago"); expect(mocks.updateCount).toBe(1); expect(mocks.purchase).toHaveBeenCalledExactlyOnceWith("order-fixture");
    expect((await checkOrderPaymentStatus("MOCK-1234")).status).toBe("pago"); expect(mocks.updateCount).toBe(1);
  });
  it("snapshot divergente impede até a consulta pública e o tracking", async () => {
    mocks.row["total_amount_cents"] = 1200;
    expect((await checkOrderPaymentStatus("MOCK-1234")).status).toBe("aguardando_pagamento"); expect(mocks.status).not.toHaveBeenCalled(); expect(mocks.updateCount).toBe(0); expect(mocks.purchase).not.toHaveBeenCalled();
  });
  it("pix_id não persistido por criação autenticada não pode ser consultado", async () => {
    mocks.row["payment"] = { provider: "lunarpay", method: "pix" };
    expect((await checkOrderPaymentStatus("MOCK-1234")).status).toBe("aguardando_pagamento"); expect(mocks.status).not.toHaveBeenCalled();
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