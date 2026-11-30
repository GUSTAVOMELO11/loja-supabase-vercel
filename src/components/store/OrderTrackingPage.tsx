import { type FormEvent, type ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import { ArrowLeft, LoaderCircle, Mail, PackageSearch, Search, ShieldCheck } from 'lucide-react';
import type { StoreSettings, TrackingPageSettings } from '@/lib/product-types';
import { TrackingOrderCard, type TrackingSuccess } from './TrackingOrderCard';
import { TrackingExampleCard } from './TrackingExampleCard';
import './order-tracking-page.css';

type Props = {
  store: StoreSettings;
  config: Required<TrackingPageSettings>;
  step: 'identify' | 'code' | 'result';
  identifier: string;
  code: string;
  busy: boolean;
  message: string | null;
  result: TrackingSuccess | null;
  onIdentifierChange: (value: string) => void;
  onCodeChange: (value: string) => void;
  onIdentify: (event: FormEvent) => void;
  onVerify: (event: FormEvent) => void;
  onBack: () => void;
  onReset: () => void;
  header?: ReactNode;
  footer?: ReactNode;
};

function ParcelIllustration() {
  return <div className="tracking-parcel-wrap" aria-hidden="true"><img className="tracking-hero-parcel" src="/tracking/golden-parcel.webp" width={480} height={480} alt="" decoding="async" /><svg className="tracking-parcel-rays" viewBox="0 0 45 55"><path d="m11 25-8-5m20-5-4-11m-8 35-9 1" fill="none" stroke="#fc8000" strokeWidth="5" strokeLinecap="round" /></svg></div>;
}

function LocationFlourish() {
  return <svg className="tracking-hero-location" viewBox="0 0 190 150" aria-hidden="true"><defs><linearGradient id="tracking-pin-orange" x2=".6" y2="1"><stop stopColor="#ffab00" /><stop offset="1" stopColor="#ed4a00" /></linearGradient></defs><path d="M5 131c45 2 53-31 87-28 16 1 22 9 41 8" fill="none" stroke="#ef7804" strokeWidth="4" strokeLinecap="round" strokeDasharray="8 10" /><ellipse cx="150" cy="118" rx="26" ry="7" fill="none" stroke="#f87a00" strokeWidth="7" /><path d="M150 107c-9-10-29-32-29-51a29 29 0 0 1 58 0c0 19-20 41-29 51Z" fill="url(#tracking-pin-orange)" stroke="#f57a00" strokeWidth="2" /><circle cx="150" cy="56" r="13" fill="#fff9ef" /></svg>;
}

/** Visual shell only: route-owned callbacks retain the existing verified consultation flow. */
export function OrderTrackingPage({ store, config, step, identifier, code, busy, message, result, onIdentifierChange, onCodeChange, onIdentify, onVerify, onBack, onReset, header, footer }: Props) {
  return <div className={`order-tracking-page has-example${step === 'result' ? ' has-results' : ''}`} data-tracking-design="reference">
    {header || <header className="tracking-brand-header">
      <Link to="/" className="tracking-brand-logo">{store.logo_url ? <img src={store.logo_url} alt={store.name} width={240} height={64} /> : <span>{store.name}</span>}</Link>
      <svg className="tracking-brand-wave" viewBox="0 0 1440 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 84C280 10 680 160 1120 49 1270 10 1350-20 1440-80V100H0Z" fill="#fb8b06" /><path d="M0 58C280-13 680 154 1120 65 1260 41 1358 10 1440-22V100H0Z" fill="#fdf8f1" /></svg>
    </header>}
    <main className="tracking-content">
      <div className="tracking-hero"><ParcelIllustration /><div className="tracking-hero-copy"><h1>Rastreie seu<br /><span>Pedido</span></h1><p>Acompanhe cada etapa<br className="tracking-subtitle-break" /> da sua entrega.</p></div><LocationFlourish /></div>
      <div className="tracking-consultation">
        {step !== 'code' && <form className="tracking-search-form" onSubmit={onIdentify} aria-busy={busy}>
          <label className="tracking-identifier-field"><span className="tracking-visually-hidden">{config.input_label}</span><Mail aria-hidden="true" strokeWidth={1.8} /><input value={identifier} onChange={event => onIdentifierChange(event.target.value)} placeholder="Digite seu e-mail ou CPF" autoComplete="email" aria-describedby={step === 'identify' ? 'tracking-security' : undefined} /></label>
          <button type="submit" className="tracking-action" disabled={busy || identifier.trim().length < 3}>{busy ? <LoaderCircle className="tracking-loading" aria-hidden="true" /> : <Search aria-hidden="true" />}<span>{busy ? 'Consultando...' : 'Rastrear'}</span></button>
        </form>}
        {step === 'code' && <div className="tracking-code-card"><div className="tracking-code-heading"><span><ShieldCheck aria-hidden="true" /></span><div><h2>Confirme sua identidade</h2><p>Digite o código enviado ao e-mail da compra.</p></div></div><form onSubmit={onVerify} aria-busy={busy}>
          <label className="tracking-code-field"><span>Código de verificação</span><input value={code} onChange={event => onCodeChange(event.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="Código de 6 dígitos" inputMode="numeric" autoComplete="one-time-code" /></label>
          <button type="submit" className="tracking-action" disabled={busy || code.length !== 6}>{busy ? <LoaderCircle className="tracking-loading" aria-hidden="true" /> : <ShieldCheck aria-hidden="true" />}<span>{busy ? 'Verificando...' : 'Confirmar identidade'}</span></button>
          <button type="button" className="tracking-text-button" onClick={onBack}><ArrowLeft size={15} aria-hidden="true" />Voltar</button>
        </form></div>}
        {message && <p className="tracking-message" role="status">{message}</p>}
        {step !== 'result' && <p className="tracking-security" id="tracking-security"><ShieldCheck aria-hidden="true" /><span>{config.security_note}</span></p>}
      </div>
      {step === 'result' && result && <div className="tracking-results">
        <h2 className="tracking-results-heading">Resultado da sua consulta</h2>
        {result.orders.length === 0 && <div className="tracking-empty"><PackageSearch aria-hidden="true" /><h2>Nenhum pedido encontrado</h2><p>Nenhum pedido encontrado para os dados informados.</p></div>}
        {result.orders.map(order => <TrackingOrderCard key={order.order_number} order={order} />)}
        <button type="button" className="tracking-text-button tracking-reset" onClick={onReset}><Search size={16} aria-hidden="true" />Fazer outra consulta</button>
      </div>}
      <TrackingExampleCard />
    </main>
    <div className="tracking-delivery-art" aria-hidden="true"><picture><source media="(max-width: 600px)" srcSet="/tracking/delivery-scene-640.webp" /><img src="/tracking/delivery-scene-1280.webp" width={1280} height={640} alt="" loading="lazy" decoding="async" /></picture>{store.logo_url && <img className="tracking-truck-brand" src={store.logo_url} alt="" loading="lazy" decoding="async" />}<svg className="tracking-art-flourish" viewBox="0 0 1000 500" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs><linearGradient id="tracking-road-pin" x2=".6" y2="1"><stop stopColor="#ffb300" /><stop offset="1" stopColor="#ee5100" /></linearGradient><filter id="tracking-road-glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3" /></filter></defs><path d="M424 442c82 17 150-2 170-45" fill="none" stroke="#ffd35c" strokeWidth="11" filter="url(#tracking-road-glow)" /><path d="M424 442c82 17 150-2 170-45" fill="none" stroke="#fff6bc" strokeWidth="3" strokeLinecap="round" strokeDasharray="6 8" /><ellipse cx="595" cy="392" rx="24" ry="7" fill="none" stroke="#ffb019" strokeWidth="5" /><path d="M595 383c-9-10-28-32-28-49a28 28 0 0 1 56 0c0 17-19 39-28 49Z" fill="url(#tracking-road-pin)" stroke="#fff0ad" strokeWidth="2" /><circle cx="595" cy="334" r="12" fill="#fff9ef" /></svg></div>
    {footer}
  </div>;
}
