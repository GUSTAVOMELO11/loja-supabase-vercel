import { describe, expect, it } from "vitest";
import { computeDashboard, type DashboardOrder } from "./store-dashboard";

const now = new Date("2026-11-09T12:00:00Z").getTime();
const o = (id: string, p: Partial<DashboardOrder>): DashboardOrder => ({
  id, status: "pendente", provider_status: null, payment_method: "pix", total: 100,
  created_at: "2026-11-09T10:00:00Z", paid_at: null, pix_expiration_date: "2026-11-10T00:00:00Z", ...p,
});

describe("computeDashboard", () => {
  it("taxa de pagamento Pix = pagos / gerados × 100", () => {
    const m = computeDashboard([o("a", { status: "pago" }), o("b", {}), o("c", {}), o("d", {})], now);
    expect(m.pix.generated).toBe(4);
    expect(m.pix.paid).toBe(1);
    expect(m.pix.paymentRate).toBe(25);
  });

  it("Pix gerado não conta como venda paga", () => {
    const m = computeDashboard([o("a", {}), o("b", {})], now);
    expect(m.grossRevenue).toBe(0);
    expect(m.paidOrders).toBe(0);
  });

  it("não conta a mesma compra duas vezes", () => {
    const m = computeDashboard([o("a", { status: "pago" }), o("a", { status: "pago" })], now);
    expect(m.pix.generated).toBe(1);
    expect(m.grossRevenue).toBe(100);
  });

  it("Pix vencido sem pagamento conta como expirado", () => {
    const m = computeDashboard([o("a", { pix_expiration_date: "2026-11-08T00:00:00Z" })], now);
    expect(m.pix.expired).toBe(1);
    expect(m.pix.pending).toBe(0);
  });

  it("cartão recusado é separado de aprovado", () => {
    const m = computeDashboard([o("a", { payment_method: "card", status: "pago" }), o("b", { payment_method: "card", provider_status: "refused" })], now);
    expect(m.card.approved).toBe(1);
    expect(m.card.refused).toBe(1);
  });
});
