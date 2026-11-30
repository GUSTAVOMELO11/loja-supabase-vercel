import { beforeEach, describe, expect, it, vi } from "vitest";
import { CART_PRODUCT_COLUMNS, checkoutStoreSettings } from "./cart-product-fields";

const state = vi.hoisted(() => ({ rows: [] as Record<string, unknown>[], selects: [] as string[], filters: [] as [string, unknown][], error: null as null | { message: string } }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  const b = { inputValidator: () => b, handler: (h: unknown) => h };
  return b;
} }));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({ from: () => {
  const result = () => ({ data: state.rows, error: state.error });
  const q = {
    select: (columns: string) => { state.selects.push(columns); return q; },
    eq: (column: string, value: unknown) => { state.filters.push([column, value]); return q; },
    in: (column: string, value: unknown) => { state.filters.push([column, value]); return q; },
    maybeSingle: async () => ({ data: state.rows[0] ?? null, error: state.error }),
    then: (resolve: (value: unknown) => unknown) => resolve(result()),
  };
  return q;
} }) }));

import { EMPTY_STORE, getCartProducts, getCheckoutProduct } from "./store.functions";
type Handler = (args: { data: unknown }) => Promise<unknown>;
beforeEach(() => {
  state.selects = []; state.filters = []; state.error = null;
  state.rows = [{ id: "p1", slug: "petit", active: true, title: "Petit", price: "146", previous_price: "280", stock: 4, rating: "4.9", media: [{ type: "image", url: "photo.webp" }], variants: [], variant_combos: [{ key: "black|220", price: 150, stock: 2 }], shipping: { free: true }, sections: { pix_discount_percent: 5 }, catalog: { groups: [] } }];
});
describe("Lightweight purchase reads", () => {
  it("omits editorial store pages without changing checkout configuration or source", () => {
    const store = { ...EMPTY_STORE, id: "store-a", home: { product_pages: {}, shipping: { price_cents: 0 }, discounts: { pix_global: { enabled: true, percent: 5 } } }, pages: [] };
    const result = checkoutStoreSettings(store);
    expect(result.id).toBe("store-a");
    expect(result.home).toEqual({ shipping: { price_cents: 0 }, discounts: { pix_global: { enabled: true, percent: 5 } } });
    expect(result).not.toHaveProperty("pages");
    expect(result.checkout).toEqual(store.checkout);
    expect(store.home).toHaveProperty("product_pages");
    expect(store).toHaveProperty("pages");
  });
  it("excludes editorial payloads at the database projection", () => {
    const fields = CART_PRODUCT_COLUMNS.split(", ");
    for (const field of ["description", "reviews", "creator_videos", "specs"]) expect(fields).not.toContain(field);
    for (const field of ["price", "previous_price", "stock", "variants", "variant_combos", "sections", "catalog", "media", "shipping"]) expect(fields).toContain(field);
  });
  it("preserves purchase values and active product lookup", async () => {
    const product = await (getCheckoutProduct as unknown as Handler)({ data: { slug: "petit" } });
    expect(product).toMatchObject({ price: 146, previous_price: 280, stock: 4, sections: { pix_discount_percent: 5 }, variant_combos: [{ key: "black|220", price: 150, stock: 2 }] });
    expect(state.selects).toEqual([CART_PRODUCT_COLUMNS]);
    expect(state.filters).toEqual([["slug", "petit"], ["active", true]]);
  });
  it("keeps cart reads scoped to the owning store and deduplicates slugs", async () => {
    await (getCartProducts as unknown as Handler)({ data: { store_id: "store-a", slugs: ["petit", "petit"] } });
    expect(state.filters).toEqual([["store_id", "store-a"], ["active", true], ["slug", ["petit"]]]);
    expect(state.selects).toEqual([CART_PRODUCT_COLUMNS]);
  });
  it("does not substitute a default product when the slug is absent", async () => {
    state.rows = [];
    expect(await (getCheckoutProduct as unknown as Handler)({ data: { slug: "missing" } })).toBeNull();
  });
  it("fails closed on a purchase read error", async () => {
    state.error = { message: "unavailable" };
    await expect((getCheckoutProduct as unknown as Handler)({ data: { slug: "petit" } })).rejects.toThrow("Não foi possível");
    await expect((getCartProducts as unknown as Handler)({ data: { store_id: "store-a", slugs: ["petit"] } })).rejects.toThrow("Não foi possível");
  });
});