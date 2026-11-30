import type { StoreSettings } from '@/lib/product-types';
import type { StoreFooterConfig } from '@/lib/store-footer';
import { ReferenceFooter } from './ReferenceFooter';

/** Rodapé oficial da loja (modelo preto em colunas). Elementos sem conteúdo real não são exibidos. */
export function PremiumFooter({ store, footer }: { store: StoreSettings; footer: StoreFooterConfig }) {
  return <ReferenceFooter store={store} footer={footer} />;
}
