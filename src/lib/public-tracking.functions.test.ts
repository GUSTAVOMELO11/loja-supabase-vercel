import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ meta: vi.fn(), utmify: vi.fn() }));
vi.mock("./meta.server", () => ({ loadMetaSettings: mocks.meta }));
vi.mock("./utmify.server", () => ({ loadUtmifySettings: mocks.utmify }));
vi.mock("@/lib/admin-auth-middleware", () => { throw new Error("Public tracking reads must not import the administrative session client."); });
vi.mock("@tanstack/react-start", () => ({
  createServerFn: ({ method }: { method: string }) => ({
    inputValidator: (parse: (data: unknown) => unknown) => ({
      handler: (handler: (args: { data: unknown }) => unknown) => Object.assign(
        (args: { data: unknown }) => handler({ data: parse(args.data) }), { method },
      ),
    }),
  }),
}));

import { getStorePixel, getStoreUtmifyScripts } from "./public-tracking.functions";
const storeId = "55c8c869-b2dd-4320-b9c7-89640f5ff8e1";
beforeEach(() => { vi.clearAllMocks(); });

describe("public tracking configuration", () => {
  it("keeps both endpoints read-only and requires an explicit valid store", () => {
    for (const fn of [getStorePixel, getStoreUtmifyScripts]) {
      expect((fn as unknown as { method: string }).method).toBe("GET");
      expect(() => fn({ data: { store_id: "not-a-store" } })).toThrow();
      expect(() => fn({ data: {} as { store_id: string } })).toThrow();
    }
    expect(mocks.meta).not.toHaveBeenCalled();
    expect(mocks.utmify).not.toHaveBeenCalled();
  });
  it("returns only the active current-store Meta fields, excluding credentials", async () => {
    mocks.meta.mockResolvedValue({ enabled: true, pixel_id: "123456789012345", track_pending: false, capi_token: "private-server-token" });
    expect(await getStorePixel({ data: { store_id: storeId } })).toEqual({ pixel_id: "123456789012345", track_pending: false });
    expect(mocks.meta).toHaveBeenCalledExactlyOnceWith(storeId);
  });
  it.each([null, { enabled: false, pixel_id: "123456789012345" }, { enabled: true, pixel_id: null }])("does not activate an unavailable or disabled Meta configuration (%#)", async row => {
    mocks.meta.mockResolvedValue(row);
    expect(await getStorePixel({ data: { store_id: storeId } })).toBeNull();
  });
  it("preserves each enabled UTMify pixel without exposing dashboard tokens", async () => {
    mocks.utmify.mockResolvedValue({
      utm_script_enabled: true, utm_script_src: "https://cdn.utmify.com.br/scripts/utms/latest.js",
      pixel_enabled: true, pixel_script_src: "https://cdn.utmify.com.br/scripts/pixel/pixel.js", pixel_id: "primary",
      api_token: "private-primary-token", dashboard_tokens: { extra: "private-extra-token" },
      extra_pixels: [
        { enabled: true, pixel_id: "extra", script_src: "https://cdn.utmify.com.br/scripts/pixel/pixel.js", api_token: "private-token" },
        { enabled: false, pixel_id: "disabled", script_src: "https://cdn.utmify.com.br/scripts/pixel/pixel.js" },
        { enabled: true, pixel_id: "incomplete", script_src: "" },
      ],
    });
    expect(await getStoreUtmifyScripts({ data: { store_id: storeId } })).toEqual({
      utm_script_src: "https://cdn.utmify.com.br/scripts/utms/latest.js", pixel_script_src: "https://cdn.utmify.com.br/scripts/pixel/pixel.js", pixel_id: "primary",
      extra_pixels: [{ pixel_id: "extra", script_src: "https://cdn.utmify.com.br/scripts/pixel/pixel.js" }],
    });
    expect(mocks.utmify).toHaveBeenCalledExactlyOnceWith(storeId, false);
  });
  it("preserves disabled scripts and a missing UTMify configuration", async () => {
    mocks.utmify.mockResolvedValueOnce({ utm_script_enabled: false, utm_script_src: "stored", pixel_enabled: false, pixel_script_src: "stored", pixel_id: "stored" }).mockResolvedValueOnce(null);
    expect(await getStoreUtmifyScripts({ data: { store_id: storeId } })).toEqual({ utm_script_src: null, pixel_script_src: null, pixel_id: null, extra_pixels: [] });
    expect(await getStoreUtmifyScripts({ data: { store_id: storeId } })).toBeNull();
  });
});
