import { useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { Block } from '@/components/product/DescriptionBlocks';
import { sanitizeHtml } from '@/lib/sanitize-html';
import type { Product } from '@/lib/product-types';
import type { CustomSection, ProductCustomPage } from '@/lib/product-custom-page';
import { ProductCustomSections } from './ProductCustomSections';

export function ProductAccordion({ title, children, defaultOpen = false }: { title: string; children: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-sn-line">
      <button type="button" aria-expanded={open} onClick={() => setOpen(o => !o)} className="flex w-full items-center justify-between py-5 text-left">
        <span className="font-sn-display text-[20px] font-bold text-sn-ink">{title}</span>
        <ChevronDown size={20} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <div className="pb-6 text-[15px] leading-relaxed text-sn-soft">{children}</div>}
    </div>
  );
}

/** O conteúdo aprovado e a descrição cadastrada pertencem ao mesmo acordeão. */
export function ProductDetails({ product, sections = [], area = null, preview = false, assistance }: {
  product: Pick<Product, 'catalog' | 'description'>;
  sections?: CustomSection[];
  area?: Pick<ProductCustomPage, 'bg' | 'block_gap' | 'finish'> | null;
  preview?: boolean;
  assistance?: { storeId: string; productId: string } | undefined;
}) {
  const html = product.catalog?.description_html;
  if (!html && !product.description?.length && !sections.length) return null;
  return (
    <div data-product-details="">
      <ProductAccordion title="Detalhes do produto" defaultOpen>
        <ProductCustomSections sections={sections} area={area} preview={preview} assistance={assistance} />
        {html ? (
          <div
            data-product-description=""
            className="store-product-prose space-y-3 [&_h2]:mt-4 [&_h2]:text-[18px] [&_h2]:font-bold [&_h2]:text-sn-ink [&_h3]:mt-3 [&_h3]:text-[16px] [&_h3]:font-bold [&_h3]:text-sn-ink [&_img]:my-2 [&_img]:max-w-full [&_img]:rounded-lg [&_iframe]:my-2 [&_iframe]:w-full [&_iframe]:rounded-lg [&_li]:ml-5 [&_ol]:list-decimal [&_ul]:list-disc [&_a]:underline [&_video]:w-full [&_video]:rounded-lg"
            dangerouslySetInnerHTML={{ __html: sanitizeHtml(html) }}
          />
        ) : product.description?.length > 0 ? (
          <div data-product-description="" className="store-product-prose space-y-3">{product.description.map((b, i) => <Block key={i} block={b} />)}</div>
        ) : null}
      </ProductAccordion>
    </div>
  );
}
