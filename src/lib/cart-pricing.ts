import { pixDiscountCents, resolvePaymentMethods } from "./payment-methods";
import { withPaymentConditions } from "./store-discounts";

export type CartPriceLine = { subtotalCents: number; sections?: unknown };

/** Cupom rateado em centavos; regras Pix iguais se agrupam para arredondar/descontar só uma vez. */
export function cartPixDiscountCents(
  lines: CartPriceLine[],
  paymentMethods: unknown,
  home: unknown,
  couponCents = 0,
  shippingCents = 0,
): number {
  const total = lines.reduce((s, l) => s + l.subtotalCents, 0);
  if (total <= 0) return 0;
  const coupon = Math.max(0, Math.min(couponCents, total));
  const groups = new Map<
    string,
    { amount: number; cfg: ReturnType<typeof resolvePaymentMethods> }
  >();
  let accumulated = 0;
  let allocated = 0;
  lines.forEach((line, i) => {
    accumulated += line.subtotalCents;
    const next = Math.round((coupon * accumulated) / total);
    const net = line.subtotalCents - (next - allocated) + (i === 0 ? shippingCents : 0);
    allocated = next;
    const cfg = withPaymentConditions(resolvePaymentMethods(paymentMethods), home, line.sections);
    const p = cfg.pix;
    const key = JSON.stringify([p.enabled, p.discount_enabled, p.discount_type, p.discount_value]);
    const group = groups.get(key);
    if (group) group.amount += net;
    else groups.set(key, { amount: net, cfg });
  });
  return Math.min(
    Math.max(0, total - coupon + shippingCents),
    [...groups.values()].reduce((s, g) => s + pixDiscountCents(g.amount, g.cfg), 0),
  );
}
