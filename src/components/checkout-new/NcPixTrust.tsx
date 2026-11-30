import { brl } from '@/lib/format';

/** Fixed visual finish only. The amount is supplied by the real checkout totals. */
export function NcPixSavings({ label, cents }: { label: string; cents: number }) {
  if (cents <= 0) return null;
  return <p className="nc-pix-savings">
    <svg viewBox="0 0 32 30" fill="none" aria-hidden="true">
      <path d="M5 7 23 3.5c1.7-.3 2.7.6 3 2.1l.7 4.4H6c-2.6 0-3.2-2.5-1-3Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      <rect x="2" y="8" width="28" height="21" rx="4" fill="currentColor" />
      <circle cx="24" cy="18.5" r="2" fill="#ffffff" />
    </svg>
    <span className="nc-pix-savings-label" title={label}>{label} </span>
    <strong className="tabular-nums">{brl(cents / 100)}</strong>
  </p>;
}

export function NcPixSecurity() {
  return <div data-nc-security className="nc-pix-security" aria-label="Segurança do pagamento">
    <div>
      <svg viewBox="0 0 28 32" fill="none" aria-hidden="true">
        <path d="M14 1 26 5.8v9.3c0 7-4.8 12.5-12 15.9C6.8 27.6 2 22.1 2 15.1V5.8L14 1Z" fill="currentColor" />
        <path d="m8 15 4 4 8-9" stroke="#ffffff" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span><strong>Pagamento</strong><span>100% seguro</span></span>
    </div>
    <div>
      <svg viewBox="0 0 28 32" fill="none" aria-hidden="true">
        <path d="M7 15V10a7 7 0 0 1 14 0v5" stroke="currentColor" strokeWidth="4" />
        <rect x="3" y="13" width="22" height="18" rx="3" fill="currentColor" />
        <circle cx="14" cy="20" r="2.5" fill="#ffffff" />
        <path d="M14 21v5" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
      <span><strong>Conexão</strong><span>Protegida</span></span>
    </div>
  </div>;
}
