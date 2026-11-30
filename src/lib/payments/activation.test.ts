import { describe, expect, it } from "vitest";
import { gatewayActivationBlock, activationFailure, gatewayMethods, GATEWAY_VALIDATION_MAX_AGE_MS } from "./activation";
import { PAYMENT_PROVIDERS } from "./catalog";
const now = Date.parse("2026-11-10T04:12:00Z");
const row = { provider: "wappi", environment: "sandbox", public_data: { public_key: "test-public" }, secret_data: { secret_key: "test-secret" }, configuration_version: 2 };
const validation = { configuration_version: 2, ok: true, reason: null, checked_at: new Date(now - 1000).toISOString() };
describe("Ativação segura Wappi", () => {
  it("credenciais salvas sem validação não liberam cobrança", () => expect(gatewayActivationBlock(row, null, now)).not.toBeNull());
  it("validação salva correspondente libera ativação", () => expect(gatewayActivationBlock(row, validation, now)).toBeNull());
  it("configuração alterada invalida teste anterior", () => expect(gatewayActivationBlock({ ...row, configuration_version: 3 }, validation, now)).not.toBeNull());
  it("teste falho substitui aprovação anterior e mostra motivo seguro", () => expect(gatewayActivationBlock(row, { ...validation, ok: false, reason: "Falha de autenticação." }, now)).toBe("Falha de autenticação."));
  it("SECRET_KEY ausente bloqueia mesmo com aprovação", () => expect(gatewayActivationBlock({ ...row, secret_data: {} }, validation, now)).not.toBeNull());
  it("validação expira em 24 horas", () => expect(gatewayActivationBlock(row, { ...validation, checked_at: new Date(now - GATEWAY_VALIDATION_MAX_AGE_MS).toISOString() }, now)).not.toBeNull());
  it("não transmite erros arbitrários do banco", () => expect(activationFailure("secret=hidden")).not.toContain("hidden"));
});
describe("Ativação segura VenusPay", () => {
  const venus = { provider: "venuspay", environment: "production", public_data: {}, secret_data: { api_key: "sk_live_test" }, configuration_version: 1 };
  const ok = { configuration_version: 1, ok: true, reason: null, checked_at: new Date(now - 1000).toISOString() };
  it("chave salva sem teste mostra o motivo exato", () => expect(gatewayActivationBlock(venus, null, now)).toBe("Teste a conexão da VenusPay para salvar a validação antes de ativar."));
  it("teste aprovado e recente libera ativação", () => expect(gatewayActivationBlock(venus, ok, now)).toBeNull());
  it("chave alterada após teste bloqueia", () => expect(gatewayActivationBlock({ ...venus, configuration_version: 2 }, ok, now)).not.toBeNull());
  it("sem chave secreta bloqueia", () => expect(gatewayActivationBlock({ ...venus, secret_data: {} }, ok, now)).not.toBeNull());
  it("teste falho mostra motivo", () => expect(gatewayActivationBlock(venus, { ...ok, ok: false, reason: "Chave inválida, ausente ou revogada. (HTTP 401)" }, now)).toBe("Chave inválida, ausente ou revogada. (HTTP 401)"));
});

describe("Capacidades por gateway", () => {
  it("todo gateway do catálogo ativa Pix", () => { for (const p of PAYMENT_PROVIDERS.filter((x) => x.id !== "none")) expect(gatewayMethods(p.id)).toContain("pix"); });
  it("cartão só para a Wappi; Blackcat, PinPay e FreePay são só Pix", () => {
    expect(PAYMENT_PROVIDERS.filter((p) => gatewayMethods(p.id).includes("card")).map((p) => p.id)).toEqual(["wappi"]);
    for (const id of ["blackcat", "pinpay", "freepay"] as const) expect(gatewayMethods(id)).toEqual(["pix"]);
  });
  it("VenusPay é só Pix", () => expect(gatewayMethods("venuspay")).toEqual(["pix"]));
  it("método incompatível bloqueia com motivo", () => expect(gatewayActivationBlock({ provider: "venuspay", environment: "production", public_data: {}, secret_data: { api_key: "k" }, configuration_version: 1 }, null, now, "card")).toBe("VenusPay não suporta cartão nesta plataforma."));
});
