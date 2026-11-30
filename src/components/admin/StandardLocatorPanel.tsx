import { INFO_ANCHORS, type InfoAnchor } from '@/lib/product-info';
import { locatorPosition } from '@/lib/product-locator';
import type { HomeSettings } from '@/lib/product-types';
import { productSections } from '@/lib/theme-editor-registry';
import { ProductLocatorProperties } from './ProductLocatorProperties';
import { Choice } from './ServiceLocatorProperties';

const anchorLabel = (a: InfoAnchor) => `Depois de: ${productSections.find(s => s.id === a)?.label ?? a}`;

/** Página de produto padrão (todos os produtos): instância própria de "Localizar Assistência Técnica". */
export function StandardLocatorPanel({ home, setHome, onDeleted }: { home: HomeSettings; setHome: (patch: Partial<HomeSettings>) => void; onDeleted: () => void }) {
  const cfg = home.product_locator;
  if (!cfg?.added) return <p className="text-xs text-muted-foreground">Esta seção não está na página. Use “Adicionar seção” para incluí-la.</p>;
  const position = locatorPosition(cfg);
  return <div className="space-y-4">
    <p className="rounded-md bg-secondary/40 p-3 text-[11px] leading-relaxed text-muted-foreground">Vale para a página de todos os produtos. Produtos com “Localizar Assistência Técnica” na própria Página Personalizada mostram só a versão deles, sem repetir a busca.</p>
    <ProductLocatorProperties
      block={cfg}
      onChange={next => setHome({ product_locator: { ...cfg, ...next } })}
      onDelete={() => { if (window.confirm('Excluir a seção “Localizar Assistência Técnica” da página de produto? A seção da Página inicial e as páginas personalizadas não serão alteradas.')) { setHome({ product_locator: undefined }); onDeleted(); } }}
      position={<Choice label="Posição na página" value={position} options={INFO_ANCHORS.map(a => [a, anchorLabel(a)] as [string, string])} change={v => setHome({ product_locator: { ...cfg, position: v as InfoAnchor } })} />}
    />
  </div>;
}
