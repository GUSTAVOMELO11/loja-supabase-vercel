import type { DashboardMetrics } from './store-dashboard';

export const rate = (count: number, total: number) => total ? Math.round(count / total * 1000) / 10 : 0;
export function dashboardHighlights(m: DashboardMetrics) {
  return {
    averageTicket: m.paidOrders ? Math.round(m.grossRevenue / m.paidOrders * 100) / 100 : 0,
    paidRate: rate(m.paidOrders, m.totalOrders),
    pendingRate: rate(m.pendingOrders, m.totalOrders),
    cardApproval: rate(m.card.approved, m.card.total),
  };
}
export type ContactOrder = { order_number: string; customer_name: string; customer_email: string; status: string; created_at: string; store_id: string | null };
export function orderContacts(orders: ContactOrder[]) {
  const contacts = new Map<string, { name: string; email: string; storeId: string | null; date: string; orders: string[]; status: string }>();
  for (const o of orders) {
    const email = o.customer_email.trim().toLowerCase();
    if (!email) continue;
    const key = `${o.store_id}:${email}`;
    const old = contacts.get(key);
    const status = o.status === 'pago' || o.status === 'reembolso_parcial' ? 'Pago' : o.status === 'aguardando_pagamento' ? 'Pendente' : 'Pedido criado';
    if (old) {
      if (!old.orders.includes(o.order_number)) old.orders.push(o.order_number);
      if (status === 'Pago' || (status === 'Pendente' && old.status !== 'Pago')) old.status = status;
      if (o.created_at < old.date) old.date = o.created_at;
    } else contacts.set(key, { name: o.customer_name || 'Sem nome', email, storeId: o.store_id, date: o.created_at, orders: [o.order_number], status });
  }
  return [...contacts.values()];
}