import { describe, expect, it } from "vitest";
import { newPixWindow, parseGatewayDate, PIX_VALIDITY_SECONDS } from "./pix-time";

describe("new Pix payment window", () => {
  const now = Date.parse("2026-11-21T12:00:00Z");
  it("gives new codes 30 minutes when the bank permits it or omits its deadline", () => {
    expect(PIX_VALIDITY_SECONDS).toBe(1800);
    for (const charge of [
      {},
      { expires_in: 3600 },
      { expiration_date: "2026-11-22T12:00:00Z" },
      { expiration_date: "0001-01-01T00:00:00Z", expires_in: 0 },
    ])
      expect(newPixWindow(charge, now)).toEqual({
        expires_in: 1800,
        expiration_date: "2026-11-21T12:30:00.000Z",
      });
  });
  it("never advertises more time than a bank's actual shorter validity", () => {
    expect(newPixWindow({ expires_in: 1200 }, now)).toEqual({
      expires_in: 1200,
      expiration_date: "2026-11-21T12:20:00.000Z",
    });
    expect(newPixWindow({ expiration_date: "2026-11-21T09:01:00-03:00" }, now)).toEqual({
      expires_in: 60,
      expiration_date: "2026-11-21T12:01:00.000Z",
    });
  });
  it("uses a positive pending TTL when a newly created code contains a stale date", () => {
    for (const expiration_date of ["2026-11-21T11:59:59Z", "2026-11-21T09:00:00-03:00"]) {
      expect(newPixWindow({ provider_status: "PENDING", expires_in: 86400, expiration_date }, now)).toEqual({
        expires_in: 1800,
        expiration_date: "2026-11-21T12:30:00.000Z",
      });
      expect(newPixWindow({ provider_status: "pending", expires_in: 1200, expiration_date }, now).expires_in).toBe(1200);
    }
  });
  it("respects the earlier of the provider's positive TTL and future date", () => {
    expect(newPixWindow({ provider_status: "pending", expires_in: 600, expiration_date: "2026-11-21T12:20:00Z" }, now).expires_in).toBe(600);
    expect(newPixWindow({ provider_status: "expired", expires_in: 86400, expiration_date: "2026-11-21T11:59:59Z" }, now).expires_in).toBe(0);
    expect(newPixWindow({ provider_status: "pending", expires_in: 0, expiration_date: "2026-11-21T11:59:59Z" }, now).expires_in).toBe(0);
  });
  it.each([{ provider_status: "EXPIRED" }, { expiration_date: "2026-11-21T11:59:59Z" }])(
    "does not revive an already expired code: %j",
    (charge) => {
      expect(newPixWindow(charge, now).expires_in).toBe(0);
    },
  );
});

describe("parseGatewayDate", () => {
  it("data sem fuso é horário de Brasília", () => {
    expect(parseGatewayDate("2026-10-12T14:15:00")).toBe(Date.parse("2026-10-12T17:15:00Z"));
  });
  it("respeita fuso explícito", () => {
    expect(parseGatewayDate("2026-10-12T14:15:00Z")).toBe(Date.parse("2026-10-12T14:15:00Z"));
  });
  it("Unix em segundos vira milissegundos", () => {
    expect(parseGatewayDate(1760000000)).toBe(1760000000000);
  });
});
