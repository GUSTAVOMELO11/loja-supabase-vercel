import { useEffect, useState, type ReactNode } from 'react';
import { ChevronDown, RotateCcw, Star } from 'lucide-react';
import { HexColorInput } from '@/components/admin/HexColorInput';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import type { HomeSettings } from '@/lib/product-types';
import { purchaseModel, purchaseModelActive, resolveVision } from '@/lib/product-purchase';
import {
  REVIEWS_BATCH_MAX, externalRatingSchema, nearTitleVisible, resolveReviewsLook,
  type MediaPosition, type ProductReviewsConfig, type ReviewFormat, type ReviewsLook,
} from '@/lib/product-reviews';

import { ReviewModelPicker, ReviewsGalleryProperties } from '@/components/admin/ReviewsGalleryProperties';

type SetHome = (patch: Partial<HomeSettings>) => void;
type Grp = 'section' | 'summary' | 'cards' | 'media' | 'verified' | 'display' | 'more' | 'near_title';

function Group({ title, open = false, children }: { title: string; open?: boolean; children: ReactNode }) {
  return <details open={open} className="group border-t border-border pt-3 first:border-t-0 first:pt-0">
    <summary className="flex cursor-pointer list-none items-center justify-between gap-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground [&::-webkit-details-marker]:hidden">
      {title}<ChevronDown size={14} className="transition-transform group-open:rotate-180" />
    </summary>
    <div className="space-y-4 pb-2 pt-3">{children}</div>
  </details>;
}
function Num({ label, value, min, max, unit = 'px', onChange }: { label: string; value: number; min: number; max: number; unit?: string; onChange: (v: number) => void }) {
  return <label className="block space-y-2 text-xs font-medium"><span>{`${label} · ${value}${unit}`}</span><Slider aria-label={label} value={[value]} min={min} max={max} step={1} onValueChange={v => onChange(v[0] ?? value)} /></label>;
}
function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return <div className="flex items-center justify-between gap-2 text-xs"><span>{label}</span><Switch aria-label={label} checked={value} onCheckedChange={onChange} /></div>;
}
function Color({ label, value, onChange, swatches }: { label: string; value: string; onChange: (v: string) => void; swatches?: string[] }) {
  return <div className="space-y-2 text-xs font-medium"><span>{label}</span>
    <div className="flex gap-2">
      <input type="color" aria-label={label} value={value} onChange={e => onChange(e.target.value)} className="size-8 shrink-0 cursor-pointer rounded border border-input bg-background" />
      <HexColorInput label={label} value={value} onChange={onChange} className="flex-1" />
    </div>
    {swatches && <div className="flex flex-wrap gap-1.5">{swatches.map(c => <button key={c} type="button" aria-label={`Usar cor ${c}`} title={c} onClick={() => onChange(c)} className={`size-6 rounded-full border ${value.toLowerCase() === c.toLowerCase() ? 'ring-2 ring-ring ring-offset-1' : 'border-border'}`} style={{ background: c }} />)}</div>}
  </div>;
}
function Text({ label, value, max, onChange }: { label: string; value: string; max: number; onChange: (v: string) => void }) {
  return <label className="block space-y-1.5 text-xs font-medium"><span>{label}</span><Input value={value} maxLength={max} onChange={e => onChange(e.target.value)} className="h-8 text-xs" /></label>;
}
function Choice<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: Array<[T, string]>; onChange: (v: T) => void }) {
  return <div className="space-y-1.5 text-xs font-medium"><span>{label}</span>
    <div role="radiogroup" aria-label={label} className="grid gap-1 rounded-md border border-border p-1" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map(([id, text]) => <button key={String(id)} type="button" role="radio" aria-checked={value === id} onClick={() => onChange(id)} className={`rounded px-1.5 py-1.5 text-[11px] ${value === id ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-secondary'}`}>{text}</button>)}
    </div>
  </div>;
}

function useReviewsPatch(home: HomeSettings, setHome: SetHome) {
  const raw: ProductReviewsConfig = home.product_reviews ?? {};
  const look = resolveReviewsLook(raw);
  const set = (values: Partial<ProductReviewsConfig>) => setHome({ product_reviews: { ...raw, ...values } });
  function patch<G extends Grp>(g: G, values: Partial<ReviewsLook[G]>) {
    set({ [g]: { ...((raw[g] as object | undefined) ?? {}), ...values } } as Partial<ProductReviewsConfig>);
  }
  return { raw, look, set, patch };
}

/** "Resumo das avaliações" próximo ao nome do produto: reutiliza o mesmo bloco/interruptor existente. */
export function NearTitleRatingControls({ home, setHome }: { home: HomeSettings; setHome: SetHome }) {
  const { raw, look, set, patch } = useReviewsPatch(home, setHome);
  const pp = home.product_purchase;
  const vision = purchaseModelActive(pp) && purchaseModel(pp) === 'vision' ? resolveVision(pp) : null;
  const visible = nearTitleVisible(raw, vision);
  const n = look.near_title;
  const setVisible = (v: boolean) => {
    // Tema Vision já tem esse interruptor em Compra e pagamento: grava no mesmo lugar para não haver dois controles.
    if (vision && pp) setHome({ product_purchase: { ...pp, vision: { ...(pp.vision ?? {}), rating_show: v } } });
    else set({ near_title: { ...(raw.near_title ?? {}), enabled: v } });
  };
  return <div className="space-y-4">
    <Toggle label="Exibir avaliação próxima ao nome do produto" value={visible} onChange={setVisible} />
    {vision && <p className="text-[11px] text-muted-foreground">É o mesmo interruptor “Mostrar resumo das avaliações” de Compra e pagamento (Tema Vision).</p>}
    <>
      <p className="text-[11px] text-muted-foreground">Cinco estrelas com a mesma nota e quantidade da seção Avaliações. Edite esses números no cadastro de cada produto, em Avaliações do produto. Ao tocar, o cliente vai até a seção. Com quantidade zero, o resumo não aparece.</p>
      <Choice label="Posição" value={n.position} options={[['below', 'Abaixo do nome'], ['above', 'Acima do nome']]} onChange={v => patch('near_title', { position: v })} />
      <Num label="Espaço até o nome" value={n.spacing} min={0} max={32} onChange={v => patch('near_title', { spacing: v })} />
      <Color label="Cor da estrela" value={n.star_color} onChange={v => patch('near_title', { star_color: v })} />
      <Num label="Tamanho da estrela" value={n.star_size} min={10} max={28} onChange={v => patch('near_title', { star_size: v })} />
      <Color label="Cor da nota" value={n.rating_color} onChange={v => patch('near_title', { rating_color: v })} />
      <Num label="Tamanho do texto" value={n.text_size} min={11} max={20} onChange={v => patch('near_title', { text_size: v })} />
      <Toggle label="Exibir quantidade de avaliações" value={n.show_count} onChange={v => patch('near_title', { show_count: v })} />
      {n.show_count && <Color label="Cor da quantidade" value={n.count_color} onChange={v => patch('near_title', { count_color: v })} />}
    </>
  </div>;
}

export function ProductRatingProperties({ home, setHome }: { home: HomeSettings; setHome: SetHome }) {
  return <div className="space-y-5">
    <div><h2 className="text-sm font-semibold">Resumo das avaliações</h2><p className="mt-1 text-xs text-muted-foreground">Fica junto ao nome do produto. Vale para todos os produtos da loja, sempre com a nota de cada um.</p></div>
    <NearTitleRatingControls home={home} setHome={setHome} />
  </div>;
}

/** Nota agregada real de outra plataforma para o produto aberto na prévia — exige a fonte. */
function ExternalRatingEditor({ raw, set, product }: { raw: ProductReviewsConfig; set: (v: Partial<ProductReviewsConfig>) => void; product: { id: string; name: string } | undefined }) {
  const current = product ? raw.external?.[product.id] : undefined;
  const [rating, setRating] = useState(current ? String(current.rating).replace('.', ',') : '');
  const [count, setCount] = useState(current?.count ? String(current.count) : '');
  const [source, setSource] = useState(current?.source ?? '');
  const [error, setError] = useState('');
  useEffect(() => { setRating(current ? String(current.rating).replace('.', ',') : ''); setCount(current?.count ? String(current.count) : ''); setSource(current?.source ?? ''); setError(''); }, [product?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!product) return <p className="text-[11px] text-muted-foreground">Escolha um produto na prévia para informar uma nota externa.</p>;
  const save = () => {
    const parsed = externalRatingSchema.safeParse({ rating: Number(rating.replace(',', '.')), count: count.trim() ? Number(count.replace(/\D/g, '')) : undefined, source });
    if (!parsed.success) { setError(source.trim().length < 2 ? 'Informe a fonte (ex.: Mercado Livre, Shopee).' : 'Use uma nota entre 1 e 5 e uma quantidade válida.'); return; }
    setError('');
    set({ external: { ...(raw.external ?? {}), [product.id]: parsed.data } });
  };
  const remove = () => { const next = { ...(raw.external ?? {}) }; delete next[product.id]; set({ external: next }); setRating(''); setCount(''); setSource(''); };
  return <div className="space-y-3">
    <Toggle label="Exibir nota externa comprovada" value={raw.external_enabled === true} onChange={v => set({ external_enabled: v })} />
    <p className="text-[11px] text-muted-foreground">Só para resultados reais de outra plataforma. Aparece numa linha separada, com o nome da fonte, sem se misturar à nota das avaliações da loja. Vale apenas para: <b>{product.name}</b>.</p>
    <div className="grid grid-cols-2 gap-2">
      <Text label="Nota (1 a 5)" value={rating} max={4} onChange={setRating} />
      <Text label="Quantidade" value={count} max={10} onChange={setCount} />
    </div>
    <Text label="Fonte (obrigatória)" value={source} max={40} onChange={setSource} />
    {error && <p className="text-[11px] text-destructive">{error}</p>}
    <div className="flex gap-2"><Button size="sm" onClick={save}>Salvar nota externa</Button>{current && <Button size="sm" variant="outline" onClick={remove}>Remover</Button>}</div>
  </div>;
}

/** Painel "Avaliações": aparência global; as avaliações continuam sendo as cadastradas em cada produto. */
export function ProductReviewsProperties({ home, setHome, product, onEditRating }: { home: HomeSettings; setHome: SetHome; product: { id: string; name: string } | undefined; onEditRating: () => void }) {
  const { raw, look, set, patch } = useReviewsPatch(home, setHome);
  const s = look.summary, c = look.cards, m = look.media, v = look.verified, d = look.display, b = look.more, sec = look.section;
  const reset = () => { if (window.confirm('Restaurar a aparência padrão das Avaliações? As avaliações cadastradas não mudam.')) setHome({ product_reviews: { model: raw.model, ...(raw.external ? { external: raw.external, external_enabled: raw.external_enabled } : {}) } }); };
  return <div className="space-y-4">
    <div><h2 className="text-sm font-semibold">Avaliações</h2><p className="mt-1 text-xs text-muted-foreground">A aparência vale para todos os produtos da loja. Cada produto mostra só as próprias avaliações, cadastradas em Produtos.</p></div>

    <Group title="Geral" open>
      <Toggle label="Ocultar quando a Página Personalizada do produto já tiver Avaliações" value={raw.hide_when_custom === true} onChange={val => set({ hide_when_custom: val })} />
      <Toggle label="Mostrar vídeos de destaque (quando o produto tiver)" value={raw.show_highlights !== false} onChange={val => set({ show_highlights: val })} />
      <div className="space-y-1.5 text-xs font-medium"><span>Modelo de avaliações</span><ReviewModelPicker value={raw.model ?? 'classic'} onChange={m => set({ model: m })} /><p className="text-[11px] font-normal text-muted-foreground">Trocar o modelo muda só a aparência; avaliações, fotos e vídeos continuam os mesmos.</p></div>
    </Group>

    {raw.model === 'gallery' && <ReviewsGalleryProperties raw={raw} set={set} />}
    {raw.model !== 'gallery' && <>
      <Group title="Resumo das avaliações">
        <Toggle label="Exibir o resumo" value={s.show} onChange={x => patch('summary', { show: x })} />
        <Toggle label="Exibir a nota média" value={s.show_rating} onChange={x => patch('summary', { show_rating: x })} />
        <Toggle label="Exibir as estrelas" value={s.show_stars} onChange={x => patch('summary', { show_stars: x })} />
        <Toggle label="Exibir a quantidade de avaliações" value={s.show_count} onChange={x => patch('summary', { show_count: x })} />
        <Toggle label="Exibir o selo decorativo" value={s.show_icon} onChange={x => patch('summary', { show_icon: x })} />
        <p className="text-[11px] text-muted-foreground">A nota e a quantidade vêm do cadastro de cada produto: cálculo automático ou valores manuais definidos em Avaliações do produto. O resumo abaixo do nome usa os mesmos números.</p>
        <Text label="Título" value={s.title} max={60} onChange={x => patch('summary', { title: x })} />
        <Text label="Texto antes da quantidade" value={s.count_prefix} max={30} onChange={x => patch('summary', { count_prefix: x })} />
        <Choice label="Formato da nota" value={s.decimal} options={[['comma', '4,8'], ['dot', '4.8']]} onChange={x => patch('summary', { decimal: x })} />
        <Color label="Cor da nota média" value={s.rating_color} onChange={x => patch('summary', { rating_color: x })} />
        <Num label="Tamanho da nota média" value={s.rating_size} min={24} max={80} onChange={x => patch('summary', { rating_size: x })} />
        <Color label="Cor do título" value={s.title_color} onChange={x => patch('summary', { title_color: x })} />
        <Num label="Tamanho do título" value={s.title_size} min={12} max={32} onChange={x => patch('summary', { title_size: x })} />
        <Color label="Cor do subtítulo" value={s.subtitle_color} onChange={x => patch('summary', { subtitle_color: x })} />
        <Color label="Cor do número de avaliações" value={s.count_color} onChange={x => patch('summary', { count_color: x })} />
        <Num label="Tamanho do texto da quantidade" value={s.count_size} min={10} max={22} onChange={x => patch('summary', { count_size: x })} />
        <Color label="Cor do selo decorativo" value={s.icon_color} onChange={x => patch('summary', { icon_color: x })} />
        <Color label="Fundo do card de resumo" value={s.bg} onChange={x => patch('summary', { bg: x })} swatches={['#ffffff', '#efe2f7', '#f7f0fb']} />
        <Color label="Cor da borda" value={s.border_color} onChange={x => patch('summary', { border_color: x })} />
        <Num label="Espessura da borda" value={s.border_width} min={0} max={6} onChange={x => patch('summary', { border_width: x })} />
        <Num label="Arredondamento" value={s.radius} min={0} max={40} onChange={x => patch('summary', { radius: x })} />
        <Num label="Espaçamento interno" value={s.padding} min={8} max={40} onChange={x => patch('summary', { padding: x })} />
      </Group>

      <Group title="Estrelas e notas">
        <Color label="Cor das estrelas do resumo" value={s.star_color} onChange={x => patch('summary', { star_color: x })} />
        <Num label="Tamanho das estrelas do resumo" value={s.star_size} min={10} max={32} onChange={x => patch('summary', { star_size: x })} />
        <Toggle label="Estrelas em cada avaliação" value={c.show_stars} onChange={x => patch('cards', { show_stars: x })} />
        <Color label="Cor das estrelas dos cards" value={c.star_color} onChange={x => patch('cards', { star_color: x })} />
        <Num label="Tamanho das estrelas dos cards" value={c.star_size} min={10} max={28} onChange={x => patch('cards', { star_size: x })} />
        <Button size="sm" variant="outline" onClick={onEditRating}><Star size={14} />Avaliação próxima ao nome do produto</Button>
      </Group>

      <Group title="Estilo dos cards">
        <Color label="Fundo dos cards" value={c.bg} onChange={x => patch('cards', { bg: x })} />
        <Color label="Cor da borda" value={c.border_color} onChange={x => patch('cards', { border_color: x })} />
        <Num label="Espessura da borda" value={c.border_width} min={0} max={6} onChange={x => patch('cards', { border_width: x })} />
        <Num label="Arredondamento" value={c.radius} min={0} max={40} onChange={x => patch('cards', { radius: x })} />
        <Choice label="Sombra" value={c.shadow} options={[[0, 'Sem'], [1, 'Leve'], [2, 'Média'], [3, 'Forte']]} onChange={x => patch('cards', { shadow: x })} />
        <Num label="Espaço entre cards" value={c.gap} min={4} max={40} onChange={x => patch('cards', { gap: x })} />
        <Num label="Espaçamento interno" value={c.padding} min={8} max={36} onChange={x => patch('cards', { padding: x })} />
        <Num label="Largura dos cards" value={c.width} min={60} max={100} unit="%" onChange={x => patch('cards', { width: x })} />
        <Toggle label="Linha divisória" value={c.show_divider} onChange={x => patch('cards', { show_divider: x })} />
        <Color label="Cor dos divisores" value={c.divider_color} onChange={x => patch('cards', { divider_color: x })} />
        <Color label="Cor dos ícones" value={c.icon_color} onChange={x => patch('cards', { icon_color: x })} />
      </Group>

      <Group title="Depoimentos">
        <Color label="Cor dos depoimentos" value={c.text_color} onChange={x => patch('cards', { text_color: x })} />
        <Num label="Tamanho da fonte" value={c.text_size} min={11} max={20} onChange={x => patch('cards', { text_size: x })} />
        <Choice label="Peso da fonte" value={c.text_weight} options={[[400, 'Normal'], [500, 'Médio'], [600, 'Forte']]} onChange={x => patch('cards', { text_weight: x })} />
        <Toggle label="Ícone de aspas" value={c.show_quote} onChange={x => patch('cards', { show_quote: x })} />
        <Choice label="Limitar linhas dos depoimentos" value={c.lines} options={[[3, '3'], [4, '4'], [5, '5'], [6, '6'], [0, 'Tudo']]} onChange={x => patch('cards', { lines: x })} />
        <p className="text-[11px] text-muted-foreground">Textos maiores ganham “Ler mais”. O texto original nunca é cortado no cadastro.</p>
      </Group>

      <Group title="Fotos e vídeos">
        <Toggle label="Exibir fotos e vídeos" value={m.show} onChange={x => patch('media', { show: x })} />
        <Choice<MediaPosition> label="Posição da mídia" value={m.position} options={[['left', 'À esquerda'], ['top', 'Acima'], ['bottom', 'Abaixo']]} onChange={x => patch('media', { position: x })} />
        {m.position === 'left' && <Num label="Largura da mídia" value={m.width} min={28} max={50} unit="%" onChange={x => patch('media', { width: x })} />}
        <Num label="Arredondamento da mídia" value={m.radius} min={0} max={32} onChange={x => patch('media', { radius: x })} />
        <p className="text-[11px] text-muted-foreground">As imagens são recortadas sem distorcer e só carregam quando aparecem na tela. Toque para ampliar.</p>
      </Group>

      <Group title="Compradores e localização">
        <Toggle label="Ícone do cliente" value={c.show_avatar} onChange={x => patch('cards', { show_avatar: x })} />
        <Color label="Cor dos nomes" value={c.name_color} onChange={x => patch('cards', { name_color: x })} />
        <Num label="Tamanho dos nomes" value={c.name_size} min={11} max={20} onChange={x => patch('cards', { name_size: x })} />
        <Toggle label="Cidade e estado (quando houver)" value={c.show_location} onChange={x => patch('cards', { show_location: x })} />
        <Color label="Cor da localização" value={c.location_color} onChange={x => patch('cards', { location_color: x })} />
        <Toggle label="Data (quando houver)" value={c.show_date} onChange={x => patch('cards', { show_date: x })} />
        <Color label="Cor das datas" value={c.date_color} onChange={x => patch('cards', { date_color: x })} />
      </Group>

      <Group title="Compra verificada">
        <Toggle label="Exibir o selo" value={v.show} onChange={x => patch('verified', { show: x })} />
        <p className="text-[11px] text-muted-foreground">O selo “Compra confirmada” aparece só nas avaliações marcadas assim no cadastro do produto.</p>
        <Color label="Fundo do selo" value={v.bg} onChange={x => patch('verified', { bg: x })} />
        <Color label="Cor do texto" value={v.text_color} onChange={x => patch('verified', { text_color: x })} />
        <Color label="Cor do ícone" value={v.icon_color} onChange={x => patch('verified', { icon_color: x })} />
        <Num label="Tamanho do texto" value={v.text_size} min={9} max={16} onChange={x => patch('verified', { text_size: x })} />
        <Num label="Tamanho do ícone" value={v.icon_size} min={10} max={20} onChange={x => patch('verified', { icon_size: x })} />
        <Color label="Cor da borda" value={v.border_color} onChange={x => patch('verified', { border_color: x })} />
        <Num label="Espessura da borda" value={v.border_width} min={0} max={3} onChange={x => patch('verified', { border_width: x })} />
        <Num label="Arredondamento" value={Math.min(v.radius, 30)} min={0} max={30} onChange={x => patch('verified', { radius: x >= 30 ? 999 : x })} />
        <Num label="Espaço lateral" value={v.padding_x} min={4} max={20} onChange={x => patch('verified', { padding_x: x })} />
        <Num label="Espaço vertical" value={v.padding_y} min={2} max={10} onChange={x => patch('verified', { padding_y: x })} />
      </Group>

      <Group title="Formato de exibição">
        <Choice<ReviewFormat> label="Formato de exibição" value={d.format} options={[['list', 'Lista'], ['carousel', 'Carrossel'], ['grid', 'Grade']]} onChange={x => patch('display', { format: x })} />
        {d.format === 'carousel' && <><Toggle label="Setas (computador)" value={d.arrows} onChange={x => patch('display', { arrows: x })} /><Toggle label="Indicadores de página" value={d.dots} onChange={x => patch('display', { dots: x })} /></>}
        {d.format === 'grid' && <Num label="Colunas no computador" value={c.grid_columns} min={2} max={4} unit="" onChange={x => patch('cards', { grid_columns: x })} />}
      </Group>

      <Group title="Exibição das avaliações">
        <Num label="Quantidade inicial de avaliações" value={d.initial} min={1} max={REVIEWS_BATCH_MAX} unit="" onChange={x => patch('display', { initial: x })} />
        <Num label="Quantidade adicional ao clicar em Ver mais" value={d.step} min={1} max={REVIEWS_BATCH_MAX} unit="" onChange={x => patch('display', { step: x })} />
        <p className="text-[11px] text-muted-foreground">Ex.: 4 iniciais e 6 por clique. As novas avaliações aparecem abaixo, sem recarregar a página. Máximo de {REVIEWS_BATCH_MAX} por vez, para a página continuar leve.</p>
      </Group>

      <Group title="Botão Ver mais">
        <Toggle label="Exibir botão “Ver mais”" value={b.enabled} onChange={x => patch('more', { enabled: x })} />
        {!b.enabled && <p className="text-[11px] text-muted-foreground">Sem o botão, aparece só a quantidade inicial.</p>}
        <Text label="Texto do botão" value={b.text} max={40} onChange={x => patch('more', { text: x })} />
        <Color label="Cor de fundo" value={b.bg} onChange={x => patch('more', { bg: x })} />
        <Color label="Cor do texto" value={b.text_color} onChange={x => patch('more', { text_color: x })} />
        <Color label="Cor da borda" value={b.border_color} onChange={x => patch('more', { border_color: x })} />
        <Num label="Espessura da borda" value={b.border_width} min={0} max={4} onChange={x => patch('more', { border_width: x })} />
        <Num label="Arredondamento" value={Math.min(b.radius, 30)} min={0} max={30} onChange={x => patch('more', { radius: x >= 30 ? 999 : x })} />
        <Num label="Tamanho da fonte" value={b.size} min={11} max={20} onChange={x => patch('more', { size: x })} />
        <Choice label="Alinhamento" value={b.align} options={[['left', 'Esq.'], ['center', 'Centro'], ['right', 'Dir.'], ['full', 'Largura total']]} onChange={x => patch('more', { align: x })} />
        <Num label="Espaço acima" value={b.spacing_top} min={0} max={60} onChange={x => patch('more', { spacing_top: x })} />
        <Num label="Espaço abaixo" value={b.spacing_bottom} min={0} max={60} onChange={x => patch('more', { spacing_bottom: x })} />
      </Group>

      <Group title="Fundo e cores">
        <Color label="Cor de fundo geral da seção" value={sec.bg} onChange={x => patch('section', { bg: x })} swatches={['#ffffff', '#f7f0fb', '#440125']} />
        <Toggle label="Fundo em largura total" value={sec.full_bleed} onChange={x => patch('section', { full_bleed: x })} />
      </Group>

      <Group title="Espaçamentos">
        <Num label="Espaço acima da seção" value={sec.margin_top} min={0} max={120} onChange={x => patch('section', { margin_top: x })} />
        <Num label="Espaço interno superior" value={sec.padding_top} min={0} max={120} onChange={x => patch('section', { padding_top: x })} />
        <Num label="Espaço interno inferior" value={sec.padding_bottom} min={0} max={120} onChange={x => patch('section', { padding_bottom: x })} />
        <Num label="Margem lateral do conteúdo" value={sec.padding_x} min={0} max={40} onChange={x => patch('section', { padding_x: x })} />
      </Group>

      <Group title="Avançado">
        <ExternalRatingEditor raw={raw} set={set} product={product} />
        <Button size="sm" variant="outline" onClick={reset}><RotateCcw size={14} />Restaurar aparência padrão</Button>
      </Group>
    </>}
  </div>;
}
