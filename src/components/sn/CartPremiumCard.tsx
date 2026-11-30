import type { CSSProperties } from 'react';
import { Link } from '@tanstack/react-router';
import { Loader2, ShoppingCart } from 'lucide-react';
import { brl } from '@/lib/format';
import { DEFAULT_CARD_BUTTON, type CardButton } from '@/lib/home-sections';
import type { HomeProduct } from './SnHome';
import { useCardCartSheet } from './useCardCartSheet';
import { responsiveImage } from '@/lib/media-url';

/**
 * Modelo 3 — Carrinho Premium. O botão reutiliza a janela de opções da página do produto
 * (modo carrinho): voltagem/variantes, estoque e o carrinho existente seguem as regras atuais.
 */
export function CartPremiumCard({ product, button, preview = false, imageSizes }: { product: HomeProduct; button?: CardButton | undefined; preview?: boolean | undefined; imageSizes?: string | undefined }) {
  const { open: addToCart, loading, node } = useCardCartSheet(product.slug, preview);
  const image = product.media?.find(m => m.type === 'image')?.url;
  const [priceInt, priceCents] = brl(product.price).replace(/^R\$\s?/, '').split(',');
  const label = button?.label?.trim() || DEFAULT_CARD_BUTTON.label;

  const style = {
    ...(button?.bg ? { '--cart-card-btn-bg': button.bg } : {}),
    ...(button?.text ? { '--cart-card-btn-text': button.text } : {}),
    ...(button?.icon ? { '--cart-card-btn-icon': button.icon } : {}),
    ...(button?.border_color ? { '--cart-card-btn-border': button.border_color } : {}),
    ...(button?.border_width !== undefined ? { '--cart-card-btn-border-width': `${button.border_width}px` } : {}),
    ...(button?.font_size ? { '--cart-card-btn-font': `${button.font_size}px` } : {}),
    '--cart-card-btn-height': `${button?.height ?? DEFAULT_CARD_BUTTON.height}px`,
    '--cart-card-btn-radius': `${button?.radius ?? DEFAULT_CARD_BUTTON.radius}px`,
  } as CSSProperties;

  return <div className="cart-premium-card" style={style}>
    <Link to="/produto/$slug" params={{ slug: product.slug }} className="cart-premium-card__link">
      <div className="cart-premium-card__media">{image && <img {...responsiveImage(image, imageSizes)} alt={product.title} loading="lazy" className="size-full object-contain" />}</div>
      <p data-product-title className="cart-premium-card__title">{product.title}</p>
      <p data-price className="cart-premium-card__price" aria-label={brl(product.price)}>
        <span className="cart-premium-card__currency">R$</span>
        <span className="cart-premium-card__int">{priceInt},</span>
        <span className="cart-premium-card__cents">{priceCents ?? '00'}</span>
      </p>
    </Link>
    <div className="cart-premium-card__action"><button type="button" className="cart-premium-card__button" onClick={addToCart} aria-busy={loading} aria-label={`${label}: ${product.title}`}>
      {loading ? <Loader2 className="cart-premium-card__icon animate-spin" aria-hidden /> : <ShoppingCart className="cart-premium-card__icon" aria-hidden />}
      <span>{label}</span>
    </button></div>
    {node}
  </div>;
}
