import { describe, expect, it } from "vitest";
import { cartPixDiscountCents } from "./cart-pricing";
import { orderExtrasCents, orderItemsTitle, orderProductLines } from "./order-extras";
const methods = {
  pix: { enabled: true, discount_enabled: true, discount_type: "percent", discount_value: 5 },
};
describe("totais de várias linhas em centavos", () => {
  it("rounds a shared percentage once, so 294.90 with 5% becomes 280.15", () => {
    expect(
      cartPixDiscountCents([{ subtotalCents: 13790 }, { subtotalCents: 15700 }], methods, {}),
    ).toBe(1475);
  });
  it("preserves per-product precedence, including explicitly zero", () => {
    expect(
      cartPixDiscountCents(
        [
          { subtotalCents: 10000, sections: { pix_discount_percent: 0 } },
          { subtotalCents: 20000, sections: { pix_discount_percent: 10 } },
        ],
        methods,
        { discounts: { pix_global: { enabled: true, percent: 8 } } },
      ),
    ).toBe(2000);
  });
  it("applies a fixed store discount once across the basket", () => {
    expect(
      cartPixDiscountCents(
        [{ subtotalCents: 13790 }, { subtotalCents: 15700 }],
        {
          pix: {
            enabled: true,
            discount_enabled: true,
            discount_type: "fixed",
            discount_value: 10,
          },
        },
        {},
      ),
    ).toBe(1000);
  });
  it("allocates a coupon without losing cents and charges shipping once", () => {
    expect(
      cartPixDiscountCents(
        [{ subtotalCents: 13790 }, { subtotalCents: 15700 }],
        methods,
        {},
        1000,
        1000,
      ),
    ).toBe(1475);
  });
  it("includes only secondary lines in extras and keeps the addon and coupon", () => {
    const snapshot = {
      cart_items: [
        { product_id: "a", title: "A", quantity: 2, unit_price: 10 },
        { product_id: "b", title: "B", quantity: 3, unit_price: 15 },
      ],
      addon: { product_id: "c", title: "C", price: 8 },
      coupon: { amount: 5 },
    };
    expect(orderExtrasCents(snapshot)).toBe(4800);
    expect(orderProductLines({ product_snapshot: snapshot, quantity: 2 })).toHaveLength(3);
    expect(orderItemsTitle("A", 2, snapshot)).toBe("2x A + 3x B + C");
    expect(orderExtrasCents({ title: "Old" })).toBe(0);
  });
});
