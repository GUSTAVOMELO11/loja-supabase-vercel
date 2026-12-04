import { createFileRoute } from "@tanstack/react-router";

import { SnHome } from "@/components/sn/SnHome";
import { getStoreSettings, listActiveProducts } from "@/lib/store.functions";
import { ROOT_STOREFRONT_ID } from "@/lib/storefront-urls";

export const Route = createFileRoute("/")({
  loader: async () => {
    const [settings, catalog] = await Promise.all([
      getStoreSettings({ data: { storefrontOnly: true } }),
      listActiveProducts({ data: { storeId: ROOT_STOREFRONT_ID } }),
    ]);
    const store = settings!;
    // Never expose a catalog when the installation's store is unavailable.
    const products = store?.id === ROOT_STOREFRONT_ID ? catalog : [];
    return { store, products };
  },
  headers: ({ loaderData }) => loaderData?.store?.id ? { 'X-Storefront-Document': 'home' } : {},
  head: () => ({
    links: [{ rel: 'canonical', href: '/' }],
    meta: [
      { title: "Loja oficial | Ofertas e mais vendidos" },
      {
        name: "description",
        content:
          "Confira os mais vendidos com frete grátis, compra protegida e entrega para todo o Brasil.",
      },
      { property: "og:title", content: "Loja oficial | Ofertas e mais vendidos" },
      {
        property: "og:description",
        content: "Os mais vendidos com frete grátis e compra protegida para todo o Brasil.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  errorComponent: () => (
    <div className="grid min-h-screen place-items-center px-6 text-center">
      <p className="text-[14px] text-muted-foreground">
        Não conseguimos carregar a loja agora. Atualize a página.
      </p>
    </div>
  ),
  component: Home,
});

function Home() {
  const { store, products } = Route.useLoaderData();
  return <SnHome store={store} products={products} />;
}
