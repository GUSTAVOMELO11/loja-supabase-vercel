// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { lunarpay, LUNARPAY_BASE, lunarpayPayload, parseLunarpayCreate, parseLunarpayStatus } from "./lunarpay.server";
import { confirmLunarpayOrder } from "./lunarpay-confirm.server";
import { lunarpayReference } from "./lunarpay-reference";
import { getProvider } from "./providers.server";
import type { GatewayConfig, PixChargeInput } from "./providers.server";
import { providerSpec } from "./catalog";
import { filterGateways } from "./management";
import { gatewayActivationBlock, gatewayMethods } from "./activation";
const config: GatewayConfig = { provider: "lunarpay", environment: "production", secrets: { api_key: "private-fixture" }, publicData: {} };
const input: PixChargeInput = { orderNumber: "MOCK-1234", amount: 97, amountCents: 9700, description: "Produto", customer: { name: "fixture", email: "fixture@example.com", document: "" }, metadata: { store_id: "store-fixture", order_id: "order-fixture", utm_source: "mock", email: "private-pii" } };
const ext = "lunar:store-fixture:order-fixture";
const tx = { success: true, pix_id: "abc123-def456", amount: 97, pix_code: "000201fixture", qr_image: "https://third-party.example/qr?pii=secret" };
const status = { success: true, id: 4821, external_id: ext, status: "paid", amount: 97, amount_net: 90.21, pix_id: tx.pix_id, created_at: "2026-07-18 10:23:40" };
const order = { id: "order-fixture", store_id: "store-fixture", transaction_id: tx.pix_id, payment_provider: "lunarpay", payment_method: "pix", total: 97, total_amount_cents: 9700, status: "aguardando_pagamento", paid_at: null, payment: { custom: "keep", provider: "lunarpay", external_id: ext, authenticated_creation: true, creation_order_id: "order-fixture", creation_store_id: "store-fixture", creation_transaction_id: tx.pix_id, creation_amount_cents: 9700 } };
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });
describe("LunarPay contrato oficial, somente mocks", () => {
  it("saldo somente GET autenticado sem retornar valores", async () => {
    const f = vi.fn().mockResolvedValue(Response.json({ success: true, balance: 1284.5, pending_withdrawals: 130, available: 1154.5, api_send_enabled: true })); vi.stubGlobal("fetch", f);
    expect(await lunarpay.testConnection(config)).toEqual({ ok: true });
    expect(f).toHaveBeenCalledExactlyOnceWith(`${LUNARPAY_BASE}/api_balance.php`, expect.objectContaining({ method: "GET", redirect: "manual", headers: expect.objectContaining({ Authorization: "Bearer private-fixture" }) }));
  });
  it.each([{ success: true }, { success: true, balance: "123", pending_withdrawals: 0, available: 0, api_send_enabled: false }, { success: false }])("saldo malformado não valida %j", async body => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(body))); expect((await lunarpay.testConnection(config)).ok).toBe(false);
  });
  it("external_id estável é isolado por loja/pedido e tracking usa allowlist", () => {
    expect(lunarpayPayload(input)).toEqual({ amount: 97, external_id: ext, tracking_params: { utm_source: "mock" } });
    expect(lunarpayPayload(input).external_id).toBe(lunarpayPayload(input).external_id);
    expect(lunarpayReference("other", "order-fixture")).not.toBe(ext);
    expect(lunarpayReference("store-fixture", "other")).not.toBe(ext);
  });
  it("mínimo é exatamente 2 reais", () => {
    expect(lunarpayPayload({ ...input, amountCents: 200 }).amount).toBe(2);
    expect(() => lunarpayPayload({ ...input, amountCents: 199 })).toThrow();
  });
  it("POST único valida bruto e gera QR local sem buscar qr_image", async () => {
    const f = vi.fn().mockResolvedValue(Response.json(tx)); vi.stubGlobal("fetch", f);
    expect(await lunarpay.createPix(config, input)).toMatchObject({ ok: true, transaction_id: tx.pix_id, amount_cents: 9700, copy_paste: tx.pix_code, qr_code: expect.stringMatching(/^data:image\/png;base64,/) });
    expect(f).toHaveBeenCalledExactlyOnceWith(`${LUNARPAY_BASE}/api.php`, expect.objectContaining({ method: "POST", redirect: "manual", body: JSON.stringify(lunarpayPayload(input)) }));
  });
  it("validade de criação é 20 minutos", async () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date("2026-11-21T05:00:00Z"));
    expect(await parseLunarpayCreate(tx, 9700)).toMatchObject({ ok: true, expires_in: 1200, expiration_date: "2026-11-21T05:20:00.000Z" });
  });
  it.each([{ amount: 96.99 }, { amount: 97.001 }, { pix_code: "not-emv" }, { pix_id: "" }, { success: false }])("criação divergente/malformada mantém ambiguidade %j", async patch => {
    expect(await parseLunarpayCreate({ ...tx, ...patch }, 9700)).toMatchObject({ ok: false, uncertain: true });
  });
  it.each([302, 404, 429, 500])("HTTP %s ambíguo não repete POST", async code => {
    const f = vi.fn().mockResolvedValue(new Response(null, { status: code })); vi.stubGlobal("fetch", f);
    expect(await lunarpay.createPix(config, input)).toMatchObject({ ok: false, uncertain: true }); expect(f).toHaveBeenCalledTimes(1);
  });
  it("timeout não repete nem expõe exceção", async () => {
    const f = vi.fn().mockRejectedValue(new Error("private-fixture private-pii")); vi.stubGlobal("fetch", f);
    const result = await lunarpay.createPix(config, input); expect(result).toMatchObject({ ok: false, uncertain: true }); expect(JSON.stringify(result)).not.toMatch(/private-fixture|private-pii/); expect(f).toHaveBeenCalledTimes(1);
  });
  it("polling usa external_id contextual, nunca pix_id nem id numérico", async () => {
    const f = vi.fn().mockResolvedValue(Response.json(status)); vi.stubGlobal("fetch", f);
    expect(await lunarpay.getStatus(config, tx.pix_id, { external_id: ext })).toEqual({ paid: true, status: "paid", transaction_id: tx.pix_id, payment_method: "pix", amount_cents: 9700, metadata: { external_id: ext } });
    expect(f).toHaveBeenCalledExactlyOnceWith(`${LUNARPAY_BASE}/check_status.php?external_id=${encodeURIComponent(ext)}`, expect.objectContaining({ redirect: "manual", headers: expect.objectContaining({ Authorization: "Bearer private-fixture" }) }));
    f.mockClear(); await expect(lunarpay.getStatus(config, tx.pix_id)).rejects.toThrow(); expect(f).not.toHaveBeenCalled();
  });
  it.each([{ pix_id: "other" }, { external_id: "other" }, { id: "4821" }, { amount: 97.001 }])("consulta divergente recusa %j", patch => {
    expect(() => parseLunarpayStatus({ ...status, ...patch }, tx.pix_id, ext)).toThrow();
  });
  it.each(["pending", "expired", "cancelled", "unknown"])("status %s nunca paga", value => {
    expect(parseLunarpayStatus({ ...status, status: value }, tx.pix_id, ext).paid).toBe(false);
  });
  it.each([{ amount: 96.99 }, { external_id: "other" }, { pix_id: "other" }])("valor ou referência divergente nunca atualiza %j", async patch => {
    const db = { from: vi.fn() }; const purchase = vi.fn();
    try { await confirmLunarpayOrder(db, order, parseLunarpayStatus({ ...status, ...patch }, tx.pix_id, ext), purchase); } catch { /* fail closed */ }
    expect(db.from).not.toHaveBeenCalled(); expect(purchase).not.toHaveBeenCalled();
  });
  it("confirma condicionalmente e preserva snapshot, total e tracking", async () => {
    let saved: unknown; const filters: Record<string, unknown> = {};
    const q = { update: (v: unknown) => { saved = v; return q; }, eq: (k: string, v: unknown) => { filters[k] = v; return q; }, select: vi.fn().mockResolvedValue({ data: [{ id: order.id }], error: null }) }; const purchase = vi.fn();
    const result = parseLunarpayStatus(status, tx.pix_id, ext);
    expect(await confirmLunarpayOrder({ from: () => q }, order, result, purchase)).toBe(true);
    expect(filters).toEqual({ id: order.id, store_id: order.store_id, transaction_id: tx.pix_id, payment_provider: "lunarpay", payment_method: "pix", total: 97, total_amount_cents: 9700, status: "aguardando_pagamento" });
    expect(saved).toMatchObject({ status: "pago", payment: { ...order.payment, status: "pago", gateway_status: "paid" } }); expect(saved).not.toHaveProperty("total"); expect(purchase).toHaveBeenCalledExactlyOnceWith(order.id);
    q.select.mockResolvedValueOnce({ data: [], error: null }); purchase.mockClear();
    expect(await confirmLunarpayOrder({ from: () => q }, order, result, purchase)).toBe(false); expect(purchase).not.toHaveBeenCalled();
  });
  it.each([{ store_id: "other" }, { payment_provider: "celestefy" }, { payment_method: "card" }, { payment: {} }])("associação local divergente recusa %j", async patch => {
    const db = { from: vi.fn() }; await expect(confirmLunarpayOrder(db, { ...order, ...patch }, parseLunarpayStatus(status, tx.pix_id, ext), vi.fn())).rejects.toThrow(); expect(db.from).not.toHaveBeenCalled();
  });
  it.each(["cancelado", "reembolsado", "fulfilled"])("não regride %s", async value => {
    const db = { from: vi.fn() }; expect(await confirmLunarpayOrder(db, { ...order, status: value }, parseLunarpayStatus(status, tx.pix_id, ext), vi.fn())).toBe(false); expect(db.from).not.toHaveBeenCalled();
  });
});
describe("LunarPay catálogo e ativação manual", () => {
  it("Pix separado mantém provedores anteriores e não cartão", () => {
    expect(filterGateways("pix", "lunarpay")).toEqual([{ id: "lunarpay", name: "LunarPay", method: "pix", implemented: true }]); expect(filterGateways("card", "lunarpay")).toEqual([]);
    expect(gatewayMethods("lunarpay")).toEqual(["pix"]); expect(getProvider("lunarpay")).toBe(lunarpay);
    for (const p of ["celestefy", "crazypay", "venuspay", "freepay"]) expect(gatewayMethods(p)).toEqual(["pix"]); expect(gatewayMethods("wappi")).toEqual(["pix", "card"]);
    expect(providerSpec("lunarpay").fields).toEqual([{ key: "api_key", label: "Chave de API", secret: true, required: true }]);
  });
  it("ativação exige chave e validação recente da versão atual", () => {
    const now = Date.now(); const row = { provider: "lunarpay", environment: "production", secret_data: config.secrets, public_data: {}, configuration_version: 2 }; const ok = { ok: true, configuration_version: 2, checked_at: new Date(now).toISOString(), reason: null };
    expect(gatewayActivationBlock(row, ok, now)).toBeNull(); expect(gatewayActivationBlock(row, null, now)).not.toBeNull();
    expect(gatewayActivationBlock({ ...row, secret_data: {} }, ok, now)).not.toBeNull(); expect(gatewayActivationBlock(row, { ...ok, configuration_version: 1 }, now)).not.toBeNull();
    expect(gatewayActivationBlock(row, { ...ok, checked_at: new Date(now - 86400000).toISOString() }, now)).not.toBeNull(); expect(gatewayActivationBlock(row, ok, now, "card")).not.toBeNull();
  });
});