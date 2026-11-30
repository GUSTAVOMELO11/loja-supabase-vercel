import type { ReactNode } from 'react';
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ArrowDown, ArrowUp, ChevronRight, Eye, EyeOff, GripVertical, Layers, LockKeyhole, MapPin, ShieldCheck, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { HomeSettings } from '@/lib/product-types';
import { productSections, type EditorSection } from '@/lib/theme-editor-registry';
import { INFO_ANCHORS, INFO_SECTION_ID, anchorFromOrder, infoPosition, moveInfoAnchor, type ProductInfoConfig } from '@/lib/product-info';
import { LOCATOR_LABEL, LOCATOR_SECTION_ID, locatorAnchorFromOrder, locatorPosition, moveLocatorAnchor, productSectionOrderWithLocator, type ProductLocatorConfig } from '@/lib/product-locator';

function Row({ id, label, movable, children }: { id: string; label: string; movable: boolean; children: (handle: ReactNode) => ReactNode }) {
  const s = useSortable({ id, disabled: { draggable: !movable, droppable: false } });
  const handle = movable
    ? <Button variant="ghost" size="icon" className="size-7 shrink-0 touch-none" aria-label={`Arrastar ${label}`} title="Arraste para mudar a posição" {...s.attributes} {...s.listeners}><GripVertical size={13} /></Button>
    : <LockKeyhole size={11} className="ml-2 shrink-0 text-muted-foreground" aria-label="Estrutura protegida" />;
  return <div ref={s.setNodeRef} style={{ transform: CSS.Transform.toString(s.transform), transition: s.transition }} className={s.isDragging ? 'relative z-10 rounded-md bg-secondary shadow-md' : ''}>{children(handle)}</div>;
}

/**
 * Lista de seções da Página de produto: blocos fixos protegidos + seções opcionais móveis/ocultáveis/excluíveis
 * ("Informações e Garantias" e "Localizar Assistência Técnica").
 */
export function ProductSectionsTree({ home, selected, onSelect, setHome, onDeleted }: { home: HomeSettings; selected: string; onSelect: (s: EditorSection) => void; setHome: (patch: Partial<HomeSettings>) => void; onDeleted: () => void }) {
  const cfg = home.product_info;
  const loc = home.product_locator;
  const ids = productSectionOrderWithLocator(productSections.map(s => s.id), cfg, loc);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const patchInfo = (values: Partial<ProductInfoConfig>) => setHome({ product_info: { ...cfg, ...values } });
  const patchLocator = (values: Partial<ProductLocatorConfig>) => { if (loc) setHome({ product_locator: { ...loc, ...values } }); };
  function end(e: DragEndEvent) {
    if (!e.over || e.active.id === e.over.id) return;
    const next = arrayMove(ids, ids.indexOf(String(e.active.id)), ids.indexOf(String(e.over.id)));
    const patch: Partial<HomeSettings> = {};
    if (cfg?.added) patch.product_info = { ...cfg, position: anchorFromOrder(next) };
    if (loc?.added) patch.product_locator = { ...loc, position: locatorAnchorFromOrder(next) };
    setHome(patch);
  }
  const pos = infoPosition(cfg);
  const lpos = locatorPosition(loc);
  return <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={end}>
    <SortableContext items={ids} strategy={verticalListSortingStrategy}>
      {ids.map(id => {
        const s = productSections.find(x => x.id === id);
        if (!s) return null;
        const info = id === INFO_SECTION_ID, locator = id === LOCATOR_SECTION_ID;
        const hidden = info ? !!cfg?.hidden : locator ? !loc?.section.enabled : false;
        const label = info ? 'Informações e Garantias' : locator ? LOCATOR_LABEL : s.label;
        const at = info ? pos : lpos;
        const move = (offset: -1 | 1) => info ? patchInfo({ position: moveInfoAnchor(pos, offset) }) : patchLocator({ position: moveLocatorAnchor(lpos, offset) });
        const toggle = () => info ? patchInfo({ hidden: !hidden }) : loc && patchLocator({ section: { ...loc.section, enabled: hidden } });
        const remove = () => {
          const message = info
            ? 'Excluir a seção “Informações e Garantias” do rascunho? Descrição, especificações e políticas cadastradas não serão alteradas.'
            : 'Excluir a seção “Localizar Assistência Técnica” da página de produto? A seção da Página inicial e as páginas personalizadas não serão alteradas.';
          if (!window.confirm(message)) return;
          setHome(info ? { product_info: undefined } : { product_locator: undefined });
          onDeleted();
        };
        return <Row key={id} id={id} label={label} movable={info || locator}>{handle => <div className={`flex min-w-0 items-center rounded-md ${selected === id ? 'bg-secondary' : ''}`}>
          {handle}
          <Button variant="ghost" className={`h-11 min-w-0 flex-1 justify-start gap-2 px-2 text-xs font-medium ${hidden ? 'opacity-50' : ''}`} onClick={() => onSelect(s)}>
            {info ? <ShieldCheck size={14} className="shrink-0 text-muted-foreground" /> : locator ? <MapPin size={14} className="shrink-0 text-muted-foreground" /> : <Layers size={14} className="shrink-0 text-muted-foreground" />}<span className="truncate">{s.label}</span>
          </Button>
          {info || locator ? <>
            <div className="flex shrink-0 flex-col">
              <Button variant="ghost" size="icon" className="size-5" aria-label={`Mover ${label} para cima`} title="Mover para cima" disabled={at === INFO_ANCHORS[0]} onClick={() => move(-1)}><ArrowUp size={11} /></Button>
              <Button variant="ghost" size="icon" className="size-5" aria-label={`Mover ${label} para baixo`} title="Mover para baixo" disabled={at === INFO_ANCHORS[INFO_ANCHORS.length - 1]} onClick={() => move(1)}><ArrowDown size={11} /></Button>
            </div>
            <Button variant="ghost" size="icon" className="size-7 shrink-0" title={hidden ? 'Exibir seção' : 'Ocultar seção'} aria-label={hidden ? `Exibir ${label}` : `Ocultar ${label}`} onClick={toggle}>{hidden ? <EyeOff size={13} /> : <Eye size={13} />}</Button>
            <Button variant="ghost" size="icon" className="size-7 shrink-0 text-destructive" title="Excluir seção" aria-label={`Excluir ${label}`} onClick={remove}><Trash2 size={13} /></Button>
          </> : <ChevronRight size={13} className="mr-2 shrink-0 text-muted-foreground" />}
        </div>}</Row>;
      })}
    </SortableContext>
  </DndContext>;
}
