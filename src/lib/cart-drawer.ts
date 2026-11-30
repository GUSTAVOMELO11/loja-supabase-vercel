/**
 * Carrinho: aparência do Carrinho Lateral Clean em `home.cart_drawer`.
 * É o único carrinho da loja; `model` antigo ("legacy") é aceito em rascunhos salvos, mas ignorado.
 * Só apresentação: lê as mesmas linhas do rascunho único do checkout.
 * Arquivo seguro para navegador e servidor.
 */
import { z } from 'zod';
import { findCombo, variantImage, variantPricing, type Product } from './product-types';
import { cartItemKey, type CartItem } from './cart-items';
import { selectedShippingOption, shippingOptions, type StoreShippingSettings } from './shipping';

const hex = z.string().regex(/^#[0-9a-f]{6}$/i);
const int = (min: number, max: number) => z.number().int().min(min).max(max);

export const CART_MODELS = ['legacy', 'clean'] as const;
export type CartModel = (typeof CART_MODELS)[number];
export const CONTINUE_STYLES = ['link', 'outline', 'hidden'] as const;
export type ContinueStyle = (typeof CONTINUE_STYLES)[number];

export const cartDrawerSchema = z.object({
  model: z.enum(CART_MODELS).optional(),
  clean_version: z.literal(1).optional(),
  panel_bg: hex.optional(),
  card_bg: hex.optional(),
  title_color: hex.optional(),
  text_color: hex.optional(),
  button_bg: hex.optional(),
  button_text: hex.optional(),
  button_radius: int(0, 32).optional(),
  card_radius: int(0, 28).optional(),
  border_color: hex.optional(),
  border_width: int(0, 3).optional(),
  card_padding: int(8, 24).optional(),
  card_gap: int(6, 24).optional(),
  show_description: z.boolean().optional(),
  show_shipping: z.boolean().optional(),
  notice_enabled: z.boolean().optional(),
  notice_text: z.string().max(300).optional(),
  notice_free_shipping_only: z.boolean().optional(),
  show_pix_offer: z.boolean().optional(),
  shipping_color: hex.optional(),
  continue_style: z.enum(CONTINUE_STYLES).optional(),
  continue_color: hex.optional(),
  continue_enabled: z.boolean().optional(),
  continue_radius: int(0, 32).optional(),
  continue_border_width: int(0, 6).optional(),
});

export type CartDrawerConfig = z.infer<typeof cartDrawerSchema>;
export type CartDrawerLook = { [K in Exclude<keyof CartDrawerConfig, 'model' | 'clean_version'>]-?: NonNullable<CartDrawerConfig[K]> };

export const CART_DRAWER_DEFAULTS: CartDrawerLook = {
  panel_bg: '#f7f7fa',
  card_bg: '#ffffff',
  title_color: '#202027',
  text_color: '#6b7280',
  button_bg: '#440125',
  button_text: '#ffffff',
  button_radius: 16,
  card_radius: 14,
  border_color: '#e5e7eb',
  border_width: 1,
  card_padding: 14,
  card_gap: 12,
  show_description: true,
  show_shipping: true,
  notice_enabled: false,
  notice_text: 'Sucesso! Você ganhou frete grátis!',
  notice_free_shipping_only: true,
  show_pix_offer: true,
  shipping_color: '#15803d',
  continue_style: 'link',
  continue_color: '#440125',
  continue_enabled: true,
  continue_radius: 16,
  continue_border_width: 2,
};

/** O carrinho anterior foi retirado: toda loja usa o Carrinho Lateral Clean. */
export function cartModel(_cfg?: CartDrawerConfig | undefined): CartModel {
  return 'clean';
}

export function cartDrawerClean(_cfg?: CartDrawerConfig | undefined): boolean {
  return true;
}

export function resolveCartLook(cfg: CartDrawerConfig | undefined): CartDrawerLook {
  const out = { ...CART_DRAWER_DEFAULTS };
  if (!cfg) return out;
  for (const key of Object.keys(out) as Array<keyof CartDrawerLook>) {
    const v = cfg[key];
    if (v !== undefined) (out as Record<string, unknown>)[key] = v;
  }
  // Retain the merchant's older explicit "Ocultar" choice when opening the new controls.
  if (cfg.continue_enabled === undefined && cfg.continue_style === 'hidden') out.continue_enabled = false;
  return out;
}

/** Mesmo limite da janela de opções: estoque da escolha, no máximo 20. */
export function cartMaxQuantity(product: Pick<Product, 'price' | 'previous_price' | 'stock' | 'variants' | 'variant_combos'>, variant: Record<string, string>): number {
  return Math.max(1, Math.min(variantPricing(product, variant).stock || 1, 20));
}

/** Estoque compartilhado entre escolhas sem estoque próprio; exclui só a linha editada. */
export function cartAvailableQuantity(product: Product, variant: Record<string, string>, items: CartItem[]): number {
  const selected = { slug: product.slug, variant };
  const ownStock = findCombo(product, variant)?.stock != null;
  const others = items.filter(i => i.slug === product.slug && cartItemKey(i) !== cartItemKey(selected) && (!ownStock && findCombo(product, i.variant)?.stock == null));
  const used = others.reduce((s, i) => s + i.quantity, 0);
  return Math.max(0, Math.min(20, variantPricing(product, variant).stock - used));
}

export function clampCartQuantity(quantity: number, max: number): number {
  if (!Number.isFinite(quantity)) return 1;
  return Math.max(1, Math.min(Math.floor(quantity), max));
}

/** Todas as variações cadastradas escolhidas (produto sem variações = completo). */
export function selectionComplete(product: Pick<Product, 'variants'>, selection: Record<string, string> | undefined): boolean {
  return (product.variants ?? []).every((g) => !!selection?.[g.name]);
}

/** "Voltagem: 127V" — rótulos reais das opções escolhidas; nada inventado. */
export function cartVariantLines(product: Pick<Product, 'variants'>, variant: Record<string, string>): string[] {
  return (product.variants ?? []).flatMap((group) => {
    const value = variant[group.name];
    if (!value) return [];
    const option = group.options.find((o) => o.value === value);
    return option ? [`${group.label}: ${option.label}`] : [];
  });
}

/** Same selected/default method as checkout; an unselected method is not advertised as free. */
export function cartShipping(settings?: StoreShippingSettings, selectedId?: string): { free: boolean; price: number; pending?: boolean } {
  const shipping = selectedShippingOption(shippingOptions(undefined, settings), settings, selectedId);
  return shipping ? { free: shipping.price === 0, price: shipping.price } : { free: false, price: 0, pending: true };
}

export type CartLine = { image: string | undefined; name: string; variantLines: string[]; unitPrice: number; quantity: number; maxQuantity: number; subtotal: number; total: number };

/** Linha do carrinho com o mesmo cálculo do checkout: preço da variante × quantidade + frete. */
export function cartLine(product: Product, variant: Record<string, string>, quantity: number, settings?: StoreShippingSettings, selectedId?: string): CartLine {
  const maxQuantity = cartMaxQuantity(product, variant);
  const qty = clampCartQuantity(quantity, maxQuantity);
  const unitPrice = variantPricing(product, variant).price;
  const subtotal = Number((unitPrice * qty).toFixed(2));
  const total = Number((subtotal + cartShipping(settings, selectedId).price).toFixed(2));
  return {
    image: variantImage(product, variant) ?? product.media.find((m) => m.type === 'image')?.url,
    name: product.name || product.title,
    variantLines: cartVariantLines(product, variant),
    unitPrice,
    quantity: qty,
    maxQuantity,
    subtotal,
    total,
  };
}

export const SIDE_CART_OPEN_EVENT = 'loja:side-cart-open';

/** Abre o Carrinho Lateral Clean montado na página (mesmo painel para cabeçalho e botões). */
export function openSideCart() {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(SIDE_CART_OPEN_EVENT));
}

/** Item da prévia do editor: produto real selecionado, primeira opção disponível de cada variação, 1 unidade. */
export function cartPreviewItem(product: Product): { product: Product; variant: Record<string, string>; quantity: number } {
  const variant: Record<string, string> = {};
  for (const group of product.variants ?? []) {
    const option = group.options.find((o) => o.sold_out !== true) ?? group.options[0];
    if (option) variant[group.name] = option.value;
  }
  return { product, variant, quantity: 1 };
}

/** Padrão aprovado para a Praxis; o marcador mantém edições futuras do lojista. */
export function prepareCleanCart<T extends CartDrawerConfig | undefined>(cfg: T, storeId: string): CartDrawerConfig | undefined {
  if (storeId !== 'eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8' || cfg?.clean_version === 1) return cfg;
  return { ...cfg, clean_version: 1, model: 'clean', panel_bg: '#ffffff', card_bg: '#ffffff', title_color: '#202024', text_color: '#62626b', button_bg: '#e32636', button_text: '#ffffff', card_radius: 14, border_color: '#e5e7eb', border_width: 1, card_padding: 14, card_gap: 12, continue_color: '#202024', continue_style: 'link' };
}
