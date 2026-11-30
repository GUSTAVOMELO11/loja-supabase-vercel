import { z } from "zod";

export const MAX_CART_LINES = 20;
export const cartItemSchema = z.object({
  slug: z.string().min(1).max(200),
  quantity: z.number().int().min(1).max(20),
  variant: z.record(z.string().max(100), z.string().max(200)),
});
export const cartItemsSchema = z.array(cartItemSchema).min(1).max(MAX_CART_LINES);
export type CartItem = z.infer<typeof cartItemSchema>;

/** Identidade estável: a mesma escolha se soma, voltagens/cores distintas ficam separadas. */
export function cartItemKey(item: Pick<CartItem, "slug" | "variant">): string {
  return JSON.stringify([
    item.slug,
    Object.entries(item.variant).sort(([a], [b]) => a.localeCompare(b)),
  ]);
}

/** Lê também o rascunho antigo, sem criar um segundo carrinho. */
export function draftCartItems(
  draft:
    | { items?: CartItem[]; slug: string; quantity: number; variant: Record<string, string> }
    | null
    | undefined,
): CartItem[] {
  if (!draft) return [];
  if (Array.isArray(draft.items)) return draft.items;
  return draft.slug ? [{ slug: draft.slug, quantity: draft.quantity, variant: draft.variant }] : [];
}

export function withCartItems<
  T extends { slug: string; quantity: number; variant: Record<string, string> },
>(draft: T, items: CartItem[]): T & { items: CartItem[] } {
  return {
    ...draft,
    items,
    slug: items[0]?.slug ?? "",
    quantity: items[0]?.quantity ?? 1,
    variant: items[0]?.variant ?? {},
  };
}
