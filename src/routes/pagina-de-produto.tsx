import { createFileRoute, notFound } from "@tanstack/react-router";

import { SnProductPage as ProductPage } from "@/components/sn/SnProductPage";
import { getFeaturedProduct, getProductBySlug, getStoreSettings } from "@/lib/store.functions";
import { retryOnNetworkError } from "@/lib/retry-fetch";
import { ProductLoadError } from "@/components/sn/ProductLoadError";

// Atalho fixo para a prévia: aparece na lista de páginas da barra de endereço
// e mostra o produto de referência (ou o primeiro produto ativo).
const PREVIEW_SLUG = "mini-maquina-de-lavar-roupas-praxis-petit-1-2-kg-5-programas";

export const Route = createFileRoute("/pagina-de-produto")({
  loader: async () => {
    const product = await retryOnNetworkError(
      async () => (await getProductBySlug({ data: { slug: PREVIEW_SLUG } })) ?? (await getFeaturedProduct()),
    );
    if (!product) throw notFound();
    const store = await retryOnNetworkError(() => getStoreSettings({ data: { productSlug: product.slug } }));
    return { product, store: store! };
  },
  staleTime: 30_000,
  head: () => ({
    meta: [
      { title: "Prévia da página de produto" },
      { name: "description", content: "Visualização rápida da página de produto da loja." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Prévia da página de produto" },
      { property: "og:description", content: "Visualização rápida da página de produto da loja." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  notFoundComponent: () => (
    <div className="grid min-h-screen place-items-center px-6 text-center">
      <p className="text-[14px] text-muted-foreground">Nenhum produto ativo para mostrar.</p>
    </div>
  ),
  errorComponent: ({ reset }) => <ProductLoadError reset={reset} />,
  component: PreviewProductRoute,
});

function PreviewProductRoute() {
  const { product, store } = Route.useLoaderData();
  return <ProductPage product={product} store={store} />;
}
