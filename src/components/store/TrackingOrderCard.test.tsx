import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { buildTrackingView, TRACKING_STEPS, type TrackingShipmentInput } from '@/lib/tracking-view';
import { TrackingOrderCard, trackingTimeline, type TrackingOrder } from './TrackingOrderCard';

function order(shipment: TrackingShipmentInput = null, paid = true): TrackingOrder {
  return { order_number: 'QA-001', created_at: '2026-01-12T13:00:00Z', total: 159, product_title: 'Produto de teste', steps: TRACKING_STEPS, view: buildTrackingView({ status: paid ? 'pago' : 'aguardando_pagamento', paid_at: paid ? '2026-01-12T13:05:00Z' : null }, shipment) } as TrackingOrder;
}
const shipment = (delivery_status: string): TrackingShipmentInput => ({ send_status: 'enviado', delivery_status, tracking_code: 'TESTE123', provider: 'Transportadora de teste', updated_at: '2026-01-14T13:10:00Z' });

describe('linha do tempo visual preserva os estados fornecidos', () => {
  it('pagamento confirmado sem transporte nunca conclui envio nem transporte', () => {
    expect(trackingTimeline(order()).map(step => [step.label, step.state])).toEqual([['Pedido confirmado', 'done'], ['Em preparação', 'current'], ['Em trânsito', 'pending'], ['Saiu para entrega', 'pending'], ['Pedido entregue', 'pending']]);
  });
  it('agrupa postagem e transporte sem chamar um pedido apenas postado de em trânsito', () => {
    const steps = trackingTimeline(order(shipment('postado')));
    expect(steps).toHaveLength(5); expect(steps.find(step => step.current)?.label).toBe('Pedido enviado');
    render(<TrackingOrderCard order={order(shipment('postado'))} />); expect(screen.queryByText(/Seu pedido está/)).not.toBeInTheDocument();
  });
  it('destaque laranja acompanha o status real; datas não são copiadas para etapas', () => {
    const { container } = render(<TrackingOrderCard order={order(shipment('em_transito'))} />);
    expect(container.querySelectorAll('.tracking-step.is-done')).toHaveLength(2); expect(container.querySelector('.tracking-step[aria-current="step"]')).toHaveTextContent('Em trânsito'); expect(container.querySelectorAll('.tracking-step.is-pending')).toHaveLength(2);
    expect(container.querySelector('.tracking-timeline')?.querySelectorAll('time')).toHaveLength(0); expect(container.querySelectorAll('time')).toHaveLength(2); expect(screen.getByText('TESTE123')).toBeInTheDocument(); expect(screen.getByText('Transportadora de teste',{exact:false})).toBeInTheDocument();
  });
  it('entregue conclui as cinco etapas em verde e mantém a última como atual', () => {
    const { container } = render(<TrackingOrderCard order={order(shipment('entregue'))} />);
    expect(container.querySelectorAll('.tracking-step.is-done')).toHaveLength(5); expect(container.querySelector('[aria-current="step"]')).toHaveTextContent('Pedido entregue'); expect(container.querySelectorAll('.tracking-step.is-current')).toHaveLength(0); expect(screen.queryByText(/Seu pedido está/)).not.toBeInTheDocument();
  });
  it('pedido não pago não mostra etapas concluídas, previsão ou transportadora', () => {
    const { container } = render(<TrackingOrderCard order={order(null, false)} />);
    expect(container.querySelector('.tracking-timeline')).toBeNull(); expect(screen.getByText('Aguardando pagamento')).toBeInTheDocument(); expect(screen.getByText('Este pedido ainda aguarda a confirmação do pagamento.')).toBeInTheDocument(); expect(container.textContent).not.toMatch(/Previsão|Transportadora:/);
  });
  it('sem envio, preserva a mensagem de indisponibilidade e não inventa atualizações', () => {
    const { container } = render(<TrackingOrderCard order={order()} />);
    expect(screen.getByText(/O rastreamento deste pedido ainda não está disponível/)).toBeInTheDocument(); expect(container.querySelectorAll('time')).toHaveLength(1); expect(container.textContent).not.toContain('Última atualização:');
  });
});
