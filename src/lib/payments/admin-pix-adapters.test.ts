import { afterEach, describe, expect, it, vi } from "vitest";
import { PAYMENT_PROVIDERS } from "./catalog";
import { getProvider, type GatewayConfig } from "./providers.server";
import { gatewayRequest, type GatewayDiagnosticEvent } from "./gateway-request.server";
import { pixTestChargeInput, pixTestChargeResult } from "./pix-test.server";
import { pixTestProfileSchema } from "./pix-test";

const store = "00000000-0000-4000-8000-000000000001";
const id = "00000000-0000-4000-8000-000000000002";
const profile = pixTestProfileSchema.parse({
  customer: {
    name: "Cliente Teste",
    email: "cliente@example.com",
    document: "52998224725",
    phone: "11999999999",
  },
  address: {
    street: "Rua de Teste",
    street_number: "10",
    neighborhood: "Centro",
    city: "São Paulo",
    state: "SP",
    zip_code: "01001000",
  },
  amount_cents: 2000,
  shipping_cents: 500,
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Administrative Pix uses the same configured adapters", () => {
  it.each(PAYMENT_PROVIDERS.filter((p) => p.id !== "none" && p.supportsPix).map((p) => p.id))(
    "%s exposes the real HTTP refusal only through its per-request observer",
    async (provider) => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      vi.spyOn(console, "info").mockImplementation(() => {});
      vi.spyOn(console, "warn").mockImplementation(() => {});
      const events: GatewayDiagnosticEvent[] = [];
      const fetcher = vi
        .fn()
        .mockImplementation(
          async () =>
            new Response(
              JSON.stringify({
                message: "Empresa não habilitada para Pix",
                errors: { "customer.document": ["Documento recusado"] },
              }),
              { status: 400 },
            ),
        );
      vi.stubGlobal("fetch", fetcher);
      const config: GatewayConfig = {
        provider,
        environment: "production",
        secrets: {
          public_key: "fixture-public",
          secret_key: "fixture-secret",
          api_key: "sk_live_fixture",
          access_token: "fixture-access",
        },
        publicData: { public_key: "fixture-public" },
        observe: (event) => events.push(event),
      };
      const result = await getProvider(provider)!.createPix(
        config,
        pixTestChargeInput(
          store,
          id,
          provider,
          { ...profile, shipping_cents: 0 },
          "https://store.example/checkout-v1",
        ),
      );
      expect(result.ok).toBe(false);
      expect(fetcher).toHaveBeenCalled();
      expect(events).toContainEqual({
        stage: "response",
        http_status: 400,
        body: expect.objectContaining({ message: "Empresa não habilitada para Pix" }),
      });
      for (const call of fetcher.mock.calls) expect(call[1].redirect).toBe("manual");
    },
  );
  it("does not read or modify the original checkout response when no observer exists", async () => {
    const response = new Response('{"id":"existing"}', { status: 201 });
    const clone = vi.spyOn(response, "clone");
    const fetcher = vi.fn().mockResolvedValue(response);
    vi.stubGlobal("fetch", fetcher);
    const init = { method: "POST", body: "{}" };
    const result = await gatewayRequest(
      { provider: "invictuspay", environment: "production", secrets: {}, publicData: {} },
      "https://example.com",
      init,
    );
    expect(result).toBe(response);
    expect(clone).not.toHaveBeenCalled();
    expect(fetcher).toHaveBeenCalledExactlyOnceWith("https://example.com", init);
  });
  it("preserves a successful response body and reports a 2xx refusal body", async () => {
    const observer = vi.fn();
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          new Response('{"success":false,"message":"Pix não habilitado"}', { status: 200 }),
        ),
    );
    const result = await gatewayRequest(
      {
        provider: "invictuspay",
        environment: "production",
        secrets: {},
        publicData: {},
        observe: observer,
      },
      "https://example.com",
      { method: "POST" },
    );
    expect(await result.json()).toEqual({ success: false, message: "Pix não habilitado" });
    expect(observer).toHaveBeenLastCalledWith({
      stage: "response",
      http_status: 200,
      body: { success: false, message: "Pix não habilitado" },
    });
  });
  it("builds one total including shipping, with its own private test reference", () => {
    const input = pixTestChargeInput(
      store,
      id,
      "invictuspay",
      profile,
      "https://store.example/checkout-v1",
    );
    expect(input.amountCents).toBe(2000);
    expect(input.items![0]!.unit_price + input.shipping!.fee).toBe(2000);
    expect(input.orderNumber).toBe(`TESTE-PIX-${id}`);
    expect(input.metadata).toMatchObject({
      store_id: store,
      order_id: id,
      administrative_test: "true",
    });
    expect(input.checkoutUrl).toBe("https://store.example/checkout-v1");
  });
  it("does not display a code for a divergent amount or unsafe remote QR", async () => {
    expect(
      await pixTestChargeResult(
        {
          ok: true,
          transaction_id: "tx",
          amount_cents: 999,
          copy_paste: "000201test",
          qr_code: null,
          expires_in: 1800,
        },
        2000,
      ),
    ).toHaveProperty("error");
    expect(
      await pixTestChargeResult(
        {
          ok: true,
          transaction_id: "tx",
          copy_paste: null,
          qr_code: "https://remote.example/track",
          expires_in: 1800,
        },
        2000,
      ),
    ).toHaveProperty("error");
  });
  it("starts a fresh pending code at 30 minutes and respects a shorter native deadline", async () => {
    const now = Date.parse("2026-11-23T12:00:00Z");
    const charge = {
      ok: true as const,
      transaction_id: "tx",
      copy_paste: "00020101021226820014br.gov.bcb.pix/FIXTURE",
      qr_code: null,
      expires_in: 1800,
      provider_status: "pending",
      expiration_date: "2026-11-23T11:59:59Z",
    };
    expect((await pixTestChargeResult(charge, 2000, now)).expires_at).toBe(
      "2026-11-23T12:30:00.000Z",
    );
    expect(
      (await pixTestChargeResult({ ...charge, expiration_date: "2026-11-23T12:05:00Z" }, 2000, now))
        .expires_at,
    ).toBe("2026-11-23T12:05:00.000Z");
  });
});
