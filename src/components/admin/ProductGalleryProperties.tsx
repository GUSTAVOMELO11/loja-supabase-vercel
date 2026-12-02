import { HexColorInput } from '@/components/admin/HexColorInput';
import { GalleryBadgeProperties } from '@/components/admin/GalleryBadgeProperties';
import { Slider } from '@/components/ui/slider';
import type { HomeSettings } from '@/lib/product-types';
import { GALLERY_THUMB_ACCENT, resolveGalleryCard, type GalleryCard } from '@/lib/product-gallery';

function Num({label, value, min, max, onChange}: {label: string; value: number; min: number; max: number; onChange: (v: number) => void}) {
  return <label className="block space-y-2 text-xs font-medium"><span>{`${label} · ${value}px`}</span><Slider aria-label={label} value={[value]} min={min} max={max} step={1} onValueChange={v => onChange(v[0] ?? value)}/></label>;
}

function Color({label, value, onChange}: {label: string; value: string; onChange: (v: string) => void}) {
  return <label className="block space-y-2 text-xs font-medium"><span>{label}</span>
    <div className="flex gap-2">
      <input type="color" aria-label={label} value={value} onChange={e => onChange(e.target.value)} className="size-8 cursor-pointer rounded border border-input bg-background"/>
      <HexColorInput label={label} value={value} onChange={onChange} className="flex-1"/>
    </div>
  </label>;
}

/** Painel "Galeria de imagens e vídeos": fotos vêm do cadastro; aqui só o card visual. */
export function ProductGalleryProperties({home, setHome, product}: {home: HomeSettings; setHome: (patch: Partial<HomeSettings>) => void; product?: {id: string; name: string} | undefined}) {
  const raw = home.product_gallery;
  const c = resolveGalleryCard(raw);
  const set = (patch: Partial<GalleryCard>) => setHome({product_gallery: {...(raw ?? {}), layout: 'thumbs', card: {...(raw?.card ?? {}), ...patch}}});
  const accent = raw?.thumb_accent ?? GALLERY_THUMB_ACCENT;
  return <div className="space-y-5">
    <div><h2 className="text-sm font-semibold">Galeria de imagens e vídeos</h2><p className="mt-1 text-xs text-muted-foreground">As fotos e vídeos vêm do cadastro do produto. Aqui você ajusta só o card ao redor da imagem.</p></div>
    <section className="space-y-3 border-t border-border pt-4">
      <h3 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Modelo da galeria</h3>
      <p className="rounded-md border border-border bg-secondary px-3 py-2 text-xs font-medium">Com miniaturas — padrão</p>
      <p className="text-[11px] text-muted-foreground">Foto grande com setas, contador e miniaturas deslizáveis abaixo. Com uma única foto, setas e miniaturas ficam ocultas.</p>
      <Color label="Destaque da miniatura selecionada" value={accent} onChange={v => setHome({product_gallery: {...(raw ?? {}), layout: 'thumbs', thumb_accent: v}})}/>
    </section>
    <section className="space-y-4 border-t border-border pt-4">
      <h3 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Card da imagem</h3>
      <p className="text-[11px] text-muted-foreground">A foto fica sempre dentro do card. A cor da borda também vale para as miniaturas.</p>
        <Color label="Cor de fundo do card" value={c.bg} onChange={v => set({bg: v})}/>
        <Color label="Cor da borda" value={c.border_color} onChange={v => set({border_color: v})}/>
        <Num label="Espessura da borda" value={c.border_width} min={0} max={6} onChange={v => set({border_width: v})}/>
        <Num label="Arredondamento dos cantos" value={c.radius} min={0} max={40} onChange={v => set({radius: v})}/>
    </section>
    <GalleryBadgeProperties home={home} setHome={setHome} product={product}/>
  </div>;
}
