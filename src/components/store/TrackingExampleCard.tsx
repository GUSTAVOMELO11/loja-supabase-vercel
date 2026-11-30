import { Check, Home, MapPin, Package, ShoppingCart, Truck, Wifi } from 'lucide-react';

/** Static educational example supplied by the merchant. Never receives or creates order data. */
const steps = [
  { label: 'Pedido Confirmado', detail: '24/11/2024 às 10:24', Icon: ShoppingCart, state: 'done' },
  { label: 'Em Preparação', detail: '24/11/2024 às 14:37', Icon: Package, state: 'done' },
  { label: 'Em Trânsito', detail: '25/11/2024 às 08:19', Icon: Truck, state: 'current' },
  { label: 'Saiu para Entrega', detail: 'Aguardando atualização', Icon: MapPin, state: 'pending' },
  { label: 'Pedido Entregue', detail: 'Aguardando entrega', Icon: Home, state: 'pending' },
] as const;

/** HTML and existing inline SVG icons keep the illustration light, legible and responsive. */
export function TrackingExampleCard() {
  return <section className="tracking-order tracking-example" data-tracking-example="" aria-label="Simulação ilustrativa de acompanhamento">
    <div className="tracking-order-header">
      <div className="tracking-order-identity">
        <p className="tracking-example-label">Simulação ilustrativa</p>
        <h2>Pedido #VL58473</h2>
        <p>Data da compra: 24/11/2024</p>
      </div>
      <span className="tracking-order-status"><Truck aria-hidden="true" /><span>Em Trânsito</span></span>
    </div>
    <div className="tracking-order-body">
      <ol className="tracking-timeline" aria-label="Exemplo das etapas da entrega">
        {steps.map(({ label, detail, Icon, state }) => <li key={label} className={`tracking-step is-${state}`}>
          <span className="tracking-step-icon" aria-hidden="true"><Icon strokeWidth={1.8} />{state === 'done' && <span className="tracking-step-check"><Check strokeWidth={3.2} /></span>}</span>
          <div className="tracking-step-copy"><h3>{label}</h3><p>{detail}</p></div>
          {state === 'current' && <span className="tracking-on-the-way"><Wifi aria-hidden="true" /><span>Seu pedido está<br />a caminho!</span></span>}
        </li>)}
      </ol>
    </div>
  </section>;
}
