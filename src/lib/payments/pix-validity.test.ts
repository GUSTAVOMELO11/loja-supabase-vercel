import { afterEach, describe, expect, it, vi } from "vitest";
import { getProvider, type GatewayConfig, type PixChargeInput } from "./providers.server";

const code = "00020101021226820014br.gov.bcb.pix/EXEMPLO-DE-CODIGO-COMPLETO";
const input: PixChargeInput = {
  orderNumber: "TEST-PIX-30",
  amount: 10,
  amountCents: 1000,
  description: "Produto de teste",
  customer: {
    name: "Cliente Teste",
    email: "cliente@example.com",
    document: "52998224725",
    phone: "11999999999",
  },
};
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("native configurable Pix expiry", () => {
  it.each(["pinpay", "invictuspay", "mercadopago"] as const)(
    "requests 30 minutes from %s through its supported field",
    async (provider) => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date("2026-11-21T12:00:00Z"));
      const request = vi
        .fn()
        .mockResolvedValue(
          new Response(
            JSON.stringify({
              id: "tx-test",
              status: "pending",
              amount: 1000,
              pix: { qr_code: code },
              point_of_interaction: { transaction_data: { qr_code: code } },
            }),
            { status: 201 },
          ),
        );
      vi.stubGlobal("fetch", request);
      const config: GatewayConfig = {
        provider,
        environment: "sandbox",
        secrets: { secret_key: "test-key", api_key: "test-key", access_token: "test-key" },
        publicData: {},
      };
      const result = await getProvider(provider)!.createPix(config, input);
      expect(result).toMatchObject({ ok: true, expires_in: 1800, copy_paste: code });
      expect(request).toHaveBeenCalledTimes(1);
      const body = JSON.parse(request.mock.calls[0]![1].body);
      if (provider === "pinpay") expect(body.expires_in).toBe(1800);
      if (provider === "invictuspay") expect(body.pix.expirationInSeconds).toBe(1800);
      if (provider === "mercadopago")
        expect(body.date_of_expiration).toBe("2026-11-21T12:30:00.000Z");
    },
  );
});
