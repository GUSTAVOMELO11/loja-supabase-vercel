import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ attach: vi.fn() }));
vi.mock("@/integrations/supabase/auth-attacher", () => ({ attachSupabaseAuth: { options: { client: mocks.attach } } }));
vi.mock("./public-tracking.functions", () => ({ getStorePixel: { serverFnMeta: { id: "pixel" } }, getStoreUtmifyScripts: { serverFnMeta: { id: "utmify" } } }));
vi.mock("./store.functions", () => Object.fromEntries(["getCartProducts", "getCheckoutProduct", "getFeaturedProduct", "getMoreReviews", "getProductBySlug", "getStoreSettings", "listActiveProducts", "listHomeReviewSources"].map(name => [name, { serverFnMeta: { id: name } }])));
import { attachStorefrontAuth } from "./storefront-auth-middleware";

const execute = attachStorefrontAuth.options.client!;
const context = (id: string, method: "GET" | "POST" = "GET") => ({ method, serverFnMeta: { id }, next: vi.fn().mockResolvedValue({ result: "ok" }), data: undefined, context: undefined, sendContext: undefined, signal: new AbortController().signal, filename: "test" });
beforeEach(() => { vi.clearAllMocks(); mocks.attach.mockImplementation(options => options.next({ headers: { Authorization: "Bearer existing-session" } })); });

describe("global client authentication boundary", () => {
  it.each(["pixel", "utmify", "getCartProducts", "getCheckoutProduct", "getFeaturedProduct", "getMoreReviews", "getProductBySlug", "getStoreSettings", "listActiveProducts", "listHomeReviewSources"])("keeps the explicitly anonymous GET %s independent of the login client", async id => {
    const options = context(id);
    await execute(options);
    expect(options.next).toHaveBeenCalledExactlyOnceWith();
    expect(mocks.attach).not.toHaveBeenCalled();
  });
  it.each(["admin-read", "admin-write", "getOrder", "createOrder", "createPixCharge", "payOrderWithCard", "unknown-function"])("delegates %s to the existing generated authentication callback", async id => {
    const options = context(id);
    await execute(options);
    expect(mocks.attach).toHaveBeenCalledExactlyOnceWith(options);
    expect(options.next).toHaveBeenCalledExactlyOnceWith({ headers: { Authorization: "Bearer existing-session" } });
  });
  it("does not exempt a mutation even if its metadata uses a public-read ID", async () => {
    const options = context("getStoreSettings", "POST");
    await execute(options);
    expect(mocks.attach).toHaveBeenCalledExactlyOnceWith(options);
  });
  it("preserves authentication errors without invoking the server request", async () => {
    const error = new Error("session unavailable");
    mocks.attach.mockRejectedValue(error);
    const options = context("admin-read");
    await expect(execute(options)).rejects.toBe(error);
    expect(options.next).not.toHaveBeenCalled();
  });
});
