import { describe, expect, it } from "vitest";
import { couponDiscountCents, couponProblem, normalizeCouponCode } from "./coupons";
import { orderExtrasCents } from "./order-extras";

const base = { active: true, starts_at: null, expires_at: null, max_uses: null, min_subtotal: 0 };
const ctx = { now: Date.parse("2026-11-14T12:00:00Z"), paidUses: 0, usedByCustomer: false, productsCents: 10000, oncePerCustomer: false };

describe("cupons", () => {
  it("normaliza o código digitado", () => {
    expect(normalizeCouponCode(" bem vinda 10 ")).toBe("BEMVINDA10");
  });
  it("10% sobre R$ 100,00 de produtos dá R$ 10,00", () => {
    expect(couponDiscountCents({ code: "X", discount_type: "percent", discount_value: 10, min_subtotal: 0 }, 10000)).toBe(1000);
  });
  it("valor fixo nunca zera o pedido (mínimo cobrável de R$ 1,00)", () => {
    expect(couponDiscountCents({ code: "X", discount_type: "fixed", discount_value: 500, min_subtotal: 0 }, 8990)).toBe(8890);
  });
  it("abaixo da compra mínima não dá desconto", () => {
    expect(couponDiscountCents({ code: "X", discount_type: "percent", discount_value: 10, min_subtotal: 150 }, 10000)).toBe(0);
    expect(couponProblem({ ...base, min_subtotal: 150 }, ctx)).toBe("min_subtotal");
  });
  it("recusa cupom expirado, desativado, esgotado ou já usado pelo cliente", () => {
    expect(couponProblem({ ...base, expires_at: "2026-11-01T00:00:00Z" }, ctx)).toBe("expired");
    expect(couponProblem({ ...base, active: false }, ctx)).toBe("inactive");
    expect(couponProblem({ ...base, max_uses: 3 }, { ...ctx, paidUses: 3 })).toBe("exhausted");
    expect(couponProblem(base, { ...ctx, oncePerCustomer: true, usedByCustomer: true })).toBe("already_used");
    expect(couponProblem({ ...base, starts_at: "2026-12-01T00:00:00Z" }, ctx)).toBe("not_started");
    expect(couponProblem(base, ctx)).toBeNull();
  });
});

describe("extras do pedido (checkout novo)", () => {
  it("produto adicional soma e cupom subtrai do valor cobrado", () => {
    expect(orderExtrasCents({ addon: { price: 29.9 }, coupon: { amount: 12.5 } })).toBe(2990 - 1250);
  });
  it("pedidos do checkout atual ficam sem extras", () => {
    expect(orderExtrasCents({ title: "Produto" })).toBe(0);
    expect(orderExtrasCents(null)).toBe(0);
  });
});
