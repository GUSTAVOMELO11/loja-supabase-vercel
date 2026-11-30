import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn(), load: vi.fn(), test: vi.fn(), validation: { configuration_version: 1, ok: true, reason: null as string | null, checked_at: "" } }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => { const b = { middleware: () => b, inputValidator: () => b, handler: (fn: unknown) => fn }; return b; } }));
vi.mock("@/lib/admin-auth-middleware", () => ({ requireAdminAuth: {} }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { rpc: mocks.rpc, from: mocks.from } }));
vi.mock("@/lib/payments/resolve.server", () => ({ loadStorePayment: mocks.load, toGatewayConfig: (row: unknown) => row }));
vi.mock("@/lib/payments/providers.server", () => ({ getProvider: () => ({ testConnection: mocks.test }) }));
import { activateStoreGateway, testStoreGateway } from "./store-payments.functions";
type Handler = (args: { data: { store_id: string; provider: string; method?: string }; context: { userId: string; supabase: { rpc: ReturnType<typeof vi.fn> } } }) => Promise<{ ok: boolean; error?: string }>;
const context = { userId: "verified-admin", supabase: { rpc: vi.fn() } };
const data = { store_id: "selected-store", provider: "wappi", method: "card" };
beforeEach(() => {
  vi.clearAllMocks();
  context.supabase.rpc.mockResolvedValue({ data: true, error: null });
  mocks.rpc.mockResolvedValue({ error: null });
  mocks.validation = { configuration_version: 1, ok: true, reason: null, checked_at: new Date().toISOString() };
  mocks.load.mockResolvedValue({ provider: "wappi", environment: "sandbox", public_data: { public_key: "test-public" }, secret_data: { secret_key: "test-secret" }, configuration_version: 1 });
  mocks.from.mockImplementation(() => { const q = { select: () => q, eq: () => q, maybeSingle: async () => ({ data: mocks.validation, error: null }) }; return q; });
  mocks.test.mockResolvedValue({ ok: true });
});
describe("Funções de ativação Wappi", () => {
  it("ativação usa loja, método e identidade verificada numa única operação auditada", async () => {
    expect(await (activateStoreGateway as unknown as Handler)({ data, context })).toEqual({ ok: true });
    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith("activate_validated_store_gateway", { p_store_id: "selected-store", p_provider: "wappi", p_method: "card", p_actor: "verified-admin" });
    expect(mocks.rpc).not.toHaveBeenCalledWith("save_store_payment_gateway", expect.anything());
  });
  it("teste falho bloqueia qualquer troca", async () => {
    mocks.validation.ok = false; mocks.validation.reason = "Falha de autenticação.";
    expect(await (activateStoreGateway as unknown as Handler)({ data, context })).toEqual({ ok: false, error: "Falha de autenticação." });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("recusa mudança concorrente sem reportar sucesso", async () => {
    mocks.rpc.mockResolvedValue({ error: { message: "GW_CONFIGURATION_CHANGED" } });
    expect((await (activateStoreGateway as unknown as Handler)({ data, context })).ok).toBe(false);
  });
  it("não administrador não lê configurações nem ativa", async () => {
    context.supabase.rpc.mockResolvedValue({ data: false });
    await expect((activateStoreGateway as unknown as Handler)({ data, context })).rejects.toThrow("Acesso restrito");
    expect(mocks.load).not.toHaveBeenCalled(); expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("resultado real do teste é salvo sem chaves", async () => {
    expect(await (testStoreGateway as unknown as Handler)({ data, context })).toEqual({ ok: true });
    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith("record_store_gateway_validation", { p_store_id: "selected-store", p_provider: "wappi", p_version: 1, p_ok: true, p_reason: "", p_actor: "verified-admin" });
  });
  it("falha ao persistir validação nunca libera ativação", async () => {
    mocks.rpc.mockResolvedValue({ error: { message: "storage failure" } });
    expect((await (testStoreGateway as unknown as Handler)({ data, context })).ok).toBe(false);
  });
});
describe("Funções de ativação VenusPay", () => {
  const venus = { store_id: "selected-store", provider: "venuspay", method: "pix" };
  beforeEach(() => mocks.load.mockResolvedValue({ provider: "venuspay", environment: "production", public_data: {}, secret_data: { api_key: "sk_live_test" }, configuration_version: 3 }));
  it("salva o resultado do teste", async () => {
    mocks.validation.configuration_version = 3;
    expect(await (testStoreGateway as unknown as Handler)({ data: venus, context })).toEqual({ ok: true });
    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith("record_store_gateway_validation", { p_store_id: "selected-store", p_provider: "venuspay", p_version: 3, p_ok: true, p_reason: "", p_actor: "verified-admin" });
  });
  it("ativa Pix pela operação auditada", async () => {
    mocks.validation.configuration_version = 3;
    expect(await (activateStoreGateway as unknown as Handler)({ data: venus, context })).toEqual({ ok: true });
    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith("activate_validated_store_gateway", { p_store_id: "selected-store", p_provider: "venuspay", p_method: "pix", p_actor: "verified-admin" });
    expect(mocks.rpc).not.toHaveBeenCalledWith("activate_store_payment_gateway", expect.anything());
  });
  it("recusa cartão", async () => {
    expect(await (activateStoreGateway as unknown as Handler)({ data: { ...venus, method: "card" }, context })).toEqual({ ok: false, error: "VenusPay não suporta cartão nesta plataforma." });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("sem validação mostra motivo e não ativa", async () => {
    mocks.from.mockImplementation(() => { const q = { select: () => q, eq: () => q, maybeSingle: async () => ({ data: null, error: null }) }; return q; });
    expect(await (activateStoreGateway as unknown as Handler)({ data: venus, context })).toEqual({ ok: false, error: "Teste a conexão da VenusPay para salvar a validação antes de ativar." });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});

describe("Ativação padronizada para todos os gateways", () => {
  it("LunarPay testa por loja/versão e ativa só por ação explícita auditada", async () => {
    mocks.load.mockResolvedValue({ provider: "lunarpay", environment: "production", public_data: {}, secret_data: { api_key: "private-fixture" }, configuration_version: 1 });
    const selected = { store_id: "selected-store", provider: "lunarpay", method: "pix" };
    expect(await (testStoreGateway as unknown as Handler)({ data: selected, context })).toEqual({ ok: true });
    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith("record_store_gateway_validation", { p_store_id: "selected-store", p_provider: "lunarpay", p_version: 1, p_ok: true, p_reason: "", p_actor: "verified-admin" });
    mocks.rpc.mockClear(); expect(await (activateStoreGateway as unknown as Handler)({ data: selected, context })).toEqual({ ok: true });
    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith("activate_validated_store_gateway", { p_store_id: "selected-store", p_provider: "lunarpay", p_method: "pix", p_actor: "verified-admin" });
    mocks.rpc.mockClear(); expect((await (activateStoreGateway as unknown as Handler)({ data: { ...selected, method: "card" }, context })).ok).toBe(false); expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("Celestefy valida por loja/versão sem ativar durante o teste e recusa cartão", async () => {
    mocks.load.mockResolvedValue({ provider: "celestefy", environment: "production", public_data: {}, secret_data: { api_key: "sk_live_fixture" }, configuration_version: 1 });
    const selected = { store_id: "selected-store", provider: "celestefy", method: "pix" };
    expect(await (testStoreGateway as unknown as Handler)({ data: selected, context })).toEqual({ ok: true });
    expect(mocks.load).toHaveBeenCalledWith("selected-store", "celestefy");
    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith("record_store_gateway_validation", { p_store_id: "selected-store", p_provider: "celestefy", p_version: 1, p_ok: true, p_reason: "", p_actor: "verified-admin" });
    mocks.rpc.mockClear();
    expect(await (activateStoreGateway as unknown as Handler)({ data: selected, context })).toEqual({ ok: true });
    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith("activate_validated_store_gateway", { p_store_id: "selected-store", p_provider: "celestefy", p_method: "pix", p_actor: "verified-admin" });
    mocks.rpc.mockClear();
    expect((await (activateStoreGateway as unknown as Handler)({ data: { ...selected, method: "card" }, context })).ok).toBe(false); expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("CrazyPay valida por loja/versão, não ativa durante teste e ativa Pix só por ação explícita", async () => {
    mocks.load.mockResolvedValue({ provider: "crazypay", environment: "production", public_data: {}, secret_data: { public_key: "fixture-public", secret_key: "fixture-secret" }, configuration_version: 1 });
    const selected = { store_id: "selected-store", provider: "crazypay", method: "pix" };
    expect(await (testStoreGateway as unknown as Handler)({ data: selected, context })).toEqual({ ok: true });
    expect(mocks.load).toHaveBeenCalledWith("selected-store", "crazypay");
    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith("record_store_gateway_validation", { p_store_id: "selected-store", p_provider: "crazypay", p_version: 1, p_ok: true, p_reason: "", p_actor: "verified-admin" });
    mocks.rpc.mockClear();
    expect(await (activateStoreGateway as unknown as Handler)({ data: selected, context })).toEqual({ ok: true });
    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith("activate_validated_store_gateway", { p_store_id: "selected-store", p_provider: "crazypay", p_method: "pix", p_actor: "verified-admin" });
    mocks.rpc.mockClear();
    expect((await (activateStoreGateway as unknown as Handler)({ data: { ...selected, method: "card" }, context })).ok).toBe(false);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("Laranjinha testa via registro privado, salva validação e só ativa Pix após ação explícita", async () => {
    const row = { provider: "laranjinha", environment: "production", public_data: {}, secret_data: { api_key: "sk_live_fixture_only", webhook_secret: "wh-fixture" }, configuration_version: 1 };
    mocks.load.mockResolvedValue(row);
    const selected = { store_id: "selected-store", provider: "laranjinha", method: "pix" };
    expect(await (testStoreGateway as unknown as Handler)({ data: selected, context })).toEqual({ ok: true });
    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith("record_store_gateway_validation", expect.objectContaining({ p_provider: "laranjinha", p_version: 1 }));
    mocks.rpc.mockClear();
    expect(await (activateStoreGateway as unknown as Handler)({ data: selected, context })).toEqual({ ok: true });
    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith("activate_validated_store_gateway", expect.objectContaining({ p_provider: "laranjinha", p_method: "pix" }));
    mocks.rpc.mockClear();
    expect((await (activateStoreGateway as unknown as Handler)({ data: { ...selected, method: "card" }, context })).ok).toBe(false);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  const keys: Record<string, Record<string, string>> = { umbrellapag: { api_key: "k" }, pixxblack: { api_key: "k" }, medusapay: { api_key: "k" }, westpay: { public_key: "p", secret_key: "s" }, freepay: { secret_key: "s" }, pinpay: { secret_key: "s" }, blackcat: { api_key: "k" }, invictuspay: { api_key: "k" }, codefy: { secret_key: "s" }, mercadopago: { access_token: "t" }, asaas: { api_key: "k" } };
  const pub: Record<string, Record<string, string>> = { freepay: { public_key: "p" }, codefy: { public_key: "p" } };
  for (const provider of Object.keys(keys)) {
    it(`${provider}: teste aprovado libera Pix pela mesma operação auditada (sem caminho legado)`, async () => {
      mocks.load.mockResolvedValue({ provider, environment: "production", public_data: pub[provider] ?? {}, secret_data: keys[provider], configuration_version: 1 });
      expect(await (activateStoreGateway as unknown as Handler)({ data: { store_id: "dona-de-casa", provider, method: "pix" }, context })).toEqual({ ok: true });
      expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith("activate_validated_store_gateway", { p_store_id: "dona-de-casa", p_provider: provider, p_method: "pix", p_actor: "verified-admin" });
    });
  }
  it("FreePay não ativa cartão quando o catálogo do provedor só oferece Pix", async () => {
    mocks.load.mockResolvedValue({ provider: "freepay", environment: "production", public_data: { public_key: "p" }, secret_data: { secret_key: "s" }, configuration_version: 1 });
    expect((await (activateStoreGateway as unknown as Handler)({ data: { store_id: "nova-loja", provider: "freepay", method: "card" }, context })).ok).toBe(false);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("gateway só-Pix não ativa cartão", async () => {
    mocks.load.mockResolvedValue({ provider: "umbrellapag", environment: "production", public_data: {}, secret_data: { api_key: "k" }, configuration_version: 1 });
    expect((await (activateStoreGateway as unknown as Handler)({ data: { store_id: "nova-loja", provider: "umbrellapag", method: "card" }, context })).ok).toBe(false);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("gateway sem credenciais não ativa e mostra o campo faltante", async () => {
    mocks.load.mockResolvedValue({ provider: "medusapay", environment: "production", public_data: {}, secret_data: {}, configuration_version: 1 });
    expect(await (activateStoreGateway as unknown as Handler)({ data: { store_id: "nova-loja", provider: "medusapay", method: "pix" }, context })).toEqual({ ok: false, error: "Credenciais obrigatórias ausentes: API Key." });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("gateway não cadastrado na loja não ativa", async () => {
    mocks.load.mockResolvedValue(null);
    expect((await (activateStoreGateway as unknown as Handler)({ data: { store_id: "dona-de-casa", provider: "venuspay", method: "pix" }, context })).error).toContain("não cadastrado nesta loja");
  });
  it("erro do banco mostra a causa e mantém gateway anterior", async () => {
    mocks.rpc.mockResolvedValue({ error: { message: "GW_VALIDATION_EXPIRED" } });
    expect((await (activateStoreGateway as unknown as Handler)({ data: { store_id: "nova-loja", provider: "wappi", method: "pix" }, context })).error).toContain("expirou");
  });
  it("teste de qualquer gateway é salvo para a loja e versão das credenciais", async () => {
    mocks.load.mockResolvedValue({ provider: "pixxblack", environment: "production", public_data: {}, secret_data: { api_key: "k" }, configuration_version: 7 });
    expect(await (testStoreGateway as unknown as Handler)({ data: { store_id: "dona-de-casa", provider: "pixxblack" }, context })).toEqual({ ok: true });
    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith("record_store_gateway_validation", { p_store_id: "dona-de-casa", p_provider: "pixxblack", p_version: 7, p_ok: true, p_reason: "", p_actor: "verified-admin" });
  });
});
