import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { NewCheckout } from "@/components/checkout-new/NewCheckout";
import { useCheckoutDraft } from "@/lib/checkout-store";
import { CHECKOUT_PATH } from "@/lib/checkout-route";
import { useMetaPageView } from "@/lib/meta-pixel";
import { useUtmifyScripts } from "@/lib/utm-tracking";
import { getCheckoutProduct, getStoreSettings } from "@/lib/store.functions";

/** Enquanto CHECKOUT_PATH não apontar para cá, o checkout novo só abre para administradores (teste). */
const NEW_CHECKOUT_LIVE = (CHECKOUT_PATH as string) === "/checkout-v1";

export const Route = createFileRoute("/checkout-v1")({
  validateSearch: (s: Record<string, unknown>): { pedido?: string } => (typeof s["pedido"] === "string" && s["pedido"] ? { pedido: s["pedido"] } : {}),
  loader: async () => {
    const store = await getStoreSettings({ data: { checkoutOnly: true } });
    if (!store) throw new Error("Loja indisponível.");
    return { store };
  },
  staleTime: 60_000,
  head: () => ({
    meta: [
      { title: "Finalizar compra | Pagamento seguro" },
      { name: "description", content: "Finalize sua compra em três etapas com pagamento seguro via Pix ou cartão." },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: "Finalizar compra" },
      { property: "og:description", content: "Finalize sua compra em três etapas com pagamento seguro." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  errorComponent: () => <div className="grid min-h-screen place-items-center px-6 text-center text-[14px] text-muted-foreground">Não conseguimos abrir o checkout agora. Atualize a página.</div>,
  notFoundComponent: () => <div className="grid min-h-screen place-items-center">Checkout indisponível.</div>,
  component: NewCheckoutRoute,
});

function NewCheckoutRoute() {
  const [allowed, setAllowed] = useState<boolean | null>(NEW_CHECKOUT_LIVE ? true : null);
  useEffect(() => {
    if (NEW_CHECKOUT_LIVE) return;
    void (async () => {
      const { data } = await supabase.auth.getUser();
      if (!data.user) { setAllowed(false); return; }
      const { data: isAdmin } = await supabase.rpc("has_role", { _user_id: data.user.id, _role: "admin" });
      setAllowed(Boolean(isAdmin));
    })();
  }, []);
  if (allowed === null) return <div className="grid min-h-screen place-items-center"><Loader2 className="animate-spin text-muted-foreground" /></div>;
  if (!allowed) return <div className="grid min-h-screen place-items-center px-6 text-center">
    <div className="space-y-3"><p className="text-[14px] text-muted-foreground">Esta página ainda não está disponível.</p><Link to="/" className="text-[13px] font-semibold text-primary underline">Voltar para a loja</Link></div>
  </div>;
  return <LiveCheckout />;
}

function LiveCheckout() {
  const { store: defaultStore } = Route.useLoaderData();
  const { pedido } = Route.useSearch();
  const { draft, ready } = useCheckoutDraft();
  const fetchBySlug = useServerFn(getCheckoutProduct);
  const fetchStore = useServerFn(getStoreSettings);
  const slug = draft?.slug ?? "";
  const productQuery = useQuery({ queryKey: ["nc-purchase-product", slug], enabled: ready && !!slug, staleTime: 15_000, queryFn: () => fetchBySlug({ data: { slug } }) });
  const product = productQuery.data ?? null;
  const storeQuery = useQuery({ queryKey: ["nc-purchase-store", pedido ?? slug], enabled: ready && Boolean(pedido || slug), staleTime: 60_000, queryFn: async () => (await fetchStore({ data: { ...(pedido ? { orderNumber: pedido } : { productSlug: slug }), checkoutOnly: true } })) ?? defaultStore });
  const store = storeQuery.data ?? defaultStore;
  useMetaPageView(store.id || null);
  useUtmifyScripts(store.id || null);
  if (!ready || productQuery.isLoading || storeQuery.isLoading) return <div className="grid min-h-screen place-items-center"><Loader2 className="animate-spin text-muted-foreground" /></div>;
  if (!pedido && (!slug || !product)) return <div className="grid min-h-screen place-items-center px-6 text-center"><div className="space-y-3"><p>Seu carrinho está vazio ou contém um produto indisponível.</p><Link to="/" className="text-sm font-semibold underline">Continuar comprando</Link></div></div>;
  return <NewCheckout key={store.id} store={store} product={product} mode="live" {...(pedido ? { pedido } : {})} />;
}
