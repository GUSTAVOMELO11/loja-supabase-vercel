import { createFileRoute } from "@tanstack/react-router";

import { SnHome } from "@/components/sn/SnHome";
import { getStoreSettings, listActiveProducts } from "@/lib/store.functions";

export const Route = createFileRoute("/")({
  loader: async () => {
    const store = (await getStoreSettings({ data: { storefrontOnly: true } }))!;
    const products = store.id ? await listActiveProducts({ data: { storeId: store.id } }) : [];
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
