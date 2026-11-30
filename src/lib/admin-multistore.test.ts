import { beforeEach, describe, expect, it, vi } from "vitest";
const fixtures = vi.hoisted(() => ({ from: vi.fn(), inserts: vi.fn(), writes: vi.fn(), selected: "", requested: "" }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  const builder = { middleware: () => builder, inputValidator: () => builder, handler: (fn: unknown) => fn };
  return builder;
} }));
vi.mock("@/lib/admin-auth-middleware", () => ({ requireAdminAuth: {} }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: fixtures.from } }));
import { createBlankProduct, createStore, deleteProduct, bulkUpdateProducts, getAdminProduct } from "./admin.functions";
const praxis = "eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8";
const dona = "63f65b3f-35f4-4740-8106-d128ca234d54";
type Handler = (args: { data: Record<string, unknown>; context: unknown }) => Promise<unknown>;
const context = { userId: "admin", supabase: { rpc: vi.fn().mockResolvedValue({ data: true }) } };
beforeEach(() => {
  vi.clearAllMocks();
  fixtures.from.mockImplementation((table: string) => {
    let selection = ""; let store = ""; let id = "";
    const result = () => ({ data: table === "store_settings" ? (id ? { id: dona } : null) : selection === "id,store_id" ? (store === praxis ? [{ id: "praxis-product", store_id: praxis }] : []) : null, error: null, count: 0 });
    const query = {
      select: (value: string) => { selection = value; return query; },
      eq: (key: string, value: string) => { if (key === "store_id") { store = value; fixtures.selected = value; } if (key === "id") id = value; return query; },
      in: () => query, order: () => query, limit: () => query,
      update: fixtures.writes, delete: fixtures.writes,
      insert: (value: unknown) => { fixtures.inserts(value); return query; },
      maybeSingle: async () => result(), single: async () => ({ data: { id: dona }, error: null }),
      then: (resolve: (value: unknown) => unknown) => resolve(result()),
    }; return query;
  });
});
describe("Operações administrativas entre lojas", () => {
  it("recusa ler o produto de Praxis pela Dona de Casa", async () => {
    await expect((getAdminProduct as unknown as Handler)({ data: { id: "praxis-product", store_id: dona }, context })).rejects.toThrow("Produto não encontrado nesta loja");
  });
  it("recusa excluir um produto de outra loja sem executar a exclusão", async () => {
    await expect((deleteProduct as unknown as Handler)({ data: { id: "praxis-product", store_id: dona }, context })).rejects.toThrow();
    expect(fixtures.writes).not.toHaveBeenCalled();
  });
  it("recusa o lote misturado antes de atualizar qualquer produto", async () => {
    await expect((bulkUpdateProducts as unknown as Handler)({ data: { ids: ["praxis-product", "dona-product"], store_id: dona }, context })).rejects.toThrow();
    expect(fixtures.writes).not.toHaveBeenCalled();
  });
  it("produto novo pertence à Dona de Casa e não herda dados de Praxis", async () => {
    await (createBlankProduct as unknown as Handler)({ data: { name: "Produto novo", price: 90, stock: 10, store_id: dona }, context });
    expect(fixtures.selected).toBe(dona);
    expect(fixtures.inserts).toHaveBeenCalledWith(expect.objectContaining({ store_id: dona, active: false, reviews: [], media: [], shipping: {}, protection: {} }));
  });
  it("nova loja nasce inativa e sem copiar configurações ou credenciais", async () => {
    await (createStore as unknown as Handler)({ data: { name: "Nova loja" }, context });
    expect(fixtures.inserts).toHaveBeenCalledExactlyOnceWith({ name: "Nova loja", slug: "nova-loja", active: false, is_default: false });
  });
});