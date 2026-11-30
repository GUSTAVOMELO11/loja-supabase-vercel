import type { ReactNode } from 'react';
import type { HomeSection } from '@/lib/home-sections';
import { locatorSpacing, type ProductLocatorBlock } from '@/lib/product-locator';
import { Group, NumberField, ServiceLocatorProperties, Toggle } from './ServiceLocatorProperties';

/**
 * "Localizar Assistência Técnica" numa página de produto: os mesmos controles da Página inicial
 * + fundo em largura total e espaço acima/abaixo. Tudo vale só para esta instância.
 */
export function ProductLocatorProperties({ block, onChange, onDelete, showToggle = true, position }: {
  block: ProductLocatorBlock; onChange: (next: ProductLocatorBlock) => void; onDelete?: (() => void) | undefined; showToggle?: boolean; position?: ReactNode;
}) {
  const sp = locatorSpacing(block);
  const patchSection = (values: Partial<HomeSection>) => onChange({ ...block, section: { ...block.section, ...values } });
  return <ServiceLocatorProperties section={block.section} patch={patchSection} onDelete={onDelete} showToggle={showToggle}>
    <Group title="Posição e largura na página" open>
      {position}
      <Toggle label="Fundo em largura total" hint="No celular, o fundo vai de uma borda à outra da tela. Desligado: fica dentro das margens." value={!!block.full_bleed} change={full_bleed => onChange({ ...block, full_bleed })} />
      <NumberField label="Espaço acima da seção" value={sp.top} max={120} change={spacing_top => onChange({ ...block, spacing_top })} />
      <NumberField label="Espaço abaixo da seção" value={sp.bottom} max={120} change={spacing_bottom => onChange({ ...block, spacing_bottom })} />
    </Group>
  </ServiceLocatorProperties>;
}
