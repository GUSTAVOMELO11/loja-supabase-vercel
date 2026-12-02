import type { CSSProperties } from 'react';
import cardBrandsUrl from '@/assets/payment-brands/card-brands.svg?url';
import type { PaymentMethodsConfig } from '@/lib/payment-methods';
import { stableMediaUrl } from '@/lib/media-url';
import { PixIcon } from './PixIcon';
import { BenefitIcon } from './BenefitIcon';
import './ProductPaymentBrands.css';

const DEFAULT_BRANDS = [
  { id: 'visa', name: 'Visa' },
  { id: 'mastercard', name: 'Mastercard' },
  { id: 'hipercard', name: 'Hipercard' },
  { id: 'elo', name: 'Elo' },
  { id: 'amex', name: 'American Express' },
  { id: 'diners', name: 'Diners Club' },
] as const;

/** Presentation only: uses enabled methods without selecting or activating a payment. */
export function ProductPaymentBrands({ pay, visible = true, accent = '#dc5700' }: { pay: PaymentMethodsConfig; visible?: boolean; accent?: string | undefined }) {
  const color = /^#[0-9a-f]{6}$/i.test(accent) ? accent : '#dc5700';
  const cards = pay.card.enabled && pay.card.show_brands
    ? pay.card.brands.length
      ? pay.card.brands.filter(brand => brand.enabled).map(brand => ({ id: brand.id, name: brand.name || 'Cartão de crédito', url: brand.url }))
      : DEFAULT_BRANDS.map(brand => ({ ...brand, url: '' }))
    : [];
  if (!visible || (!pay.pix.enabled && !cards.length)) return null;

  return <section className="product-payment-brands" aria-label="Formas de pagamento" data-product-payment-brands style={{ '--payment-brands-accent': color } as CSSProperties}>
    <div className="product-payment-brands-heading"><span className="product-payment-brands-emblem" aria-hidden><BenefitIcon id="credit-card" style="3d" color={color} size={26} compact badgeBg="#ffffff" /></span><span>Formas de pagamento</span></div>
    <div className="product-payment-brands-list" data-many={cards.length + Number(pay.pix.enabled) > 7}>
      {pay.pix.enabled && <span className="product-payment-brand product-payment-brand-pix" role="img" aria-label="Pix" title="Pix">
        <svg viewBox="0 0 64 32" aria-hidden focusable="false">
          <g transform="translate(2 4)"><PixIcon size={24} color="#32bcad" /></g>
          <text x="29" y="23" fill="#a7a9b0" fontFamily="Arial, sans-serif" fontSize="20" fontWeight="400">pix</text>
        </svg>
      </span>}
      {cards.map(brand => <span className="product-payment-brand" key={brand.id} title={brand.name}>
        {brand.url
          ? <img src={stableMediaUrl(brand.url)} alt={brand.name} width={46} height={28} loading="lazy" decoding="async" />
          : <svg viewBox="0 0 780 500" role="img" aria-label={brand.name} focusable="false"><use href={`${cardBrandsUrl}#${brand.id}`} /></svg>}
      </span>)}
    </div>
  </section>;
}
