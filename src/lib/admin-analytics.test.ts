import { describe, it, expect } from 'vitest';
import { dashboardHighlights, orderContacts } from './admin-analytics';
import { computeDashboard } from './store-dashboard';
describe('dashboard presentation calculations', () => {
  const m = computeDashboard([
    { id:'a', status:'pago', provider_status:null, payment_method:'pix', total:150, created_at:'2026-11-09T12:00:00Z', paid_at:null, pix_expiration_date:null },
    { id:'b', status:'aguardando_pagamento', provider_status:null, payment_method:'pix', total:50, created_at:'2026-11-09T12:00:00Z', paid_at:null, pix_expiration_date:null },
  ]);
  it('ticket médio usa somente pedidos pagos', () => expect(dashboardHighlights(m).averageTicket).toBe(150));
  it('taxa de pagos usa total de pedidos', () => expect(dashboardHighlights(m).paidRate).toBe(50));
  it('taxa de pendentes usa total de pedidos', () => expect(dashboardHighlights(m).pendingRate).toBe(50));
  it('sem pedidos não inventa taxas', () => expect(dashboardHighlights(computeDashboard([])).paidRate).toBe(0));
  it('contatos não se misturam entre lojas e pagamento prevalece', () => {
    const base = {customer_name:'Cliente',customer_email:'cliente@example.test',created_at:'2026-11-09T12:00:00Z'};
    const c = orderContacts([{...base,order_number:'1',store_id:'a',status:'aguardando_pagamento'},{...base,order_number:'2',store_id:'a',status:'pago'},{...base,order_number:'3',store_id:'b',status:'aguardando_pagamento'}]);
    expect(c).toHaveLength(2); expect(c[0]?.status).toBe('Pago'); expect(c[0]?.orders).toEqual(['1','2']);
  });
});