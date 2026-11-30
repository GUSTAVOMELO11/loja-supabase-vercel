import type { ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { HexColorInput } from '@/components/admin/HexColorInput';
import { Input } from '@/components/ui/input';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import type { ProductReviewsConfig } from '@/lib/product-reviews';
import { resolveGalleryLook, type GalleryLook, type ReviewModel } from '@/lib/product-reviews-gallery';
import { FONT_OPTIONS } from '@/lib/store-fonts';

type Set = (values: Partial<ProductReviewsConfig>) => void;
const FONTS: Array<[string, string]> = [['inherit', 'Herdar fonte da loja'], ...FONT_OPTIONS.filter(f => f.id !== 'current').map(f => [f.id, f.label] as [string, string])];
const WEIGHTS: Array<[number, string]> = [[400, 'Normal'], [500, 'Médio'], [600, 'Semi'], [700, 'Negrito'], [800, 'Extra']];
const ALIGN: Array<[string, string]> = [['left', 'Esquerda'], ['center', 'Centro'], ['right', 'Direita']];
const SHADOW: Array<[number, string]> = [[0, 'Sem'], [1, 'Leve'], [2, 'Média'], [3, 'Forte']];

function Group({ title, children }: { title: string; children: ReactNode }) {
  return <details className="group border-t border-border pt-3">
    <summary className="flex cursor-pointer list-none items-center justify-between gap-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground [&::-webkit-details-marker]:hidden">{title}<ChevronDown size={14} className="transition-transform group-open:rotate-180" /></summary>
    <div className="space-y-4 pb-2 pt-3">{children}</div>
  </details>;
}

/** Miniaturas dos modelos para escolher a apresentação (os dados não mudam). */
export function ReviewModelPicker({ value, onChange }: { value: ReviewModel; onChange: (m: ReviewModel) => void }) {
  const opt = (id: ReviewModel, label: string, art: ReactNode) => (
    <button type="button" role="radio" aria-checked={value === id} aria-label={label} onClick={() => onChange(id)} className={`rounded-lg border p-2 text-left text-[11px] font-medium ${value === id ? 'border-primary ring-2 ring-primary/30' : 'border-border hover:bg-secondary'}`}>
      <div className="mb-1.5 h-20 overflow-hidden rounded-md bg-muted p-1.5">{art}</div>{label}
    </button>
  );
  const line = (w: string, cls = 'bg-muted-foreground/30') => <div className={`h-1 rounded ${cls}`} style={{ width: w }} />;
  return <div role="radiogroup" aria-label="Modelo de avaliações" className="grid grid-cols-2 gap-2">
    {opt('classic', 'Clássico', <div className="space-y-1.5"><div className="flex items-center gap-1 rounded bg-background p-1"><span className="text-[11px] font-bold">4,8</span><div className="flex-1 space-y-1">{line('70%', 'bg-warning')}{line('50%')}</div></div><div className="flex gap-1 rounded bg-background p-1"><div className="size-6 rounded bg-muted-foreground/25" /><div className="flex-1 space-y-1">{line('90%')}{line('60%')}</div></div></div>)}
    {opt('gallery', 'Avaliações Galeria Premium', <div className="space-y-1"><div className="rounded bg-background p-1 text-center"><span className="text-[10px] font-bold">4.8</span>{[90, 30, 10].map(w => <div key={w} className="mt-0.5 h-1 rounded bg-muted"><div className="h-1 rounded bg-warning" style={{ width: `${w}%` }} /></div>)}</div><div className="rounded bg-background p-1"><div className="flex items-center gap-1"><span className="size-3 rounded-full bg-muted-foreground/25" />{line('40%')}</div><div className="mt-1 grid h-5 grid-cols-[2fr_1fr] gap-0.5"><div className="rounded-sm bg-muted-foreground/30" /><div className="grid grid-rows-2 gap-0.5"><div className="rounded-sm bg-muted-foreground/25" /><div className="rounded-sm bg-muted-foreground/25" /></div></div></div></div>)}
  </div>;
}

/** Painel completo do modelo "Avaliações Galeria Premium". */
export function ReviewsGalleryProperties({ raw, set }: { raw: ProductReviewsConfig; set: Set }) {
  const l = resolveGalleryLook(raw.gallery);
  const p = (v: Partial<GalleryLook>) => set({ gallery: { ...(raw.gallery ?? {}), ...v } as ProductReviewsConfig['gallery'] });
  const num = (label: string, k: keyof GalleryLook, min: number, max: number, unit = 'px') => { const v = l[k] as number; return <label key={k} className="block space-y-2 text-xs font-medium"><span>{`${label} · ${v}${unit}`}</span><Slider aria-label={label} value={[v]} min={min} max={max} step={1} onValueChange={x => p({ [k]: x[0] ?? v } as Partial<GalleryLook>)} /></label>; };
  const tog = (label: string, k: keyof GalleryLook) => <div key={k} className="flex items-center justify-between gap-2 text-xs"><span>{label}</span><Switch aria-label={label} checked={l[k] as boolean} onCheckedChange={v => p({ [k]: v } as Partial<GalleryLook>)} /></div>;
  const col = (label: string, k: keyof GalleryLook) => <div key={k} className="space-y-2 text-xs font-medium"><span>{label}</span><div className="flex gap-2"><input type="color" aria-label={label} value={l[k] as string} onChange={e => p({ [k]: e.target.value } as Partial<GalleryLook>)} className="size-8 shrink-0 cursor-pointer rounded border border-input bg-background" /><HexColorInput label={label} value={l[k] as string} onChange={v => p({ [k]: v } as Partial<GalleryLook>)} className="flex-1" /></div></div>;
  const txt = (label: string, k: keyof GalleryLook, max: number) => <label key={k} className="block space-y-1.5 text-xs font-medium"><span>{label}</span><Input aria-label={label} value={l[k] as string} maxLength={max} onChange={e => p({ [k]: e.target.value } as Partial<GalleryLook>)} className="h-8 text-xs" /></label>;
  function choice<T extends string | number>(label: string, k: keyof GalleryLook, options: Array<[T, string]>) {
    return <div key={k} className="space-y-1.5 text-xs font-medium"><span>{label}</span><div role="radiogroup" aria-label={label} className="grid gap-1 rounded-md border border-border p-1" style={{ gridTemplateColumns: `repeat(${Math.min(options.length, 3)}, minmax(0, 1fr))` }}>
      {options.map(([id, t]) => <button key={String(id)} type="button" role="radio" aria-checked={l[k] === id} onClick={() => p({ [k]: id } as Partial<GalleryLook>)} className={`rounded px-1.5 py-1.5 text-[11px] ${l[k] === id ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-secondary'}`}>{t}</button>)}
    </div></div>;
  }
  const font = (label: string, k: keyof GalleryLook) => <label key={k} className="block space-y-1.5 text-xs font-medium"><span>{label}</span><select aria-label={label} value={l[k] as string} onChange={e => p({ [k]: e.target.value } as Partial<GalleryLook>)} className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs">{FONTS.map(([id, t]) => <option key={id} value={id}>{t}</option>)}</select></label>;
  return <div className="space-y-1">
    <Group title="Título da seção">{tog('Exibir título', 'title_show')}{txt('Texto', 'title_text', 60)}{font('Fonte', 'title_font')}{num('Tamanho', 'title_size', 14, 40)}{choice('Peso', 'title_weight', WEIGHTS)}{col('Cor', 'title_color')}{choice('Alinhamento', 'title_align', ALIGN)}{num('Espaço abaixo', 'title_margin_bottom', 0, 60)}</Group>
    <Group title="Card de resumo">
      {tog('Exibir resumo', 'sum_show')}
      <p className="text-[11px] text-muted-foreground">Nota média, total e distribuição são calculados das avaliações reais de cada produto.</p>
      {col('Fundo', 'sum_bg')}{col('Cor da borda', 'sum_border_color')}{num('Espessura da borda', 'sum_border_width', 0, 6)}{num('Arredondamento', 'sum_radius', 0, 40)}{choice('Sombra', 'sum_shadow', SHADOW)}
      {num('Largura', 'sum_width', 60, 100, '%')}{num('Espaçamento interno', 'sum_padding', 8, 48)}{num('Espaço abaixo', 'sum_margin_bottom', 0, 60)}{choice('Alinhamento', 'sum_align', ALIGN)}
      {num('Tamanho da nota média', 'avg_size', 28, 96)}{col('Cor da nota média', 'avg_color')}{num('Tamanho das estrelas', 'sum_star_size', 12, 40)}{col('Cor das estrelas', 'sum_star_color')}{num('Tamanho da quantidade', 'count_size', 10, 24)}{col('Cor da quantidade', 'count_color')}
    </Group>
    <Group title="Barras de distribuição">{tog('Exibir barras', 'bars_show')}{col('Barra preenchida', 'bar_fill')}{col('Fundo da barra', 'bar_track')}{num('Altura', 'bar_height', 4, 20)}{num('Arredondamento', 'bar_radius', 0, 20)}{num('Espaço entre linhas', 'bar_gap', 2, 24)}{num('Tamanho dos números', 'bar_num_size', 10, 22)}{col('Cor dos números', 'bar_num_color')}{col('Cor das estrelas', 'bar_star_color')}{num('Tamanho das estrelas', 'bar_star_size', 10, 28)}</Group>
    <Group title="Cards de depoimentos">{col('Fundo', 'card_bg')}{col('Cor da borda', 'card_border_color')}{num('Espessura', 'card_border_width', 0, 6)}{num('Arredondamento', 'card_radius', 0, 40)}{choice('Sombra', 'card_shadow', SHADOW)}{num('Largura', 'card_width', 60, 100, '%')}{num('Espaço entre cards', 'card_gap', 4, 48)}{num('Espaçamento interno', 'card_padding', 8, 40)}<p className="text-[11px] text-muted-foreground">A altura acompanha o conteúdo de cada avaliação.</p></Group>
    <Group title="Informações do cliente">{tog('Avatar', 'avatar_show')}{num('Tamanho do avatar', 'avatar_size', 28, 80)}{col('Fundo do avatar', 'avatar_bg')}{col('Cor das iniciais', 'avatar_color')}{num('Tamanho do nome', 'name_size', 11, 24)}{choice('Peso do nome', 'name_weight', WEIGHTS)}{col('Cor do nome', 'name_color')}{tog('Cidade e estado (quando houver)', 'show_location')}{col('Cor da localização', 'location_color')}{num('Tamanho da localização', 'location_size', 10, 20)}{tog('Data (quando houver)', 'show_date')}{tog('Variante do produto (quando houver)', 'show_variant')}{col('Cor da variante', 'variant_color')}{num('Tamanho da variante', 'variant_size', 10, 20)}{num('Espaço entre informações', 'info_gap', 0, 24)}</Group>
    <Group title="Compra verificada">
      {tog('Exibir selo nas avaliações elegíveis', 'verified_show')}
      <p className="text-[11px] text-muted-foreground">Aparece só nas avaliações marcadas como “Compra confirmada” no cadastro do produto. Este botão apenas mostra ou oculta; não muda o status das avaliações.</p>
      {txt('Texto do selo', 'verified_text', 40)}{choice('Estilo', 'verified_style', [['text', 'Texto'], ['pill', 'Pílula'], ['outline', 'Contorno'], ['filled', 'Preenchido']])}{choice('Posição', 'verified_position', [['below_name', 'Abaixo do nome'], ['beside_name', 'Ao lado do nome'], ['below_text', 'Abaixo do texto']])}
      {col('Cor do ícone', 'verified_icon_color')}{col('Cor do texto', 'verified_text_color')}{col('Fundo (estilo pílula)', 'verified_bg')}{font('Fonte', 'verified_font')}{num('Tamanho', 'verified_size', 9, 20)}
    </Group>
    <Group title="Textos das avaliações">{font('Fonte', 'text_font')}{num('Tamanho', 'text_size', 11, 22)}{choice('Peso', 'text_weight', WEIGHTS)}{col('Cor', 'text_color')}{num('Altura da linha', 'text_line_height', 12, 22, '/10')}{choice('Alinhamento', 'text_align', ALIGN)}{num('Espaço entre parágrafos', 'paragraph_gap', 0, 24)}{choice('Limitar linhas', 'text_lines', [[0, 'Tudo'], [4, '4'], [6, '6']])}</Group>
    <Group title="Estrelas">{tog('Exibir estrelas nos cards', 'stars_show')}{col('Cor', 'star_color')}{num('Tamanho', 'star_size', 10, 32)}{num('Espaçamento', 'star_gap', 0, 10)}{choice('Posição', 'star_align', [['right', 'À direita'], ['below_name', 'Abaixo do nome']])}</Group>
    <Group title="Fotos e vídeos">{tog('Exibir fotos e vídeos', 'media_show')}{choice('Layout da galeria', 'media_layout', [['mosaic', 'Mosaico'], ['row', 'Em linha'], ['grid', 'Grade']])}{num('Tamanho das miniaturas', 'media_size', 80, 360)}{choice('Proporção', 'media_ratio', [['landscape', '4:3'], ['square', '1:1'], ['portrait', '3:4']])}{num('Largura da galeria', 'media_width', 50, 100, '%')}{num('Arredondamento', 'media_radius', 0, 32)}{num('Espaçamento', 'media_gap', 0, 20)}{num('Miniaturas visíveis', 'media_max', 1, 6, '')}{col('Fundo do “+X”', 'more_bg')}{num('Opacidade do “+X”', 'more_opacity', 0, 100, '%')}{col('Texto do “+X”', 'more_color')}{col('Fundo do visualizador', 'viewer_bg')}{num('Opacidade do visualizador', 'viewer_opacity', 50, 100, '%')}<p className="text-[11px] text-muted-foreground">O mosaico mostra até 5 miniaturas. Ao tocar, a foto abre inteira e dá para navegar entre as mídias da avaliação.</p></Group>
    <Group title="Exibição">{num('Avaliações iniciais', 'initial', 1, 20, '')}{num('Carregadas no “Ver mais”', 'step', 1, 20, '')}{txt('Texto do botão', 'more_text', 40)}{choice('Ordenação', 'sort', [['default', 'Ordem do painel'], ['rating', 'Melhor nota'], ['media', 'Com fotos']])}{choice('Alinhamento da seção', 'section_align', ALIGN)}{col('Fundo da seção', 'bg')}{num('Espaço superior', 'padding_top', 0, 120)}{num('Espaço inferior', 'padding_bottom', 0, 120)}{num('Margem lateral', 'padding_x', 0, 40)}</Group>
  </div>;
}
