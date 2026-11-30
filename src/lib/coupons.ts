/**
 * Cupons reais da loja (tabela store_coupons). Regras compartilhadas entre navegador e servidor:
 * o navegador só mostra a prévia do desconto; o valor cobrado é sempre recalculado no servidor.
 */
export type CouponRule = {
  code: string;
  discount_type: "percent" | "fixed";
  discount_value: number;
  min_subtotal: number;
};

export type CouponRow = CouponRule & {
  id: string;
  store_id: string;
  max_uses: number | null;
  once_per_customer: boolean;
  starts_at: string | null;
  expires_at: string | null;
  active: boolean;
};

/** Valor mínimo que o pedido precisa manter depois do cupom (gateways recusam cobranças de R$ 0). */
export const COUPON_MIN_CHARGE_CENTS = 100;

/** "desconto 10" → "DESCONTO10" (sem espaços, maiúsculas, apenas letras, números, _ e -). */
export function normalizeCouponCode(raw: string): string {
  return String(raw ?? "").toUpperCase().replace(/\s+/g, "").replace(/[^A-Z0-9_-]/g, "").slice(0, 30);
}

export function isValidCouponCode(code: string): boolean {
  return /^[A-Z0-9_-]{3,30}$/.test(code);
}

/** Desconto em centavos sobre o valor dos produtos (nunca sobre o frete), mantendo o mínimo cobrável. */
export function couponDiscountCents(rule: CouponRule, productsCents: number): number {
  const base = Math.max(0, Math.round(productsCents));
  if (base < Math.round(Number(rule.min_subtotal || 0) * 100)) return 0;
  const raw = rule.discount_type === "percent"
    ? Math.round((base * Math.min(95, Math.max(0, Number(rule.discount_value)))) / 100)
    : Math.round(Math.max(0, Number(rule.discount_value)) * 100);
  return Math.max(0, Math.min(raw, base - COUPON_MIN_CHARGE_CENTS));
}

export type CouponProblem = "inactive" | "not_started" | "expired" | "exhausted" | "already_used" | "min_subtotal" | null;

/** Situação do cupom agora: ativo, dentro da validade, com usos disponíveis e valor mínimo atingido. */
export function couponProblem(
  row: Pick<CouponRow, "active" | "starts_at" | "expires_at" | "max_uses" | "min_subtotal">,
  ctx: { now: number; paidUses: number; usedByCustomer: boolean; productsCents: number; oncePerCustomer: boolean },
): CouponProblem {
  if (!row.active) return "inactive";
  if (row.starts_at && Date.parse(row.starts_at) > ctx.now) return "not_started";
  if (row.expires_at && Date.parse(row.expires_at) <= ctx.now) return "expired";
  if (row.max_uses != null && ctx.paidUses >= row.max_uses) return "exhausted";
  if (ctx.oncePerCustomer && ctx.usedByCustomer) return "already_used";
  if (ctx.productsCents < Math.round(Number(row.min_subtotal || 0) * 100)) return "min_subtotal";
  return null;
}

export function couponProblemMessage(problem: CouponProblem, minSubtotal = 0): string {
  switch (problem) {
    case "min_subtotal":
      return `Este cupom vale para compras a partir de ${minSubtotal.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}.`;
    case "already_used":
      return "Este cupom já foi utilizado por você.";
    case "exhausted":
      return "Este cupom atingiu o limite de usos.";
    case "expired":
      return "Este cupom expirou.";
    default:
      return "Cupom inválido ou indisponível.";
  }
}
