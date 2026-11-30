import { describe, expect, it, vi } from "vitest";
import { adminOrderFilters, scopeOrderQuery } from "./admin-order-filters";
import { orderPaymentMethod } from "./order-payment";
import { originalOrderProvider } from "./payments/gateway-settings";

describe("Pedidos da loja selecionada", () => {
  it("não permite consultar todas as lojas sem seleção", () => {
    expect(adminOrderFilters.safeParse({ store_id: "" }).success).toBe(false);
    expect(adminOrderFilters.safeParse({}).success).toBe(false);
  });
  it("restringe a consulta à loja selecionada", () => {
    const store = "eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8";
    const query = { eq: vi.fn().mockReturnThis() };
    scopeOrderQuery(query, store);
    expect(query.eq).toHaveBeenCalledWith("store_id", store);
  });
  it("identifica cartão e Pix do pedido", () => {
    expect(orderPaymentMethod({ payment_method: "credit_card" })).toBe("card");
    expect(orderPaymentMethod({ payment_method: "pix" })).toBe("pix");
  });
  it("mantém o gateway que gerou o pedido", () => {
    expect(originalOrderProvider({ payment_provider: "westpay", payment: { provider: "wappi" } })).toBe("westpay");
    expect(originalOrderProvider({ payment: { provider: "umbrellapag" } })).toBe("umbrellapag");
    expect(originalOrderProvider({})).toBeNull();
  });
});