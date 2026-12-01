import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { toast } from 'sonner';
import { getCheckoutProduct, getStoreSettings } from '@/lib/store.functions';
import { selectionComplete } from '@/lib/cart-drawer';
import { addToCartDirect } from '@/lib/side-cart';

/** Cards load only purchase data; required choices stay on the product page. */
export function useProductCardCart(slug: string, preview: boolean) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  async function addToCart() {
    if (preview) return;
    if (loading) return;
    setLoading(true);
    try {
      const [product, store] = await Promise.all([
        queryClient.fetchQuery({ queryKey: ['cart-card-product', slug], staleTime: 15_000, queryFn: () => getCheckoutProduct({ data: { slug } }) }),
        queryClient.fetchQuery({ queryKey: ['cart-card-store', slug], staleTime: 15_000, queryFn: () => getStoreSettings({ data: { productSlug: slug, checkoutOnly: true } }) }),
      ]);
      if (!product || !store?.id) { toast.error('Este produto não está disponível no momento.'); return; }
      if (!selectionComplete(product, {})) {
        void navigate({ to: '/produto/$slug', params: { slug: product.slug } });
        return;
      }
      if (!addToCartDirect(product, store, 1, {})) toast.error('Confira a disponibilidade e a quantidade deste produto no carrinho.');
    } catch {
      toast.error('Não conseguimos adicionar o produto agora. Tente novamente.');
    } finally {
      setLoading(false);
    }
  }
  return { addToCart, loading };
}
