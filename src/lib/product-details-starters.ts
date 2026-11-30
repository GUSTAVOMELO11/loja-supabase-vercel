import type { Product } from "./product-types";
import type { ProductPages } from "./product-custom-page";
import { prepareLlp20EditorPage, resolveLlp20ProductPage } from "./llp20-product-page";
import { isPenteadeiraProduct, preparePenteadeiraEditorPage } from './penteadeira-product-page';
import {
  isPetitLandingProduct,
  preparePetitEditorPage,
  resolvePetitProductPage,
} from "./petit-product-page";

type PageProduct = Pick<Product, "id" | "slug" | "media">;

/** Conteúdo aprovado por cadastro; nunca troca o modelo de compra ou a descrição de outros produtos. */
export function resolveProductDetailsStarter(
  pages: ProductPages | undefined | null,
  storeId: string,
  product: PageProduct,
) {
  // A loja só mostra a configuração publicada; a importação de um rascunho antigo não publica.
  if (isPenteadeiraProduct(storeId, product)) return pages?.[product.id] ?? null;
  return isPetitLandingProduct(storeId, product)
    ? resolvePetitProductPage(pages, storeId, product)
    : resolveLlp20ProductPage(pages, storeId, product);
}

export function prepareProductDetailsStarter(
  pages: ProductPages | undefined | null,
  storeId: string,
  product: PageProduct,
) {
  if (isPenteadeiraProduct(storeId, product)) return preparePenteadeiraEditorPage(pages, storeId, product);
  return isPetitLandingProduct(storeId, product)
    ? preparePetitEditorPage(pages, storeId, product)
    : prepareLlp20EditorPage(pages, storeId, product);
}
