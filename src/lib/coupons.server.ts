import { couponDiscountCents, couponProblem, couponProblemMessage, normalizeCouponCode, type CouponRow } from "./coupons";

type Admin = (typeof import("@/integrations/supabase/client.server"))["supabaseAdmin"];

/**
 * Confere um cupom da loja no momento da compra (fonte de verdade).
 * Usos contam apenas pedidos pagos; "uma vez por cliente" compara CPF/CNPJ e e-mail de pedidos pagos.
 */
export async function resolveStoreCoupon(
  admin: Admin,
  storeId: string,
  rawCode: string,
  productsCents: number,
  customer?: { document?: string; email?: string },
): Promise<{ ok: true; coupon: CouponRow; discountCents: number } | { ok: false; error: string }> {
  const code = normalizeCouponCode(rawCode);
  if (!code) return { ok: false, error: "Informe o código do cupom." };
  const { data: row, error } = await admin
    .from("store_coupons")
    .select("id, store_id, code, discount_type, discount_value, min_subtotal, max_uses, once_per_customer, starts_at, expires_at, active")
    .eq("store_id", storeId)
    .eq("code", code)
    .maybeSingle();
  if (error) return { ok: false, error: "Não foi possível validar o cupom agora. Tente novamente." };
  if (!row) return { ok: false, error: couponProblemMessage("inactive") };
  const coupon: CouponRow = {
    ...row,
    discount_type: row.discount_type === "fixed" ? "fixed" : "percent",
    discount_value: Number(row.discount_value),
    min_subtotal: Number(row.min_subtotal),
  };

  let paidUses = 0;
  if (coupon.max_uses != null) {
    const { count } = await admin
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("store_id", storeId)
      .eq("product_snapshot->coupon->>code", code)
      .not("paid_at", "is", null);
    paidUses = count ?? 0;
  }
  let usedByCustomer = false;
  const doc = String(customer?.document ?? "").replace(/\D/g, "");
  const email = String(customer?.email ?? "").trim().toLowerCase();
  if (coupon.once_per_customer && (doc || email)) {
    const { data: used } = await admin
      .from("orders")
      .select("customer")
      .eq("store_id", storeId)
      .eq("product_snapshot->coupon->>code", code)
      .not("paid_at", "is", null)
      .limit(500);
    usedByCustomer = (used ?? []).some((o) => {
      const c = (o.customer ?? {}) as { document?: string; email?: string };
      return (doc && String(c.document ?? "").replace(/\D/g, "") === doc) || (email && String(c.email ?? "").trim().toLowerCase() === email);
    });
  }
  const problem = couponProblem(coupon, { now: Date.now(), paidUses, usedByCustomer, productsCents, oncePerCustomer: coupon.once_per_customer });
  if (problem) return { ok: false, error: couponProblemMessage(problem, coupon.min_subtotal) };
  const discountCents = couponDiscountCents(coupon, productsCents);
  if (discountCents <= 0) return { ok: false, error: couponProblemMessage("inactive") };
  return { ok: true, coupon, discountCents };
}
