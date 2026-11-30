// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { celestefy, CELESTEFY_BASE, celestefyPayload, parseCelestefyPix, parseCelestefyStatus } from "./celestefy.server";
import { confirmCelestefyOrder } from "./celestefy-confirm.server";
import { getProvider } from "./providers.server";
import type { GatewayConfig, PixChargeInput } from "./providers.server";
import { providerSpec } from "./catalog";
import { filterGateways } from "./management";
import { gatewayActivationBlock, gatewayMethods } from "./activation";
import { gatewaySettingsDto } from "./gateway-settings";
const id = "f47ac10b-58cc-4372-a567-0e02b2c3d479";
const config: GatewayConfig = { provider: "celestefy", environment: "production", secrets: { api_key: "sk_live_fixture" }, publicData: {} };
const input: PixChargeInput = { orderNumber: "MOCK-1234", amount: 12.34, amountCents: 1234, description: "Produto", customer: { name: "Teste", email: "fixture@example.com", document: "", phone: "" }, metadata: { order_id: "order-fixture", store_id: "store-fixture" } };
const tx = { success: true, transaction_id: id, status: "pending", pix_copy_paste: "000201fixture", pix_qr_code_base64: "data:image/png;base64,AAAA", expiration_date: "2027-01-01T00:00:00Z" };
const order = { id: "order-fixture", store_id: "store-fixture", transaction_id: id, payment_provider: "celestefy", payment_method: "pix", total: 12.34, total_amount_cents: 1234, status: "aguardando_pagamento", paid_at: "2026-11-21T00:00:00Z", payment: { custom: "keep", provider: "celestefy", authenticated_creation: true, creation_order_id: "order-fixture", creation_store_id: "store-fixture", creation_transaction_id: id, creation_amount_cents: 1234 } };
afterEach(() => vi.unstubAllGlobals());
describe("Celestefy contrato oficial, somente mocks", () => {
  it("teste faz somente GET balance autenticado, sem retornar saldo", async () => {
    const f = vi.fn().mockResolvedValue(Response.json({ success: true, currency: "BRL", available: 999 })); vi.stubGlobal("fetch", f);
    expect(await celestefy.testConnection(config)).toEqual({ ok: true });
    expect(f).toHaveBeenCalledExactlyOnceWith(`${CELESTEFY_BASE}/balance`, expect.objectContaining({ method: "GET", redirect: "manual", headers: expect.objectContaining({ "x-api-key": "sk_live_fixture" }) }));
  });
  it.each([{ success: false, currency: "BRL" }, { success: true, currency: "USD" }])("não valida conexão com resposta inválida %j", async body => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(body))); expect((await celestefy.testConnection(config)).ok).toBe(false);
  });
  it("payload envia reais e método explícito, sem campos opcionais vazios", () => {
    expect(celestefyPayload(input)).toEqual({ amount: 12.34, payment_method: "pix", name: "Teste", email: "fixture@example.com", metadata: { order_id: "order-fixture", store_id: "store-fixture", order_number: "MOCK-1234", provider: "celestefy" } });
    expect(celestefyPayload({ ...input, customer: { ...input.customer, document: "529.982.247-25", phone: "(11) 99999-9999" } })).toMatchObject({ document: "52998224725", phone: "11999999999" });
  });
  it("mínimo documentado é 5 reais", () => {
    expect(celestefyPayload({ ...input, amountCents: 500 }).amount).toBe(5);
    expect(() => celestefyPayload({ ...input, amountCents: 499 })).toThrow();
  });
  it("máximo documentado é um milhão de reais", () => {
    expect(celestefyPayload({ ...input, amountCents: 100000000 }).amount).toBe(1000000);
    expect(() => celestefyPayload({ ...input, amountCents: 100000001 })).toThrow();
  });
  it("POST único interpreta UUID, copia e cola, imagem alternativa e validade", async () => {
    const f = vi.fn().mockResolvedValue(Response.json(tx)); vi.stubGlobal("fetch", f);
    expect(await celestefy.createPix(config, input)).toMatchObject({ ok: true, transaction_id: id, copy_paste: "000201fixture", qr_code: "data:image/png;base64,AAAA", expiration_date: "2027-01-01T00:00:00.000Z" });
    expect(f).toHaveBeenCalledExactlyOnceWith(`${CELESTEFY_BASE}/process-payment`, expect.objectContaining({ method: "POST", body: JSON.stringify(celestefyPayload(input)), redirect: "manual" }));
  });
  it("criação malformada é ambígua, nunca trata EMV como imagem", () => {
    expect(parseCelestefyPix({ ...tx, transaction_id: "invalid" })).toMatchObject({ ok: false, uncertain: true });
    expect(parseCelestefyPix({ ...tx, pix_copy_paste: "invalid" })).toMatchObject({ ok: false, uncertain: true });
    expect(parseCelestefyPix({ ...tx, qr_code_base64: "000201fixture" })).toMatchObject({ ok: true, qr_code: null });
  });
  it.each([302, 404, 429, 500, 502])("HTTP %s é ambíguo sem repetir POST", async status => {
    const f = vi.fn().mockResolvedValue(new Response(null, { status })); vi.stubGlobal("fetch", f);
    expect(await celestefy.createPix(config, input)).toMatchObject({ ok: false, uncertain: true }); expect(f).toHaveBeenCalledTimes(1);
  });
  it.each([400, 401, 403, 422])("recusa HTTP %s não ecoa corpo", async status => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ error: "sk_live_fixture private-pii" }, { status })));
    const result = await celestefy.createPix(config, input); expect(result).toMatchObject({ ok: false, uncertain: false }); expect(JSON.stringify(result)).not.toMatch(/sk_live_fixture|private-pii/);
  });
  it("timeout mantém ambiguidade e não revela exceção", async () => {
    const f = vi.fn().mockRejectedValue(new Error("sk_live_fixture private-pii")); vi.stubGlobal("fetch", f);
    const result = await celestefy.createPix(config, input); expect(result).toMatchObject({ ok: false, uncertain: true }); expect(JSON.stringify(result)).not.toMatch(/sk_live_fixture|private-pii/); expect(f).toHaveBeenCalledTimes(1);
  });
  it("chave pública é recusada sem rede", async () => {
    const f = vi.fn(); vi.stubGlobal("fetch", f);
    expect((await celestefy.testConnection({ ...config, secrets: { api_key: "pk_live_fixture" } })).ok).toBe(false); expect(f).not.toHaveBeenCalled();
  });
  it("consulta HTTPS pública valida UUID e método sem inventar valor", async () => {
    const f = vi.fn().mockResolvedValue(Response.json({ transaction_id: id, payment_method: "pix", status: "approved" })); vi.stubGlobal("fetch", f);
    expect(await celestefy.getStatus(config, id)).toEqual({ paid: true, status: "paid", transaction_id: id, payment_method: "pix" });
    expect(f).toHaveBeenCalledExactlyOnceWith(`${CELESTEFY_BASE}/check-payment-status?transaction_id=${id}`, expect.objectContaining({ headers: { accept: "application/json" }, redirect: "manual" }));
    expect(() => parseCelestefyStatus({ transaction_id: id, payment_method: "card", status: "approved" }, id)).toThrow();
    expect(() => parseCelestefyStatus({ transaction_id: "b34b25ab-ade5-4fb6-9b37-e815d76069a8", payment_method: "pix", status: "approved" }, id)).toThrow();
  });
  it.each(["pending", "failed", "expired", "refunded", "chargeback", "UNKNOWN"])("status %s nunca confirma pagamento", status => {
    expect(parseCelestefyStatus({ transaction_id: id, payment_method: "pix", status }, id).paid).toBe(false);
  });
  it("confirma condicionalmente preservando valor, snapshot, paid_at e tracking", async () => {
    let saved: unknown; const filters: Record<string, unknown> = {};
    const q = { update: (v: unknown) => { saved = v; return q; }, eq: (k: string, v: unknown) => { filters[k] = v; return q; }, select: vi.fn().mockResolvedValue({ data: [{ id: order.id }], error: null }) }; const purchase = vi.fn();
    const result = parseCelestefyStatus({ transaction_id: id, payment_method: "pix", status: "approved" }, id);
    expect(await confirmCelestefyOrder({ from: () => q }, order, result, purchase)).toBe(true);
    expect(filters).toEqual({ id: order.id, store_id: order.store_id, transaction_id: id, payment_provider: "celestefy", payment_method: "pix", total: 12.34, total_amount_cents: 1234, status: "aguardando_pagamento" });
    expect(saved).toMatchObject({ paid_at: order.paid_at, payment: { ...order.payment, status: "pago", gateway_status: "paid" } }); expect(saved).not.toHaveProperty("total"); expect(purchase).toHaveBeenCalledExactlyOnceWith(order.id);
    q.select.mockResolvedValueOnce({ data: [], error: null }); purchase.mockClear();
    expect(await confirmCelestefyOrder({ from: () => q }, order, result, purchase)).toBe(false); expect(purchase).not.toHaveBeenCalled();
  });
  it.each([{ store_id: "other" }, { id: "other" }, { transaction_id: null }, { total: 12.35 }, { total_amount_cents: 1200 }, { payment_provider: "venuspay" }, { payment_method: "card" }, { payment: {} }])("associação divergente não confirma %j", async patch => {
    const db = { from: vi.fn() }; const purchase = vi.fn();
    await expect(confirmCelestefyOrder(db, { ...order, ...patch }, { paid: true, status: "paid", transaction_id: id, payment_method: "pix" }, purchase)).rejects.toThrow(); expect(db.from).not.toHaveBeenCalled(); expect(purchase).not.toHaveBeenCalled();
  });
  it.each(["cancelado", "reembolsado", "enviado", "fulfilled"])("não regride estado %s", async status => {
    const db = { from: vi.fn() }; expect(await confirmCelestefyOrder(db, { ...order, status }, { paid: true, status: "paid", transaction_id: id, payment_method: "pix" }, vi.fn())).toBe(false); expect(db.from).not.toHaveBeenCalled();
  });
});
describe("Celestefy catálogo e ativação manual", () => {
  it("Celestefy Pix separado preserva VenusPay, CrazyPay, FreePay e Wappi", () => {
    expect(filterGateways("pix", "celestefy")).toEqual([{ id: "celestefy", name: "Celestefy", method: "pix", implemented: true }]);
    expect(filterGateways("card", "celestefy")).toEqual([]); expect(gatewayMethods("celestefy")).toEqual(["pix"]);
    for (const provider of ["venuspay", "crazypay", "freepay"]) expect(gatewayMethods(provider)).toEqual(["pix"]);
    expect(gatewayMethods("wappi")).toEqual(["pix", "card"]); expect(getProvider("celestefy")).toBe(celestefy);
  });
  it("api_key é privada e obrigatória, sem credenciais no DTO", () => {
    expect(providerSpec("celestefy").fields).toEqual([expect.objectContaining({ key: "api_key", secret: true, required: true })]);
    expect(JSON.stringify(gatewaySettingsDto({ provider: "celestefy", environment: "production", public_data: {}, secret_data: config.secrets }))).not.toContain("sk_live_fixture");
  });
  it("ativação exige credencial, teste recente da versão atual e recusa cartão", () => {
    const now = Date.now(); const row = { provider: "celestefy", environment: "production", secret_data: config.secrets, public_data: {}, configuration_version: 2 }; const ok = { ok: true, configuration_version: 2, reason: null, checked_at: new Date(now).toISOString() };
    expect(gatewayActivationBlock(row, null, now)).not.toBeNull(); expect(gatewayActivationBlock(row, ok, now)).toBeNull();
    expect(gatewayActivationBlock({ ...row, secret_data: {} }, ok, now)).not.toBeNull(); expect(gatewayActivationBlock(row, { ...ok, configuration_version: 1 }, now)).not.toBeNull();
    expect(gatewayActivationBlock(row, { ...ok, checked_at: new Date(now - 86400000).toISOString() }, now)).not.toBeNull(); expect(gatewayActivationBlock(row, ok, now, "card")).not.toBeNull();
  });
});