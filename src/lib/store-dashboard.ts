import { orderPaymentMethod } from "@/lib/order-payment";

export type DashboardOrder = {
  id: string;
  status: string;
  provider_status: string | null;
  payment_method: string | null;
  payment?: unknown;
  total: number;
  created_at: string;
  paid_at: string | null;
  pix_expiration_date: string | null;
};

const PAID = new Set(["pago", "reembolso_parcial"]);
const CANCELED_STATUS = new Set(["cancelado", "reembolsado", "contestado"]);
const CANCELED_PROVIDER = new Set(["cancelled", "canceled", "refunded", "chargeback"]);
const REFUSED_PROVIDER = new Set(["refused", "failed", "error", "declined", "rejected"]);

export type PixState = "pago" | "pendente" | "expirado" | "cancelado";

export function pixState(o: DashboardOrder, now = Date.now()): PixState {
  const ps = (o.provider_status ?? "").toLowerCase();
  if (PAID.has(o.status)) return "pago";
  if (CANCELED_STATUS.has(o.status) || CANCELED_PROVIDER.has(ps)) return "cancelado";
  if (o.status === "expirado" || ps === "expired") return "expirado";
  if (o.pix_expiration_date && new Date(o.pix_expiration_date).getTime() < now) return "expirado";
  return "pendente";
}

const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 1000) / 10 : 0);
const sum = (list: DashboardOrder[]) => Math.round(list.reduce((s, o) => s + Number(o.total || 0), 0) * 100) / 100;

/** Each order is one checkout: counted once, never per gateway attempt. */
export function computeDashboard(orders: DashboardOrder[], now = Date.now()) {
  const unique = [...new Map(orders.map((o) => [o.id, o])).values()];
  const paid = unique.filter((o) => PAID.has(o.status));
  const pix = unique.filter((o) => orderPaymentMethod(o) === "pix");
  const card = unique.filter((o) => orderPaymentMethod(o) === "card");
  const by = (s: PixState) => pix.filter((o) => pixState(o, now) === s);
  const pixPaid = by("pago"), pixPending = by("pendente"), pixExpired = by("expirado"), pixCanceled = by("cancelado");
  const cardApproved = card.filter((o) => PAID.has(o.status));
  const cardRefused = card.filter((o) => !PAID.has(o.status) && REFUSED_PROVIDER.has((o.provider_status ?? "").toLowerCase()));

  const days = new Map<string, { date: string; pixGerados: number; pixPagos: number; faturamento: number }>();
  for (const o of unique) {
    const date = o.created_at.slice(0, 10);
    const d = days.get(date) ?? { date, pixGerados: 0, pixPagos: 0, faturamento: 0 };
    if (orderPaymentMethod(o) === "pix") { d.pixGerados += 1; if (PAID.has(o.status)) d.pixPagos += 1; }
    if (PAID.has(o.status)) d.faturamento = Math.round((d.faturamento + Number(o.total || 0)) * 100) / 100;
    days.set(date, d);
  }

  return {
    totalOrders: unique.length,
    grossRevenue: sum(paid),
    paidOrders: paid.length,
    pendingOrders: unique.filter((o) => !PAID.has(o.status) && pixState(o, now) === "pendente").length,
    pix: {
      generated: pix.length, paid: pixPaid.length, pending: pixPending.length, expired: pixExpired.length, canceled: pixCanceled.length,
      unpaid: pix.length - pixPaid.length,
      generatedValue: sum(pix), paidValue: sum(pixPaid), pendingValue: sum(pixPending),
      paymentRate: pct(pixPaid.length, pix.length),
    },
    card: { total: card.length, approved: cardApproved.length, refused: cardRefused.length },
    series: [...days.values()].sort((a, b) => a.date.localeCompare(b.date)),
  };
}

export type DashboardMetrics = ReturnType<typeof computeDashboard>;
