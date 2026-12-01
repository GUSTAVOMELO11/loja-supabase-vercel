import { useQuery } from "@tanstack/react-query";
import { draftCartItems } from "./cart-items";
import type { CheckoutDraft } from "./checkout-store";
import { getCartProducts } from "./store.functions";

/** Uma única leitura por loja, compartilhada entre o carrinho e o checkout. */
export function useCartCatalog(storeId: string, draft: CheckoutDraft | null, enabled = true) {
  const items =
    draft && (!draft.store_id || draft.store_id === storeId) ? draftCartItems(draft) : [];
  const slugs = [...new Set(items.map((i) => i.slug))].sort();
  const query = useQuery({
    queryKey: ["cart-products", storeId, slugs.join("|")],
    enabled: enabled && !!storeId && slugs.length > 0,
    staleTime: 15_000,
    queryFn: () => getCartProducts({ data: { store_id: storeId, slugs } }),
  });
  return {
    items,
    products: query.data ?? [],
    loading: enabled && slugs.length > 0 && query.isPending,
    error: query.isError,
    loaded: query.isSuccess,
    refetch: query.refetch,
  };
}
