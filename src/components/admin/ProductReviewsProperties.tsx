import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { purchaseModel, purchaseModelActive, resolveVision } from '@/lib/product-purchase';
import { RotateCcw } from 'lucide-react';
import { HexColorInput } from '@/components/admin/HexColorInput';
import { Button } from '@/components/ui/button';
import type { HomeSettings } from '@/lib/product-types';
import { nearTitleVisible, productReviewsSchema, resolveNearTitleReviewLook, resolveReviewColors, type ReviewColors } from '@/lib/product-reviews';

const GROUPS: { title: string; fields: [keyof ReviewColors, string][] }[] = [
  { title: 'Fundo e textos', fields: [['background', 'Fundo da seção'], ['heading', 'Nota e nomes dos clientes'], ['text', 'Textos das avaliações']] },
  { title: 'Estrelas e barras', fields: [['stars', 'Estrelas'], ['bar_fill', 'Preenchimento das barras'], ['bar_track', 'Fundo das barras']] },
  { title: 'Cards e fotos', fields: [['card', 'Fundo dos cards'], ['border', 'Borda dos cards'], ['verified', 'Selo de compra confirmada'], ['viewer', 'Fundo das fotos ampliadas']] },
  { title: 'Botões e filtro', fields: [['button', 'Fundo dos botões'], ['button_text', 'Texto dos botões'], ['filter', 'Fundo do filtro'], ['filter_text', 'Texto do filtro']] },
];

/** The reference geometry is fixed; this panel only writes its colour palette. */
export function ProductReviewsProperties({ home, setHome }: { home: HomeSettings; setHome: (patch: Partial<HomeSettings>) => void }) {
  const config = productReviewsSchema.parse(home.product_reviews ?? {});
  const colors = resolveReviewColors(config);
  const setColor = (key: keyof ReviewColors, value: string) => setHome({ product_reviews: { ...config, colors: { ...config.colors, [key]: value } } });
  return <div className="space-y-5">
    <p className="text-xs leading-relaxed text-muted-foreground">Resumo centralizado, filtro e avaliações em colunas, com fotos ampliáveis. O layout é padrão; aqui você personaliza somente as cores. Textos, notas, fotos e vídeos ficam no cadastro de cada produto.</p>
    {GROUPS.map(group => <section key={group.title} className="space-y-3 border-t pt-4"><h3 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{group.title}</h3>
      {group.fields.map(([key, label]) => <div key={key} className="space-y-1.5"><span className="text-xs font-medium">{label}</span><div className="flex gap-2">
        <input type="color" aria-label={label} value={colors[key]} onChange={event => setColor(key, event.target.value)} className="size-8 shrink-0 cursor-pointer rounded border border-input bg-background" />
        <HexColorInput label={label} value={colors[key]} onChange={value => setColor(key, value)} className="flex-1" />
      </div></div>)}
    </section>)}
    <Button type="button" variant="outline" size="sm" className="w-full text-xs" onClick={() => setHome({ product_reviews: { ...config, colors: undefined } })}><RotateCcw size={13} />Restaurar cores</Button>
  </div>;
}

/** The separate near-title summary retains its existing purchase/visibility controls. */
export function ProductRatingProperties({ home, setHome }: { home: HomeSettings; setHome: (patch: Partial<HomeSettings>) => void }) {
  const config = productReviewsSchema.parse(home.product_reviews ?? {});
  const look = resolveNearTitleReviewLook(config);
  const purchase = home.product_purchase;
  const vision = purchaseModelActive(purchase) && purchaseModel(purchase) === 'vision' ? resolveVision(purchase) : null;
  const patch = (values: NonNullable<typeof config.near_title>) => setHome({ product_reviews: { ...config, near_title: { ...config.near_title, ...values } } });
  const visible = nearTitleVisible(config, vision);
  const toggle = (label: string, value: boolean, onChange: (next: boolean) => void) => <div className="flex items-center justify-between gap-2 text-xs"><span>{label}</span><Switch aria-label={label} checked={value} onCheckedChange={onChange} /></div>;
  const number = (label: string, value: number, min: number, max: number, onChange: (n: number) => void) => <label className="block space-y-2 text-xs"><span>{label} · {value}px</span><Slider aria-label={label} value={[value]} min={min} max={max} step={1} onValueChange={values => onChange(values[0] ?? value)} /></label>;
  const color = (label: string, value: string, onChange: (value: string) => void) => <div className="space-y-1.5 text-xs"><span>{label}</span><div className="flex gap-2"><input type="color" aria-label={label} value={value} onChange={event => onChange(event.target.value)} className="size-8 rounded border" /><HexColorInput label={label} value={value} onChange={onChange} /></div></div>;
  return <div className="space-y-4"><h2 className="text-sm font-semibold">Resumo das avaliações</h2>
    <p className="text-xs text-muted-foreground">Fica junto ao nome do produto, com a mesma nota e quantidade da seção de avaliações.</p>
    {toggle('Exibir avaliação próxima ao nome do produto', visible, value => { if (vision && purchase) setHome({ product_purchase: { ...purchase, vision: { ...purchase.vision, rating_show: value } } }); else patch({ enabled: value }); })}
    <label className="block space-y-1.5 text-xs"><span>Posição</span><select aria-label="Posição" value={look.position} onChange={event => patch({ position: event.target.value as 'above' | 'below' })} className="h-8 w-full rounded border bg-background px-2"><option value="below">Abaixo do nome</option><option value="above">Acima do nome</option></select></label>
    {number('Espaço até o nome', look.spacing, 0, 32, spacing => patch({ spacing }))}
    {color('Cor da estrela', look.star_color, star_color => patch({ star_color }))}
    {number('Tamanho da estrela', look.star_size, 10, 28, star_size => patch({ star_size }))}
    {color('Cor da nota', look.rating_color, rating_color => patch({ rating_color }))}
    {number('Tamanho do texto', look.text_size, 11, 20, text_size => patch({ text_size }))}
    {toggle('Exibir quantidade de avaliações', look.show_count, show_count => patch({ show_count }))}
    {look.show_count && color('Cor da quantidade', look.count_color, count_color => patch({ count_color }))}
  </div>;
}
