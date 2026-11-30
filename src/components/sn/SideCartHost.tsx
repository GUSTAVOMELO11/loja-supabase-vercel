import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { SIDE_CART_OPEN_EVENT, type CartDrawerConfig } from "@/lib/cart-drawer";
import type { Product, StoreSettings } from "@/lib/product-types";

// O painel só é baixado quando o cliente abre o carrinho, mantendo a página leve.
const SideCart = lazy(() => import("./SideCart").then((m) => ({ default: m.SideCart })));

/** Monta o Carrinho Lateral Clean da página e abre com `openSideCart()` (cabeçalho e botões). */
export function SideCartHost({ store, config, knownProduct }: { store: StoreSettings; config: CartDrawerConfig | undefined; knownProduct?: Product | undefined }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener(SIDE_CART_OPEN_EVENT, show);
    return () => window.removeEventListener(SIDE_CART_OPEN_EVENT, show);
  }, []);
  const close = useCallback(() => setOpen(false), []);
  if (!open) return null;
  return <Suspense fallback={null}><SideCart store={store} config={config} open onClose={close} knownProduct={knownProduct} /></Suspense>;
}
