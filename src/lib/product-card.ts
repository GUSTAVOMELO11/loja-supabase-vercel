import type { CompleteCardStyle } from './home-sections';
import { resolvePaymentMethods } from './payment-methods';
import { pixOffer, savingsPercent } from './product-purchase';
import { withPaymentConditions } from './store-discounts';
import type { StoreSettings } from './product-types';

/**
 * Modelo 4 — Card Completo (vitrines da página inicial). Só aparência: preço, desconto,
 * Pix e avaliações vêm do cadastro e das regras de pagamento da loja, nunca deste objeto.
 */
type ColorKeys = 'bg' | 'border' | 'section_bg' | 'badge_bg' | 'badge_text' | 'title_color' | 'compare_color' | 'price_color' | 'pix_color' | 'button_color' | 'button_text' | 'button_bg';
export type ResolvedCompleteCard = { [K in Exclude<keyof CompleteCardStyle, ColorKeys | 'finish_version'>]-?: NonNullable<CompleteCardStyle[K]> } & Pick<CompleteCardStyle, ColorKeys | 'finish_version'>;

/** Padrões da referência: card branco, borda fina, cantos suaves, 2 colunas no celular e 4 no computador (layout da seção). */
export const COMPLETE_CARD_DEFAULTS = {
  finish: 'standard', badge_format: 'percent',
  border_width: 1, radius: 14, shadow: 'soft', padding: 12,
  badge_show: true, rating_show: true, pix_show: true, button_show: true,
  title_size_mobile: 13, title_size_desktop: 17, price_size_mobile: 18, price_size_desktop: 26,
  button_label: 'Adicionar', button_style: 'outline', button_radius: 6, button_height_mobile: 34, button_height_desktop: 44, button_font_size: 15,
} as const;

/** Apply the requested appearance once, retaining later manual/off choices. */
export function prepareCollectionCardFinish<T extends Pick<StoreSettings, 'id' | 'home'>>(store: T): T {
  if (store.id !== 'eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8' || !store.home?.sections) return store;
  const sections = store.home.sections.map(section => {
    if (section.type !== 'featured-collection' || section.card_model !== 'model4' || section.card_style?.finish_version === 1) return section;
    const c = section.card_style ?? {};
    return { ...section, card_style: { ...c, finish_version: 1 as const, finish: c.finish ?? 'luminous' as const, badge_format: c.badge_format ?? 'arrow' as const,
      badge_bg: !c.badge_bg || c.badge_bg.toLowerCase() === '#4a3b2b' ? '#b35309' : c.badge_bg,
      badge_text: c.badge_text || '#ffffff', button_color: c.button_color || '#b35309',
      button_radius: c.button_radius === undefined || c.button_radius === 3 ? 8 : c.button_radius,
    } };
  });
  return sections.every((section, i) => section === store.home!.sections![i]) ? store : { ...store, home: { ...store.home, sections } };
}

export function resolveCompleteCard(style: CompleteCardStyle | undefined): ResolvedCompleteCard {
  const out: Record<string, unknown> = { ...COMPLETE_CARD_DEFAULTS };
  for (const [k, v] of Object.entries(style ?? {})) if (v !== undefined && v !== '') out[k] = v;
  if (!String(out['button_label'] ?? '').trim()) out['button_label'] = COMPLETE_CARD_DEFAULTS.button_label;
  return out as ResolvedCompleteCard;
}

export const CARD_SHADOWS: Record<'none' | 'soft' | 'medium', string> = {
  none: 'none',
  soft: '0 4px 18px -10px color-mix(in oklab, var(--foreground) 18%, transparent)',
  medium: '0 10px 28px -12px color-mix(in oklab, var(--foreground) 30%, transparent)',
};

type CardProduct = { price: number; previous_price: number; sections?: unknown };
type CardStore = { checkout?: { payment_methods?: unknown } | null; home?: unknown };

/** Desconto (percentual real) e valor no Pix só quando há desconto Pix configurado. */
export function cardPricing(product: CardProduct, store: CardStore | undefined) {
  const price = Number(product.price) || 0;
  const previous = Number(product.previous_price) || 0;
  const off = savingsPercent(price, previous);
  const pay = withPaymentConditions(resolvePaymentMethods(store?.checkout?.payment_methods), store?.home, product.sections);
  const pix = pixOffer(Math.round(price * 100), pay);
  return { off, compare: off !== null ? previous : null, pixCents: pix && pix.savingCents > 0 ? pix.pixCents : null };
}
