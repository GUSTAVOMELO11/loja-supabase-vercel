import { imageSrcSet, sizedImage } from "@/lib/media-url";
import { createFileRoute, notFound } from "@tanstack/react-router";

import { SnProductPage as ProductPage } from "@/components/sn/SnProductPage";
import { getProductBySlug, getStoreSettings } from "@/lib/store.functions";
import { retryOnNetworkError } from "@/lib/retry-fetch";
import { ProductLoadError } from "@/components/sn/ProductLoadError";

export const Route = createFileRoute("/produto/$slug")({
  loader: async ({ params }) => {
    const [product, store] = await Promise.all([
      retryOnNetworkError(() => getProductBySlug({ data: { slug: params.slug } })),
      retryOnNetworkError(() => getStoreSettings({ data: { productSlug: params.slug } })),
    ]);
    if (!product) throw notFound();
    return { product, store: store! };
  },
  staleTime: 30_000,
  headers: ({ loaderData }) => loaderData?.product?.id && loaderData.store?.id ? { 'X-Storefront-Document': 'product' } : {},
  head: ({ loaderData }) => {
    const first = loaderData?.product?.media?.find((m: { type?: string }) => m.type !== "video") as { url?: string } | undefined;
    const title = loaderData?.product?.title ?? "Produto";
    const description =
      loaderData?.product?.subtitle ??
      "Compra protegida, frete grátis e entrega para todo o Brasil.";
    return {
      meta: [
        { title: `${title} | Oferta` },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "product" },
        { name: "twitter:card", content: "summary_large_image" },
        ...(first?.url?.startsWith('https://') ? [{ property: 'og:image', content: first.url }, { name: 'twitter:image', content: first.url }] : []),
      ],
      links: first?.url
        ? [{ rel: "preload", as: "image", href: sizedImage(first.url, 720), imageSrcSet: imageSrcSet(first.url), imageSizes: "(min-width: 520px) 520px, 100vw", fetchPriority: "high" }]
        : [],
    };
  },
  notFoundComponent: () => (
    <div className="grid min-h-screen place-items-center px-6 text-center">
      <div>
        <h1 className="text-[20px] font-extrabold">Produto não encontrado</h1>
        <p className="mt-2 text-[13.5px] text-muted-foreground">
          Este produto saiu do ar ou o endereço está incorreto.
        </p>
      </div>
    </div>
  ),
  errorComponent: ({ reset }) => <ProductLoadError reset={reset} />,
  component: ProductRoute,
});

function ProductRoute() {
  const { product, store } = Route.useLoaderData();
  return <ProductPage product={product} store={store} />;
}
