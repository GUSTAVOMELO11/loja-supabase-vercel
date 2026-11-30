// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { createHmac } from "node:crypto";
import {
  LARANJINHA_BASE,
  laranjinha,
  laranjinhaPayload,
  parseLaranjinhaCreate,
  parseLaranjinhaStatus,
  verifyLaranjinhaSignature,
} from "./laranjinha.server";
import { getProvider } from "./providers.server";
import { filterGateways } from "./management";
import { gatewayMethods, gatewayActivationBlock } from "./activation";
import { gatewaySettingsDto } from "./gateway-settings";
import type { GatewayConfig } from "./providers.server";

const storeId = "eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8";
const orderId = "b34b25ab-ade5-4fb6-9b37-e815d76069a8";
const config: GatewayConfig = {
  provider: "laranjinha",
  environment: "production",
  secrets: { api_key: "sk_live_fixture_only", webhook_secret: "webhook-fixture-only" },
  publicData: {},
};
const input = {
  orderNumber: "TEST-1234",
  amount: 131,
  amountCents: 13100,
  description: "Pedido TEST-1234",
  customer: { name: "Ana Silva", email: "ana@example.com", document: "529.982.247-25" },
  metadata: { order_id: orderId, store_id: storeId },
};
const response = () => ({
  ok: true,
  charge: {
    id: "charge-123",
    status: "pending",
    amount_cents: 13100,
    qr_code: "000201fixture",
    qr_code_image: "data:image/png;base64,AAAA",
    expires_at: new Date(Date.now() + 90_000).toISOString(),
    metadata: input.metadata,
  },
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Laranjinha Pix", () => {
  it("fica visível só em Pix, mantém os adaptadores existentes e exige ambos os segredos", () => {
    expect(getProvider("laranjinha")).toBe(laranjinha);
    expect(getProvider("freepay")?.id).toBe("freepay");
    expect(filterGateways("pix", "laranjinha")).toEqual([
      expect.objectContaining({ id: "laranjinha", implemented: true }),
    ]);
    expect(filterGateways("card", "laranjinha")).toEqual([]);
    expect(gatewayMethods("laranjinha")).toEqual(["pix"]);
    const row = {
      provider: "laranjinha",
      environment: "production",
      public_data: {},
      secret_data: config.secrets,
      configuration_version: 1,
    };
    const dto = gatewaySettingsDto(row);
    expect(JSON.stringify(dto)).not.toContain(config.secrets["api_key"]);
    expect(JSON.stringify(dto)).not.toContain(config.secrets["webhook_secret"]);
    expect(gatewayActivationBlock(row, null)).toContain("Teste a conexão");
    expect(
      gatewayActivationBlock({ ...row, secret_data: { api_key: "sk_live_fixture" } }, null),
    ).toContain("Segredo do webhook");
  });

  it("envia centavos, CPF e referências do servidor; nunca envia configuração de saque ou URL alternativa", () => {
    expect(laranjinhaPayload(input)).toEqual({
      amount_cents: 13100,
      description: input.description,
      payer: { name: "Ana Silva", email: "ana@example.com", document: "52998224725" },
      metadata: input.metadata,
    });
    for (const amountCents of [99, 10_000_001, 13100.1, NaN])
      expect(() => laranjinhaPayload({ ...input, amountCents })).toThrow();
    expect(() =>
      laranjinhaPayload({ ...input, customer: { ...input.customer, document: "11111111111" } }),
    ).toThrow("CPF");
    expect(() => laranjinhaPayload({ ...input, metadata: {} })).toThrow("referência");
  });

  it("testa somente GET /me e não devolve dados da conta", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ ok: true, account_id: "account-fixture", mode: "live" })),
      );
    vi.stubGlobal("fetch", fetcher);
    expect(await laranjinha.testConnection(config)).toEqual({ ok: true });
    expect(fetcher).toHaveBeenCalledExactlyOnceWith(
      `${LARANJINHA_BASE}/me`,
      expect.objectContaining({
        headers: expect.objectContaining({ "X-API-Key": "sk_live_fixture_only" }),
      }),
    );
    expect(fetcher.mock.calls[0]?.[1]?.method).toBeUndefined();
    expect(fetcher.mock.calls[0]?.[1]?.redirect).toBe("manual");
  });

  it("chave pública e erros de autenticação não criam cobranças nem expõem resposta/segredo", async () => {
    const fetcher = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ error: "invalid_api_key", secret: "must-not-echo" }), {
        status: 401,
      }),
    );
    vi.stubGlobal("fetch", fetcher);
    expect(
      (await laranjinha.createPix({ ...config, secrets: { api_key: "pk_live_fixture" } }, input))
        .ok,
    ).toBe(false);
    expect(fetcher).not.toHaveBeenCalled();
    const result = await laranjinha.testConnection(config);
    expect(result.ok).toBe(false);
    expect(JSON.stringify(result)).not.toContain("must-not-echo");
  });

  it("recusa chave pública antes de enviar o teste e distingue erro de rede de credencial inválida", async () => {
    const fetcher = vi.fn().mockRejectedValue(new TypeError("credential-must-not-echo"));
    vi.stubGlobal("fetch", fetcher);
    expect(
      await laranjinha.testConnection({ ...config, secrets: { api_key: "pk_live_fixture" } }),
    ).toMatchObject({ ok: false, error: expect.stringContaining("chave secreta") });
    expect(fetcher).not.toHaveBeenCalled();
    const failed = await laranjinha.testConnection(config);
    expect(failed).toMatchObject({ ok: false, error: expect.stringContaining("servidor da loja") });
    expect(JSON.stringify(failed)).not.toContain("credential-must-not-echo");
    fetcher.mockRejectedValue(new DOMException("credential-must-not-echo", "TimeoutError"));
    expect(await laranjinha.testConnection(config)).toMatchObject({
      ok: false,
      error: expect.stringContaining("demorou para responder"),
    });
  });

  it("não segue redirecionamento no teste, na criação nem na consulta, preservando a chave no host correto", async () => {
    const fetcher = vi
      .fn()
      .mockImplementation(
        async () =>
          new Response("", { status: 302, headers: { Location: "https://other.example/collect" } }),
      );
    vi.stubGlobal("fetch", fetcher);
    expect(await laranjinha.testConnection(config)).toMatchObject({
      ok: false,
      error: expect.stringContaining("redirecionamento"),
    });
    expect(await laranjinha.createPix(config, input)).toMatchObject({ ok: false, uncertain: true });
    await expect(laranjinha.getStatus(config, "charge-fixture")).rejects.toThrow("indisponível");
    expect(fetcher).toHaveBeenCalledTimes(3);
    for (const [url, options] of fetcher.mock.calls) {
      expect(url).toMatch(new RegExp(`^${LARANJINHA_BASE}`));
      expect(options.redirect).toBe("manual");
    }
  });

  it("cria uma única vez no endpoint documentado e preserva validade inferior a dois minutos", async () => {
    const body = response();
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status: 201 }));
    vi.stubGlobal("fetch", fetcher);
    const result = await laranjinha.createPix(config, input);
    expect(result).toMatchObject({
      ok: true,
      copy_paste: body.charge.qr_code,
      qr_code: body.charge.qr_code_image,
      expiration_date: body.charge.expires_at,
      amount_cents: 13100,
    });
    expect(fetcher).toHaveBeenCalledTimes(1);
    const [url, options] = fetcher.mock.calls[0]!;
    expect(url).toBe(`${LARANJINHA_BASE}/charges`);
    expect(options.method).toBe("POST");
    expect(options.redirect).toBe("manual");
    expect(options.headers["Idempotency-Key"]).toBeUndefined();
    expect(JSON.parse(options.body)).toEqual(laranjinhaPayload(input));
  });

  it.each(["network", "502", "invalid-body"])(
    "resposta incerta %s nunca repete o POST",
    async (failure) => {
      const fetcher = vi.fn();
      if (failure === "network") fetcher.mockRejectedValue(new Error("sk_live_do-not-echo"));
      else
        fetcher.mockResolvedValue(
          new Response(failure === "502" ? "unavailable" : "{}", {
            status: failure === "502" ? 502 : 201,
          }),
        );
      vi.stubGlobal("fetch", fetcher);
      const result = await laranjinha.createPix(config, input);
      expect(result).toMatchObject({ ok: false, uncertain: true });
      expect(JSON.stringify(result)).not.toContain("sk_live_");
      expect(fetcher).toHaveBeenCalledTimes(1);
    },
  );

  it("recusa valores/IDs divergentes e interpreta apenas paid como pago", async () => {
    const body = response();
    expect(
      await parseLaranjinhaCreate(
        { ...body, charge: { ...body.charge, amount_cents: 200 } },
        13100,
      ),
    ).toMatchObject({ ok: false, uncertain: true });
    expect(() => parseLaranjinhaStatus(body, "another-charge")).toThrow();
    for (const status of ["pending", "expired", "failed", "paid"]) {
      expect(
        parseLaranjinhaStatus({ ...body, charge: { ...body.charge, status } }, body.charge.id).paid,
      ).toBe(status === "paid");
    }
    expect(() =>
      parseLaranjinhaStatus(
        { ok: true, charge: { ...body.charge, amount_cents: undefined } },
        body.charge.id,
      ),
    ).toThrow();
  });

  it("valida HMAC bruto, ambos os timestamps, tolerância, assinatura obrigatória e adulteração", () => {
    const raw = '{ "event": "sale.paid", "acentuação": "ação" }';
    const timestamp = String(Math.floor(Date.now() / 1000));
    const sign = (ts: string, value = raw) =>
      `t=${ts},v1=${createHmac("sha256", "secret-fixture").update(`${ts}.${value}`).digest("hex")}`;
    expect(verifyLaranjinhaSignature(raw, sign(timestamp), timestamp, "secret-fixture")).toBe(true);
    expect(
      verifyLaranjinhaSignature(
        JSON.stringify(JSON.parse(raw)),
        sign(timestamp),
        timestamp,
        "secret-fixture",
      ),
    ).toBe(false);
    expect(
      verifyLaranjinhaSignature(
        raw,
        sign(timestamp),
        String(Number(timestamp) + 1),
        "secret-fixture",
      ),
    ).toBe(false);
    expect(verifyLaranjinhaSignature(raw, null, timestamp, "secret-fixture")).toBe(false);
    expect(verifyLaranjinhaSignature(raw, sign(timestamp), timestamp, "")).toBe(false);
    for (const skew of [-301, 301]) {
      const stale = String(Number(timestamp) + skew);
      expect(verifyLaranjinhaSignature(raw, sign(stale), stale, "secret-fixture")).toBe(false);
    }
  });
});
