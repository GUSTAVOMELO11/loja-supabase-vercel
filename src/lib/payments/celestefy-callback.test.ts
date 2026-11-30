// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ from: vi.fn(), load: vi.fn(), status: vi.fn() }));
vi.mock("@tanstack/react-router", () => ({ createFileRoute: () => (options: unknown) => options }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: mocks.from } }));
vi.mock("@/lib/payments/resolve.server", () => ({ loadOrderPayment: mocks.load }));
vi.mock("@/lib/payments/providers.server", () => ({ getProvider: () => ({ getStatus: mocks.status }) }));
import { Route } from "../../routes/api/public/pagamentos.webhook";
const handler = (Route as unknown as { server: { handlers: { POST: (args: { request: Request }) => Promise<Response> } } }).server.handlers.POST;
describe("Celestefy não aceita callback genérico sem assinatura", () => {
  it("nem consulta nem atualiza pedido Celestefy a partir de callback falso", async () => {
    const q = { select: () => q, eq: () => q, maybeSingle: async () => ({ data: { id: "fixture", store_id: "store-fixture", payment_provider: "celestefy", status: "aguardando_pagamento" } }) };
    mocks.from.mockReturnValue(q);
    expect((await handler({ request: new Request("https://store.example/api/public/pagamentos/webhook", { method: "POST", body: JSON.stringify({ data: { id: "f47ac10b-58cc-4372-a567-0e02b2c3d479" }, status: "approved" }) }) })).status).toBe(200);
    expect(mocks.load).not.toHaveBeenCalled(); expect(mocks.status).not.toHaveBeenCalled(); expect(mocks.from).toHaveBeenCalledTimes(1);
  });
});