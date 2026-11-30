import { Eye, Loader2, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { CustomPageBridge } from './ProductCustomPagePanel';

/** Prévia usa o rascunho autenticado; publicar aplica a mesma ordem na vitrine. */
export function ProductPageDraftActions({ bridge, productSlug }: {
  bridge: Pick<CustomPageBridge, 'dirty' | 'publishing' | 'onPublish' | 'onPreviewInEditor'>;
  productSlug: string;
}) {
  return <>
    <Button type="button" variant="outline" size="sm" className="h-9" aria-label="Ver prévia das alterações" title="Ver o produto com as seções do rascunho" onClick={() => bridge.onPreviewInEditor(productSlug)}>
      <Eye size={15} /><span className="hidden sm:inline">Ver prévia</span>
    </Button>
    <Button type="button" size="sm" className="h-9" aria-label="Publicar alterações das seções" title="Publicar as alterações pendentes do Editor Visual" disabled={!bridge.dirty || bridge.publishing} onClick={bridge.onPublish}>
      {bridge.publishing ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />}<span className="hidden sm:inline">{bridge.publishing ? 'Publicando…' : 'Publicar alterações'}</span>
    </Button>
  </>;
}
