import { lazy, Suspense, useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import type { Product, StoreSettings } from '@/lib/product-types';
import { getProductBySlug, getStoreSettings } from '@/lib/store.functions';
import { cartDrawerClean } from '@/lib/cart-drawer';
import { addToCartDirect } from '@/lib/side-cart';
import { useNavigate } from '@tanstack/react-router';

// A janela de opções só é baixada quando o cliente toca no botão, mantendo a vitrine leve.
const BuySheet = lazy(() => import('@/components/product/BuySheet').then(m => ({ default: m.BuySheet })));

/**
 * Botão de carrinho dos cards da vitrine: busca o produto completo e abre a janela de opções
 * existente (modo carrinho), então variantes, estoque e carrinho seguem as regras atuais.
 * Na pré-visualização do editor nunca altera o carrinho.
 */
export function useCardCartSheet(slug: string, preview: boolean) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [sheet, setSheet] = useState<{ product: Product; store?: StoreSettings } | null>(null);
  const [loading, setLoading] = useState(false);

  // Confirma ao cliente quando a janela de opções realmente coloca o produto no carrinho.
  useEffect(() => {
    if (!sheet || cartDrawerClean(sheet.store?.home?.cart_drawer)) return; // o Carrinho Lateral Clean já mostra o item
    const added = () => toast.success('Produto adicionado ao carrinho.');
    window.addEventListener('loja:cart-change', added);
    return () => window.removeEventListener('loja:cart-change', added);
  }, [sheet]);

  async function open() {
    if (preview) { toast('Na pré-visualização o botão não altera o carrinho. Ele funciona na loja publicada.'); return; }
    if (loading) return;
    setLoading(true);
    try {
      const [full, store] = await Promise.all([
        queryClient.fetchQuery({ queryKey: ['checkout-product', slug], staleTime: 60_000, queryFn: () => getProductBySlug({ data: { slug } }) }),
        queryClient.fetchQuery({ queryKey: ['checkout-store', slug], staleTime: 60_000, queryFn: () => getStoreSettings({ data: { productSlug: slug } }) }),
      ]);
      if (!full) { toast.error('Este produto não está disponível no momento.'); return; }
      // Sem janela de opções: adiciona direto ao carrinho; se faltar escolher variante, abre a página do produto.
      if (addToCartDirect(full, store ?? undefined, 1, {})) {
        if (!cartDrawerClean(store?.home?.cart_drawer)) toast.success('Produto adicionado ao carrinho.');
        return;
      }
      void navigate({ to: '/produto/$slug', params: { slug } });
    } catch {
      toast.error('Não conseguimos abrir as opções agora. Tente novamente.');
    } finally {
      setLoading(false);
    }
  }

  const node = sheet ? <Suspense fallback={null}>
    <BuySheet product={sheet.product} {...(sheet.store ? { store: sheet.store } : {})} open mode="cart" onClose={() => setSheet(null)} />
  </Suspense> : null;

  return { open, loading, node };
}
