import type { CSSProperties } from 'react';
import { Link } from '@tanstack/react-router';
import { ArrowDown, Loader2, ShoppingCart, Star } from 'lucide-react';
import { brl } from '@/lib/format';
import type { CompleteCardStyle } from '@/lib/home-sections';
import { CARD_SHADOWS, cardPricing, resolveCompleteCard } from '@/lib/product-card';
import { shownRating, shownReviews, type StoreSettings } from '@/lib/product-types';
import type { HomeProduct } from './SnHome';
import { PixIcon } from './PixIcon';
import { useCardCartSheet } from './useCardCartSheet';
import { responsiveImage } from '@/lib/media-url';

function Stars({ value }: { value: number }) {
  return <span className="flex" aria-hidden>{[0, 1, 2, 3, 4].map(i => {
    const fill = Math.max(0, Math.min(1, value - i));
    return <span key={i} className="relative inline-block size-[1em]">
      <Star className="absolute size-full text-sn-line" fill="currentColor" strokeWidth={0} />
      <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}><Star className="size-[1em] text-sn-star" fill="currentColor" strokeWidth={0} /></span>
    </span>;
  })}</span>;
}

/**
 * Modelo 4 — Card Completo: foto, selo de desconto, nome, avaliações, preços, Pix e botão "Adicionar"
 * dentro do mesmo card. Todos os valores vêm do cadastro e das regras de pagamento da loja.
 */
export function CompleteProductCard({ product, store, style, compare = true, discount = true, preview = false, imageSizes }: {
  product: HomeProduct; store?: StoreSettings | undefined; style?: CompleteCardStyle | undefined; compare?: boolean | undefined; discount?: boolean | undefined; preview?: boolean | undefined; imageSizes?: string | undefined;
}) {
  const c = resolveCompleteCard(style);
  const { open, loading, node } = useCardCartSheet(product.slug, preview);
  const image = product.media?.find(m => m.type === 'image')?.url;
  const { off, compare: old, pixCents } = cardPricing(product, store);
  const metrics = { rating: product.rating ?? 0, reviews_count: product.reviews_count ?? 0, display: product.display ?? {}, reviews: [] };
  const rating = shownRating(metrics as never);
  const reviews = shownReviews(metrics as never);
  const accent = c.price_color || 'var(--sn-price)';
  const outline = c.button_style === 'outline';
  const btnColor = c.button_color || accent;

  const vars = {
    '--cc-bg': c.bg || 'var(--card)', '--cc-border': c.border || 'color-mix(in oklab, var(--sn-line) 70%, transparent)',
    '--cc-border-w': `${c.border_width}px`, '--cc-radius': `${c.radius}px`, '--cc-shadow': CARD_SHADOWS[c.shadow], '--cc-pad': `${c.padding}px`,
    '--cc-accent': accent, '--cc-title': c.title_color || 'var(--foreground)', '--cc-compare': c.compare_color || 'var(--muted-foreground)',
    '--cc-pix': c.pix_color || 'var(--sn-pix)', '--cc-badge-bg': c.badge_bg || accent, '--cc-badge-text': c.badge_text || 'var(--card)',
    '--cc-title-m': `${c.title_size_mobile}px`, '--cc-title-d': `${c.title_size_desktop}px`,
    '--cc-price-m': `${c.price_size_mobile}px`, '--cc-price-d': `${c.price_size_desktop}px`,
    '--cc-btn-border': btnColor, '--cc-btn-bg': outline ? (c.button_bg || 'var(--card)') : btnColor,
    '--cc-btn-text': c.button_text || (outline ? btnColor : 'var(--card)'), '--cc-btn-radius': `${c.button_radius}px`,
    '--cc-btn-h-m': `${c.button_height_mobile}px`, '--cc-btn-h-d': `${c.button_height_desktop}px`,
    '--cc-btn-font-m': `${Math.max(10, Math.round(c.button_font_size * 0.8))}px`, '--cc-btn-font-d': `${c.button_font_size}px`,
  } as CSSProperties;

  return <div className="complete-card" style={vars} data-card-model="model4" data-card-finish={c.finish}>
    <Link to="/produto/$slug" params={{ slug: product.slug }} className="complete-card__link">
      <div className="complete-card__media">
        {image && <img {...responsiveImage(image, imageSizes)} alt={product.title} loading="lazy" className="size-full object-contain" />}
        {discount && c.badge_show && off !== null && <span className="complete-card__badge" aria-label={`${off}% de desconto`}>{c.badge_format === 'arrow' ? <><ArrowDown size={12} strokeWidth={2.7} aria-hidden /><span>{off}%</span></> : `-${off}%`}</span>}
      </div>
      <p data-product-title className="complete-card__title">{product.title}</p>
      {c.rating_show && rating > 0 && <p className="complete-card__rating" aria-label={`Nota ${rating.toFixed(1)} de 5, ${reviews.count} ${reviews.label}`}>
        <Stars value={rating} /><span>{rating.toFixed(1)} ({reviews.count})</span>
      </p>}
      <div className="complete-card__prices">
        {compare && <p className="complete-card__compare">{old !== null ? brl(old) : ''}</p>}
        <p data-price className="complete-card__price">{brl(product.price)}</p>
        {c.pix_show && pixCents !== null && <p className="complete-card__pix"><PixIcon size={16} color="currentColor" /><span data-price>{brl(pixCents / 100)} no Pix</span></p>}
      </div>
    </Link>
    {c.button_show && <div className="complete-card__action mt-auto">
      <button type="button" className="complete-card__button" onClick={open} aria-busy={loading} aria-label={`${c.button_label}: ${product.title}`}>
        {loading ? <Loader2 className="size-[1.25em] shrink-0 animate-spin" aria-hidden /> : <ShoppingCart className="size-[1.25em] shrink-0" aria-hidden />}
        <span className="truncate">{c.button_label}</span>
      </button>
    </div>}
    {node}
  </div>;
}
