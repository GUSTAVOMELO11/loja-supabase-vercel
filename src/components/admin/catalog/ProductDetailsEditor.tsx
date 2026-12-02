import { ArrowDown, ArrowUp, Copy, Eye, EyeOff, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { ProductCustomSections } from '@/components/sn/ProductCustomSections';
import { TYPE_INFO, MAX_SECTIONS, duplicateSection, moveProductSection, type ProductCustomPage, type CustomSection } from '@/lib/product-custom-page';
import { EditorSwitch } from './EditorSwitch';
import { RichTextEditor } from './RichTextEditor';
import { ProductSectionFields, type CustomPageBridge } from './ProductCustomPagePanel';

type Upload = (file: File, apply: (url: string) => void) => Promise<void>;

/** Um único campo visual: seções estruturadas primeiro, texto cadastrado abaixo. */
export function ProductDetailsEditor({ page, value, onChange, onPageChange, selectedId, onSelect, onAdd, storeId, productId, upload, bridge }: {
  page: ProductCustomPage | null;
  value: string;
  onChange: (html: string) => void;
  onPageChange: (page: ProductCustomPage) => void;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onAdd: () => void;
  storeId: string;
  productId: string;
  upload: Upload;
  bridge?: CustomPageBridge | undefined;
}) {
  const sections = page?.sections ?? [];
  const patch = (id: string, changes: Partial<CustomSection>) => {
    if (page) onPageChange({ ...page, sections: sections.map(s => s.id === id ? { ...s, ...changes } : s) });
  };
  const move = (id: string, delta: -1 | 1) => {
    if (page) onPageChange({ ...page, sections: moveProductSection(sections, id, delta) });
  };
  const blocks = bridge ? <div data-details-editor-sections="" className="space-y-3 border-b border-border p-3" style={{ background: page?.bg || undefined }}>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-xs font-semibold">Seções de Detalhes do produto</p>
      {sections.length > 0 && <EditorSwitch label="Exibir seções na loja" checked={page?.mode === 'custom'} onCheckedChange={active => page && onPageChange({ ...page, mode: active ? 'custom' : 'default' })} />}
    </div>
    {sections.map((section, index) => <section key={section.id} id={`cpe-details-${section.id}`} data-details-editor-section={section.id} className={`scroll-mt-32 rounded-lg border ${selectedId === section.id ? 'border-primary' : 'border-border'} ${section.hidden ? 'opacity-60' : ''}`}>
      <div className="flex flex-wrap items-center gap-1 border-b border-border bg-surface/60 px-2 py-1.5">
        <span className="min-w-0 flex-1 text-xs font-semibold">{section.title || TYPE_INFO[section.type].label}</span>
        {section.hidden && <span className="text-[10px] text-muted-foreground">Oculta na loja</span>}
        <Button type="button" variant="ghost" size="icon" className="size-7" aria-label="Subir seção" disabled={index === 0} onClick={() => move(section.id, -1)}><ArrowUp size={13}/></Button>
        <Button type="button" variant="ghost" size="icon" className="size-7" aria-label="Descer seção" disabled={index === sections.length - 1} onClick={() => move(section.id, 1)}><ArrowDown size={13}/></Button>
        <Button type="button" variant="ghost" size="icon" className="size-7" aria-label={section.hidden ? 'Mostrar seção' : 'Ocultar seção'} onClick={() => patch(section.id, { hidden: !section.hidden })}>{section.hidden ? <EyeOff size={13}/> : <Eye size={13}/>}</Button>
        <Button type="button" variant="outline" size="sm" className="h-7 text-xs" onClick={() => onSelect(selectedId === section.id ? null : section.id)}><Pencil size={12}/>{selectedId === section.id ? 'Concluir edição' : 'Editar seção'}</Button>
        <Button type="button" variant="ghost" size="icon" className="size-7" aria-label="Duplicar seção" disabled={sections.length >= MAX_SECTIONS || section.type === 'service_locator'} onClick={() => { if (page) onPageChange({ ...page, sections: duplicateSection(sections, section.id) }); }}><Copy size={13}/></Button>
        <Button type="button" variant="ghost" size="icon" className="size-7 text-destructive" aria-label="Excluir seção" onClick={() => { if (page && confirm(`Excluir esta seção de Detalhes do produto?`)) { onPageChange({ ...page, sections: sections.filter(s => s.id !== section.id) }); if (selectedId === section.id) onSelect(null); toast.success('Seção removida do rascunho. Publique as alterações para atualizar a loja.'); } }}><Trash2 size={13}/></Button>
      </div>
      <div className="p-3" data-details-editor-preview="">
        <ProductCustomSections sections={[section]} area={page ? { finish: page.finish } : null} preview assistance={{ storeId, productId }} />
        {section.type === 'faq' && !section.items?.length && <p className="text-xs text-muted-foreground">Perguntas frequentes: adicione suas perguntas e respostas em “Editar seção”.</p>}
      </div>
      {selectedId === section.id && <div className="border-t border-border"><ProductSectionFields key={section.id} section={section} storeId={storeId} productId={productId} upload={upload} onBack={() => onSelect(null)} patch={changes => patch(section.id, changes)} /></div>}
    </section>)}
    <Button type="button" variant="outline" className="w-full" disabled={sections.length >= MAX_SECTIONS} onClick={onAdd}><Plus size={14}/>Adicionar seção em Detalhes do produto</Button>
    {sections.length > 0 && <p className="text-[11px] text-muted-foreground">Texto já cadastrado no produto</p>}
  </div> : null;

  return <div role="group" aria-label="Editor de Detalhes do produto" data-product-details-editor="">
    <RichTextEditor value={value} onChange={onChange} onUploadImage={upload} onUploadVideo={upload} beforeContent={blocks} editorLabel="Texto existente de Detalhes do produto" />
    {bridge && <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
      <span>As seções ficam no rascunho. Publique para atualizar a loja.</span>
      <Button type="button" size="sm" disabled={!bridge.dirty || bridge.publishing} onClick={bridge.onPublish}>{bridge.publishing ? 'Publicando…' : 'Publicar alterações'}</Button>
    </div>}
  </div>;
}
