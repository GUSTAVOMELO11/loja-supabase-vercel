import { describe, expect, it, vi } from "vitest";
import { assertStoreProducts, requireStoreId, scopeStoreQuery, storeScopeInput } from "./admin-store-scope";
const praxis = "eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8";
const dona = "63f65b3f-35f4-4740-8106-d128ca234d54";
describe("Isolamento multiloja", () => {
  it("não substitui seleção ausente por Praxis", () => {
    expect(storeScopeInput.safeParse({}).success).toBe(false);
    expect(() => requireStoreId(undefined)).toThrow();
  });
  it("restringe consultas à Dona de Casa", () => {
    const query = { eq: vi.fn().mockReturnThis() };
    scopeStoreQuery(query, dona);
    expect(query.eq).toHaveBeenCalledExactlyOnceWith("store_id", dona);
  });
  it("rejeita alterações de produtos de Praxis no contexto da Dona de Casa", () => {
    expect(() => assertStoreProducts(dona, ["produto-praxis"], [{ id: "produto-praxis", store_id: praxis }])).toThrow();
  });
  it("rejeita um lote misturado antes de qualquer alteração", () => {
    expect(() => assertStoreProducts(dona, ["a", "b"], [{ id: "a", store_id: dona }, { id: "b", store_id: praxis }])).toThrow();
  });
  it("aceita apenas produtos da loja selecionada", () => {
    expect(() => assertStoreProducts(dona, ["a"], [{ id: "a", store_id: dona }])).not.toThrow();
  });
});