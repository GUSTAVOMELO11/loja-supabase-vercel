// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { crazypay, CRAZYPAY_BASE, crazypayPayload, crazypayDiagnostic, parseCrazypayCreate, parseCrazypayStatus } from "./crazypay.server";
import { crazypayMatchesOrder, confirmCrazypayOrder } from "./crazypay-confirm.server";
import { getProvider } from "./providers.server";
import type { GatewayConfig, PixChargeInput } from "./providers.server";
import { providerSpec } from "./catalog";
import { gatewaySettingsDto } from "./gateway-settings";
import { filterGateways } from "./management";
import { gatewayActivationBlock, gatewayMethods } from "./activation";

const config: GatewayConfig = { provider: "crazypay", environment: "production", secrets: { public_key: "fixture-public", secret_key: "fixture-secret" }, publicData: {} };
const orderId = "b34b25ab-ade5-4fb6-9b37-e815d76069a8";
const storeId = "eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8";
const input: PixChargeInput = { orderNumber: "MOCK-1234", amount: 12.34, amountCents: 1234, description: "Produto", customer: { name: "Cliente teste", email: "fixture@example.com", document: "52998224725", phone: "11999999999" },
  items: [{ title: "Produto", unit_price: 617, quantity: 2, tangible: true, external_ref: "product-fixture" }], metadata: { order_id: orderId, store_id: storeId }, expiresInDays: 1 };
const tx = { id: "tx-fixture", amount: 1234, payment_method: "pix", status: "PAID", metadata: { order_id: orderId, store_id: storeId, provider: "crazypay" }, pix: { qr_code: "000201fixture", url: "https://example.com/pix", expiration_date: "2027-01-01T00:00:00Z", e2_e: "e2e-fixture" } };
const order = { id: orderId, store_id: storeId, transaction_id: tx.id, payment_provider: "crazypay", payment_method: "pix", total: 12.34, total_amount_cents: 1234, status: "aguardando_pagamento", payment: { custom: "preserve" }, paid_at: null };
afterEach(() => vi.unstubAllGlobals());

describe("CrazyPay contrato oficial (somente mocks)", () => {
  it("GET company usa Basic privado sem cobrança, redirecionamento ou dados de conta no resultado", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ id: "company-fixture", cnpj: "private-fixture" })); vi.stubGlobal("fetch", fetchMock);
    expect(await crazypay.testConnection(config)).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(`${CRAZYPAY_BASE}/v1/company`, expect.objectContaining({ redirect: "manual", headers: expect.objectContaining({ Authorization: `Basic ${btoa("fixture-public:fixture-secret")}` }) }));
  });
  it("payload usa amount inteiro, documentos, itens, validade e metadata da loja", () => {
    expect(crazypayPayload(input)).toMatchObject({ amount: 1234, payment_method: "pix", customer: { document: { number: "52998224725", type: "cpf" }, phone: "5511999999999" }, items: [{ unit_price: 617, quantity: 2, tangible: true, external_ref: "product-fixture" }], pix: { expires_in_days: 1 }, metadata: { order_id: orderId, store_id: storeId, provider: "crazypay" } });
    expect(crazypayPayload({ ...input, customer: { ...input.customer, document: "11222333000181" } }).customer.document.type).toBe("cnpj");
  });
  it.each([0, 1, 1490, 1790, 10_000_000])("frete de %i centavos entra uma vez no total do pedido, sem unidade ambígua", (fee) => {
    const shipping = { fee, address: { street: "Rua teste", street_number: "1", complement: "", zip_code: "01001000", neighborhood: "Centro", city: "São Paulo", state: "SP", country: "BR" } };
    const payload = crazypayPayload({ ...input, amountCents: 1234 + fee, shipping });
    expect(payload.amount).toBe(1234 + fee);
    expect(payload.shipping).toEqual({ fee: 0, address: shipping.address });
    expect(payload.items).toEqual(fee
      ? [{ title: "2x Produto (frete incluso)", unit_price: 1234 + fee, quantity: 1, tangible: true, external_ref: "product-fixture" }]
      : input.items);
    expect(payload.items.reduce((sum, item) => sum + item.unit_price * item.quantity, 0)).toBe(payload.amount);
    expect(shipping.fee).toBe(fee);
  });
  it("item automático reserva o valor do frete, preservando o total", () => {
    const { items: _items, ...withoutItems } = input;
    const payload = crazypayPayload({ ...withoutItems, amountCents: 2724, shipping: { fee: 1490, address: { street: "Rua teste", street_number: "1", complement: "", zip_code: "01001000", neighborhood: "Centro", city: "São Paulo", state: "SP", country: "BR" } } });
    expect(payload.items).toEqual([{ title: `${input.description} (frete incluso)`, unit_price: 2724, quantity: 1, tangible: true, external_ref: input.orderNumber }]);
    expect(payload.amount).toBe(2724);
  });
  it("preserva nomes e quantidades de um carrinho com produtos diferentes no pedido com frete", () => {
    const items = [
      { title: "Panela", unit_price: 1000, quantity: 2, tangible: true, external_ref: "panela" },
      { title: "Colher", unit_price: 500, quantity: 1, tangible: true, external_ref: "colher" },
    ];
    const payload = crazypayPayload({ ...input, items, amountCents: 3990, shipping: { fee: 1490, address: { street: "Rua teste", street_number: "1", complement: "", zip_code: "01001000", neighborhood: "Centro", city: "São Paulo", state: "SP", country: "BR" } } });
    expect(payload.items).toEqual([{ title: "2x Panela + Colher (frete incluso)", unit_price: 3990, quantity: 1, tangible: true, external_ref: input.orderNumber }]);
    expect(items.map(i => [i.quantity, i.unit_price])).toEqual([[2, 1000], [1, 500]]);
  });
  it.each([-1, 14.9, NaN, Infinity])("frete inválido %s é recusado antes do POST", async (fee) => {
    const fetchMock = vi.fn(); vi.stubGlobal("fetch", fetchMock);
    expect(await crazypay.createPix(config, { ...input, amountCents: 2724, shipping: { fee, address: { street: "Rua teste", street_number: "1", complement: "", zip_code: "01001000", neighborhood: "Centro", city: "São Paulo", state: "SP", country: "BR" } } })).toMatchObject({ ok: false });
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("valor total divergente do produto mais frete não gera cobrança", async () => {
    const fetchMock = vi.fn(); vi.stubGlobal("fetch", fetchMock);
    expect(await crazypay.createPix(config, { ...input, amountCents: 1234, shipping: { fee: 1490, address: { street: "Rua teste", street_number: "1", complement: "", zip_code: "01001000", neighborhood: "Centro", city: "São Paulo", state: "SP", country: "BR" } } })).toMatchObject({ ok: false });
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("POST cria uma vez e interpreta envelope oficial, código, validade e e2_e", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ data: tx, success: true })); vi.stubGlobal("fetch", fetchMock);
    expect(await crazypay.createPix(config, input)).toMatchObject({ ok: true, transaction_id: tx.id, amount_cents: 1234, copy_paste: "000201fixture", e2e: "e2e-fixture", expiration_date: "2027-01-01T00:00:00.000Z" });
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(`${CRAZYPAY_BASE}/v1/payment-transaction/create`, expect.objectContaining({ method: "POST", redirect: "manual", body: JSON.stringify(crazypayPayload(input)) }));
  });
  it.each([302, 429, 500, 502])("HTTP %s após POST é ambíguo e não causa reenvio", async (status) => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status })); vi.stubGlobal("fetch", fetchMock);
    expect(await crazypay.createPix(config, input)).toMatchObject({ ok: false, uncertain: true }); expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it("timeout após POST não repete nem expõe mensagem/segredo", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error("fixture-secret private-pii")); vi.stubGlobal("fetch", fetchMock);
    const result = await crazypay.createPix(config, input); expect(result).toMatchObject({ ok: false, uncertain: true }); expect(JSON.stringify(result)).not.toMatch(/fixture-secret|private-pii/); expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it.each([400, 401, 403, 422])("recusa HTTP %s permite corrigir dados, sem ecoar resposta", async (status) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ error: "fixture-secret" }, { status })));
    const result = await crazypay.createPix(config, input); expect(result).toMatchObject({ ok: false, uncertain: false }); expect(JSON.stringify(result)).not.toContain("fixture-secret");
  });
  it("diagnóstico devolve apenas status e campos/termos fixos, sem texto ou dados do provedor", async () => {
    const body = { message: "CPF inválido: 52998224725 fixture-secret fixture@example.com", errors: { "Items[1].External_Ref": ["campo obrigatório"], "Customer.Document.Number": ["52998224725"], "fixture-secret": ["private"], "52998224725": ["private"] } };
    expect(crazypayDiagnostic(422, body)).toEqual({ http_status: 422, fields: ["customer.document.number", "items[].externalref"], terms: ["item", "external_ref", "customer", "document", "cpf", "obrigatorio", "invalid", "invalido"] });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(body, { status: 422 })));
    const result = await crazypay.createPix(config, input);
    expect(result).toMatchObject({ ok: false, uncertain: false, provider_diagnostic: { http_status: 422, fields: ["customer.document.number", "items[].externalref"] } });
    expect(JSON.stringify(result)).not.toMatch(/52998224725|fixture-secret|fixture@example.com|campo obrigatório/);
  });
  it("criação divergente/malformada fica bloqueada", () => {
    for (const data of [{ ...tx, amount: 1235 }, { ...tx, payment_method: "credit_card" }, { ...tx, pix: {} }, null]) expect(parseCrazypayCreate({ data, success: true }, 1234)).toMatchObject({ ok: false, uncertain: true });
  });
  it("consulta autenticada valida ID e método e interpreta metadata JSON e PAID", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ ...tx, metadata: JSON.stringify(tx.metadata) })); vi.stubGlobal("fetch", fetchMock);
    const result = await crazypay.getStatus(config, tx.id);
    expect(result).toMatchObject({ paid: true, status: "paid", amount_cents: 1234, transaction_id: tx.id, payment_method: "pix", metadata: tx.metadata });
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(`${CRAZYPAY_BASE}/v1/payment-transaction/info/tx-fixture`, expect.objectContaining({ redirect: "manual", headers: expect.objectContaining({ Authorization: `Basic ${btoa("fixture-public:fixture-secret")}` }) }));
    expect(() => parseCrazypayStatus({ ...tx, id: "other" }, tx.id)).toThrow();
    expect(() => parseCrazypayStatus({ ...tx, payment_method: "credit_card" }, tx.id)).toThrow();
    expect(parseCrazypayStatus({ ...tx, status: "UNRECOGNIZED" }, tx.id).paid).toBe(false);
  });
  it.each([
    { amount: 1235 }, { metadata: { ...tx.metadata, store_id: "foreign" } },
    { metadata: { ...tx.metadata, order_id: "foreign" } }, { metadata: { ...tx.metadata, provider: "westpay" } }, { metadata: null },
  ])("valor ou associação divergente nunca atualiza pedido: %j", async (patch) => {
    const db = { from: vi.fn() }; const purchase = vi.fn();
    const result = parseCrazypayStatus({ ...tx, ...patch }, tx.id);
    await expect(confirmCrazypayOrder(db, order, result, purchase)).rejects.toThrow();
    expect(db.from).not.toHaveBeenCalled(); expect(purchase).not.toHaveBeenCalled();
  });
  it("valor fracionário na consulta não é interpretado como centavos", () => {
    expect(() => parseCrazypayStatus({ ...tx, amount: 12.34 }, tx.id)).toThrow();
  });
  it("confirma só a linha associada e dispara tracking apenas depois do update condicional", async () => {
    const result = parseCrazypayStatus(tx, tx.id); const filters: Record<string, unknown> = {}; let saved: unknown;
    const q = { update: (patch: unknown) => { saved = patch; return q; }, eq: (key: string, value: unknown) => { filters[key] = value; return q; }, select: vi.fn().mockResolvedValue({ data: [{ id: orderId }], error: null }) };
    const db = { from: vi.fn(() => q) }; const purchase = vi.fn();
    expect(await confirmCrazypayOrder(db, order, result, purchase)).toBe(true);
    expect(filters).toEqual({ id: orderId, store_id: storeId, transaction_id: tx.id, payment_provider: "crazypay", payment_method: "pix", total: 12.34, status: "aguardando_pagamento" });
    expect(saved).toMatchObject({ status: "pago", payment: { custom: "preserve", status: "pago" } }); expect(purchase).toHaveBeenCalledExactlyOnceWith(orderId);
    q.select.mockResolvedValueOnce({ data: [], error: null }); purchase.mockClear();
    expect(await confirmCrazypayOrder(db, order, result, purchase)).toBe(false); expect(purchase).not.toHaveBeenCalled();
  });
  it("gateway ou método persistido diferente não confirma, nem pedido cancelado", async () => {
    const result = parseCrazypayStatus(tx, tx.id); const db = { from: vi.fn() }; const purchase = vi.fn();
    expect(crazypayMatchesOrder(result, { ...order, payment_provider: "freepay" })).toBe(false);
    expect(crazypayMatchesOrder(result, { ...order, payment_method: "card" })).toBe(false);
    expect(crazypayMatchesOrder(result, { ...order, transaction_id: "other" })).toBe(false);
    expect(crazypayMatchesOrder(result, { ...order, total_amount_cents: 1111 })).toBe(false);
    expect(await confirmCrazypayOrder(db, { ...order, status: "cancelado" }, result, purchase)).toBe(false); expect(db.from).not.toHaveBeenCalled();
  });
});

describe("CrazyPay catálogo e ativação", () => {
  it("catálogo central oferece CrazyPay em Pix, não cartão, mantendo FreePay/Wappi", () => {
    expect(filterGateways("pix", "crazypay")).toEqual([{ id: "crazypay", name: "CrazyPay", method: "pix", implemented: true }]);
    expect(filterGateways("card", "crazypay")).toEqual([]); expect(gatewayMethods("crazypay")).toEqual(["pix"]);
    expect(gatewayMethods("freepay")).toEqual(["pix"]); expect(gatewayMethods("wappi")).toEqual(["pix", "card"]); expect(getProvider("crazypay")).toBe(crazypay);
  });
  it("as duas chaves são privadas e não voltam ao navegador", () => {
    expect(providerSpec("crazypay").fields.map(f => [f.key, f.secret, f.required])).toEqual([["public_key", true, true], ["secret_key", true, true]]);
    const dto = gatewaySettingsDto({ provider: "crazypay", environment: "production", public_data: {}, secret_data: config.secrets }); expect(dto.public_data).toEqual({}); expect(JSON.stringify(dto)).not.toContain("fixture-");
  });
  it("ativação exige teste recente da versão atual e as duas chaves, sem ativar cartão", () => {
    const now = Date.now(); const row = { provider: "crazypay", environment: "production", public_data: {}, secret_data: config.secrets, configuration_version: 2 };
    const ok = { ok: true, configuration_version: 2, checked_at: new Date(now).toISOString(), reason: null };
    expect(gatewayActivationBlock(row, null, now)).not.toBeNull(); expect(gatewayActivationBlock(row, ok, now)).toBeNull();
    expect(gatewayActivationBlock(row, { ...ok, configuration_version: 1 }, now)).not.toBeNull();
    expect(gatewayActivationBlock(row, { ...ok, checked_at: new Date(now - 86400000).toISOString() }, now)).not.toBeNull();
    for (const key of ["public_key", "secret_key"]) expect(gatewayActivationBlock({ ...row, secret_data: { ...config.secrets, [key]: "" } }, ok, now)).not.toBeNull();
    expect(gatewayActivationBlock(row, ok, now, "card")).not.toBeNull();
  });
});
