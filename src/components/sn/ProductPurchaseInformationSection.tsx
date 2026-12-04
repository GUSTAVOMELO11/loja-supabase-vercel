import { useId, type ReactNode } from 'react';
import { ROOT_STOREFRONT_ID } from '@/lib/storefront-urls';
import { responsiveImage } from '@/lib/media-url';

// One code-owned information block for all Vivellar products; no per-product copies or settings.
const ACCENT = '#ed7800';
const INK = '#4b2112';
const SURFACE = '#fffaf6';

function PurchaseInformationIcon({ kind }: { kind: 'tracking' | 'calendar' | 'returns' }) {
  const id = useId();
  const warm = `url(#${id}-warm)`, dark = `url(#${id}-dark)`;
  return (
    <svg data-purchase-information-icon aria-hidden="true" viewBox="0 0 112 112" width="112" height="112" className="h-auto w-full" focusable="false">
      <defs>
        <linearGradient id={`${id}-warm`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#ffc565" /><stop offset=".5" stopColor="#ff970e" /><stop offset="1" stopColor="#df6200" /></linearGradient>
        <linearGradient id={`${id}-dark`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#f88700" /><stop offset="1" stopColor="#ac3900" /></linearGradient>
      </defs>
      <ellipse cx="56" cy="101" rx="35" ry="5" fill="#6b330d" opacity=".12" />
      <path d="m10 19 7 6M23 9l3 9M5 34l10-1" fill="none" stroke="#ff8800" strokeWidth="3.5" strokeLinecap="round" />
      {kind === 'tracking' ? <>
        <path d="m21 34 32-17 32 17-32 18Z" fill="#ffc466" />
        <path d="m21 34 32 18v42L21 76Z" fill={warm} />
        <path d="m53 52 32-18v42L53 94Z" fill={dark} />
        <path d="m42 23 11-6 32 17-11 6Z" fill="#ff8a00" />
        <path d="m43 46 10 6v25l-10-6Z" fill="#ffd58b" />
        <path d="m21 34 32 18 32-18" fill="none" stroke="#fff3d6" strokeWidth="1.3" />
        <path d="M84 58c-11 0-18 8-18 18 0 14 18 31 18 31s18-17 18-31c0-10-7-18-18-18Z" fill={warm} stroke="#fff0cc" strokeWidth="2" />
        <circle cx="84" cy="75" r="7" fill="#fffaf0" />
        <path d="m40 99 9 5 10-4" fill="none" stroke={ACCENT} strokeWidth="2" strokeLinecap="round" strokeDasharray="3 5" />
      </> : kind === 'calendar' ? <>
        <rect x="19" y="23" width="76" height="73" rx="11" fill={dark} transform="rotate(-5 57 60)" />
        <rect x="25" y="27" width="76" height="73" rx="10" fill="#fff1d8" stroke="#f8b255" strokeWidth="2" />
        <path d="M35 27h56a10 10 0 0 1 10 10v15H25V37a10 10 0 0 1 10-10Z" fill={warm} />
        <path d="M43 35V21a6 6 0 0 0-12 0v10M84 35V21a6 6 0 0 0-12 0v10" fill="none" stroke="#ba4c00" strokeWidth="6" strokeLinecap="round" />
        <path d="M42 31V21a5 5 0 0 0-8-4M83 31V21a5 5 0 0 0-8-4" fill="none" stroke="#ffbd62" strokeWidth="3" strokeLinecap="round" />
        {[0, 1, 2, 3, 4].map(cell => <rect key={cell} x={35 + (cell % 3) * 20} y={61 + Math.floor(cell / 3) * 19} width="12" height="12" rx="3" fill="#edc9a2" />)}
        <rect x="73" y="78" width="23" height="20" rx="5" fill={warm} />
        <path d="m79 87 4 4 7-8" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </> : <>
        <path d="m56 10 36 15v30c0 22-14 37-36 49-22-12-36-27-36-49V25Z" fill={warm} stroke="#ffb94c" strokeWidth="2" />
        <path d="m56 18 29 12v25c0 18-11 31-29 41-18-10-29-23-29-41V30Z" fill={dark} />
        <path d="M56 18 27 30v25c0 18 11 31 29 41Z" fill="#ffb646" opacity=".2" />
        <path d="M37 51c7-12 20-15 32-7l-6 2 15 4-2-16-3 5c-16-11-33-6-41 9ZM75 66c-7 12-20 15-32 7l6-2-15-4 2 16 3-5c16 11 33 6 41-9Z" fill="#fff5e3" />
      </>}
    </svg>
  );
}

function TrackingExample() {
  const steps = [
    { label: <>Pedido<br />confirmado</>, color: '#fff', background: '#ff9200', shape: <path d="m5 12 4 4L19 6" /> },
    { label: <>Em trânsito</>, color: '#e96a00', background: '#ffe1b4', shape: <><path d="M3 5h11v12H3M14 9h4l3 4v4h-7M1 9h7M1 12h5" /><circle cx="6" cy="18" r="2" /><circle cx="18" cy="18" r="2" /></> },
    { label: <>Entregue</>, color: '#8e7d6d', background: '#eee5dd', shape: <path d="m3 10 9-8 9 8v11h-6v-7H9v7H3Z" /> },
  ];
  return (
    <figure data-purchase-tracking-example className="col-span-2 mt-4 rounded-xl border p-3 sm:col-span-1 sm:col-start-2" style={{ borderColor: '#fb941f', background: '#fff5e9' }}>
      <figcaption className="mb-3 font-semibold" style={{ fontSize: 14 }}>Produto a caminho</figcaption>
      <div className="relative">
        <span aria-hidden="true" className="absolute top-4 h-px" style={{ background: ACCENT, left: '16%', right: '16%' }} />
        <ol className="grid grid-cols-3 gap-2 text-center">
        {steps.map((step, index) => <li key={index} className="relative">
          <span className="mx-auto mb-2 grid h-8 w-8 place-items-center rounded-full" style={{ background: step.background }}><svg aria-hidden="true" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke={step.color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{step.shape}</svg></span>
          <span className="block font-medium" style={{ fontSize: 12, lineHeight: 1.3 }}>{step.label}</span>
        </li>)}
        </ol>
      </div>
    </figure>
  );
}

function InformationRow({ kind, title, children }: { kind: 'tracking' | 'calendar' | 'returns'; title: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[72px_minmax(0,1fr)] gap-x-3 py-6 sm:grid-cols-[132px_minmax(0,1fr)] sm:gap-x-6">
      <div className="pt-1"><PurchaseInformationIcon kind={kind} /></div>
      <div className="min-w-0">
        <h3 className="mb-2 font-semibold leading-tight" style={{ color: '#c63b0c', fontSize: 'clamp(17px, 4.5vw, 24px)', fontWeight: 600, fontStyle: 'normal', transform: 'skewX(-7deg)', transformOrigin: 'left center' }}>{title}</h3>
        <p className="leading-relaxed" style={{ fontSize: 'clamp(14px, 3.5vw, 16px)' }}>{children}</p>
      </div>
      {kind === 'tracking' && <TrackingExample />}
    </div>
  );
}

export function ProductPurchaseInformationSection({ storeId, logoUrl, storeName = 'Vivellar' }: { storeId: string; logoUrl?: string | null; storeName?: string }) {
  if (storeId !== ROOT_STOREFRONT_ID) return null;
  return (
    <>
    <section data-product-purchase-information aria-label="Nossa garantia | Risco zero" className="mx-auto mt-10 max-w-[640px] overflow-hidden rounded-xl" style={{ color: INK, background: SURFACE }}>
      <header className="border-b px-4 py-5 text-center" style={{ background: '#fff', borderColor: '#f4a151' }}>
        <img {...responsiveImage(logoUrl || '/branding/vivelar/header-logo.webp', '160px')} alt={storeName} width="160" height="32" loading="lazy" decoding="async" className="mx-auto mb-4 block object-contain" style={{ width: 160, height: 32, filter: 'brightness(.36) sepia(1) saturate(2)' }} />
        <h2 className="font-semibold leading-tight" style={{ color: ACCENT, fontSize: 'clamp(19px, 4.8vw, 27px)', fontWeight: 600, textWrap: 'balance' }}>NOSSA GARANTIA | RISCO ZERO</h2>
      </header>
      <div className="px-3 pb-2 sm:px-5">
        <InformationRow kind="tracking" title="Rastreio do pedido">Após a compra, você recebe um código de rastreio para acompanhar a entrega.</InformationRow>
        <div className="border-t" style={{ borderColor: '#f4a151' }}><InformationRow kind="calendar" title="7 dias para mudar de ideia">Você tem 7 dias corridos após o recebimento para solicitar a devolução por arrependimento.</InformationRow></div>
        <div className="border-t" style={{ borderColor: '#f4a151' }}><InformationRow kind="returns" title="Trocas, devoluções e garantia">Se o produto chegar danificado, fale com nosso suporte. Você pode acionar a garantia e solicitar a devolução.</InformationRow></div>
      </div>
    </section>
    <hr data-product-purchase-information-divider className="mx-auto mt-6 max-w-[640px]" style={{ border: 0, borderTop: '1px solid #f5e8d2' }} />
    </>
  );
}
