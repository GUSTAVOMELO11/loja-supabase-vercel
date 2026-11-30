import { Check, Home, MapPin, Package, ShoppingCart, Truck, Wifi } from 'lucide-react';
import type { verifyTrackingCode } from '@/lib/tracking.functions';

export type TrackingSuccess = Extract<Awaited<ReturnType<typeof verifyTrackingCode>>, { ok: true }>;
export type TrackingOrder = TrackingSuccess['orders'][number];

const icons = { confirmado: ShoppingCart, preparando: Package, enviado: Truck, em_transito: Truck, saiu_para_entrega: MapPin, entregue: Home };
const labels: Record<string, string> = { preparando: 'Em preparação', em_transito: 'Em trânsito' };

/** Presentation only: posting and transport share a circle without claiming transport before it exists. */
export function trackingTimeline(order: TrackingOrder) {
  const sentIndex = order.steps.findIndex(step => step.key === 'enviado');
  const transitIndex = order.steps.findIndex(step => step.key === 'em_transito');
  return order.steps.flatMap((step, index) => {
    if (step.key === 'enviado' && transitIndex > sentIndex) return [];
    const start = step.key === 'em_transito' && sentIndex >= 0 && sentIndex < index ? sentIndex : index;
    const current = order.view.paid && order.view.stepIndex >= start && order.view.stepIndex <= index;
    const done = order.view.paid && (order.view.stepIndex > index || current && step.key === 'entregue');
    const label = step.key === 'em_transito' && current && order.view.stepIndex === sentIndex ? order.steps[sentIndex]!.label : labels[step.key] || step.label;
    return [{ key: step.key, label, current, done, state: done ? 'done' : current ? 'current' : 'pending', Icon: icons[step.key] || Package }];
  });
}

function orderDate(raw: string, time = false) {
  const date = new Date(raw);
  return Number.isFinite(date.getTime()) ? time ? date.toLocaleString('pt-BR') : date.toLocaleDateString('pt-BR') : null;
}

export function TrackingOrderCard({ order }: { order: TrackingOrder }) {
  const steps = trackingTimeline(order);
  const current = steps.find(step => step.current);
  const StatusIcon = current?.Icon || Package;
  const purchaseDate = orderDate(order.created_at);
  const updated = order.view.last_update ? orderDate(order.view.last_update, true) : null;
  const number = String(order.order_number);
  return <section className="tracking-order" aria-label={`Pedido ${number}`}>
    <div className="tracking-order-header">
      <div className="tracking-order-identity">
        <h2>Pedido {number.startsWith('#') ? number : `#${number}`}</h2>
        {purchaseDate && <p>Data da compra: <time dateTime={order.created_at}>{purchaseDate}</time></p>}
      </div>
      <span className={`tracking-order-status ${current?.key === 'entregue' ? 'is-delivered' : ''}`}><StatusIcon aria-hidden="true" /><span>{order.view.paid ? current?.label || 'Aguardando atualização' : 'Aguardando pagamento'}</span></span>
    </div>
    <div className="tracking-order-body">
      {!order.view.paid ? <p className="tracking-payment-note">Este pedido ainda aguarda a confirmação do pagamento.</p> : <ol className="tracking-timeline" aria-label="Etapas da entrega">
        {steps.map(({ key, label, current: active, done, state, Icon }) => <li key={key} className={`tracking-step is-${state}`} aria-current={active ? 'step' : undefined}>
          <span className="tracking-step-icon" aria-hidden="true"><Icon strokeWidth={1.8} />{done && <span className="tracking-step-check"><Check strokeWidth={3.2} /></span>}</span>
          <div className="tracking-step-copy"><h3>{label}</h3>{!active && !done && <p>{key === 'entregue' ? 'Aguardando entrega' : 'Aguardando atualização'}</p>}</div>
          {active && key === 'em_transito' && order.view.stepIndex === order.steps.findIndex(step => step.key === 'em_transito') && <span className="tracking-on-the-way"><Wifi aria-hidden="true" /><span>Seu pedido está<br />a caminho!</span></span>}
        </li>)}
      </ol>}
      <div className="tracking-purchase-summary"><span>{order.product_title}</span><strong>{Number(order.total).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</strong></div>
      {order.view.paid && <div className="tracking-shipment-info">
        {order.view.available ? <>
          {order.view.tracking_code && <p><strong>Código de rastreamento:</strong> <span>{order.view.tracking_code}</span></p>}
          {order.view.carrier && <p><strong>Transportadora:</strong> {order.view.carrier}</p>}
          {updated && <p><strong>Última atualização:</strong> <time dateTime={order.view.last_update!}>{updated}</time></p>}
        </> : <p>O rastreamento deste pedido ainda não está disponível ou aguarda atualização da transportadora.</p>}
      </div>}
    </div>
  </section>;
}
