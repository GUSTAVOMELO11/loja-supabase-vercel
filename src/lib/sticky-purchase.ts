import { z } from 'zod';
import type { ProductPurchaseConfig } from './product-purchase';
import { resolveActivePurchase } from './product-purchase';

const color = z.string().regex(/^#[0-9a-f]{6}$/i);
const size = (min: number, max: number) => z.number().int().min(min).max(max);
export const stickyPurchaseSchema = z.object({
  enabled: z.boolean().optional(), mobile: z.boolean().optional(), desktop: z.boolean().optional(),
  action: z.enum(['buy', 'cart']).optional(), text: z.string().max(40).optional(),
  background: color.optional(), button_bg: color.optional(), button_color: color.optional(),
  price_color: color.optional(), compare_color: color.optional(),
  price_show: z.boolean().optional(), compare_show: z.boolean().optional(),
  price_size: size(12, 36).optional(), compare_size: size(10, 24).optional(), button_size: size(12, 24).optional(),
  price_weight: size(400, 800).optional(), compare_weight: size(400, 800).optional(), button_weight: size(400, 800).optional(),
  button_height: size(36, 80).optional(), button_width: size(100, 360).optional(), button_radius: size(0, 40).optional(),
  height: size(60, 160).optional(), padding_x: size(8, 40).optional(), padding_y: size(4, 32).optional(), gap: size(4, 32).optional(),
});
export type StickyPurchaseConfig = z.infer<typeof stickyPurchaseSchema>;
export type ResolvedStickyPurchase = { [K in keyof StickyPurchaseConfig]-?: NonNullable<StickyPurchaseConfig[K]> };
export function resolveStickyPurchase(cfg: StickyPurchaseConfig | undefined, purchase?: ProductPurchaseConfig) {
  const look = resolveActivePurchase(purchase);
  return {
    enabled: true, mobile: true, desktop: true, action: 'buy' as 'buy' | 'cart', text: 'Comprar Agora',
    background: 'var(--card)', button_bg: look.buy_bg, button_color: look.buy_color,
    price_color: look.price_color, compare_color: look.compare_color,
    price_show: true, compare_show: true, price_size: 20, compare_size: 12, button_size: 16,
    price_weight: look.price_weight, compare_weight: 400, button_weight: 700,
    button_height: 46, button_width: 170, button_radius: 8,
    height: 76, padding_x: 20, padding_y: 14, gap: 16,
    ...Object.fromEntries(Object.entries(cfg ?? {}).filter(([, v]) => v !== undefined)),
  } as ResolvedStickyPurchase;
}