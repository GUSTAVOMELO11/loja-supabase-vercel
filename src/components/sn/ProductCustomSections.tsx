import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Check, ChevronLeft, ChevronRight, ChevronsLeftRight, Plus, Star } from 'lucide-react';
import useEmblaCarousel from 'embla-carousel-react';
import { ProductInlineVideo } from '@/components/product/ProductInlineVideo';
import { INFO_ICON_STROKE, infoIcon } from '@/lib/product-info';
import {
  beforeAfterReady, resolveReviewsLook, reviewsFullBleed, reviewRating, reviewBadgeKind, reviewSourceLabel, customerBadgeText, reviewMediaAspect, reviewClampLines, VERIFIED_BADGE_TEXT, benefitMobileColumns, resolveVideoCard, videoFullBleed, videoStackSize, visibleVideoHighlights, checkLines, clampPercent, galleryCaption, integratedColumns, isBoxedBlock, isGridCards, isIntegratedBenefits, resolveGridCards, ratioCss, resolveCaption, resolveItemTitleSize, resolveStyle, stepLabel, stepNumber, visibleItems,
  type CustomItem, type CustomSection, type CustomStyle, type ProductCustomPage, type VideoCardLook, type VideoHighlight,
} from '@/lib/product-custom-page';
import { locatorSpacing } from '@/lib/product-locator';
import { ServiceLocatorSection } from './ServiceLocatorSection';
import { customFontFamilies } from '@/lib/store-fonts';
import { responsiveImage } from '@/lib/media-url';
import { ProductEditorialSection } from './ProductEditorialSection';
import { isEditorialSection } from '@/lib/product-custom-page';
import './product-custom-finish.css';

const POPPINS_HREF = 'https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;500;600;700;800&display=swap';
const POPPINS_STACK = '"Poppins", ui-sans-serif, system-ui, sans-serif';
const OUTFIT_HREF = 'https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800&display=swap';

/** Conteúdo exclusivo do produto (Página Personalizada). Só texto puro — nenhum HTML é interpretado. */
export function ProductCustomSections({ sections, preview = false, area, assistance }: { sections: CustomSection[]; preview?: boolean; area?: Pick<ProductCustomPage, 'bg' | 'block_gap' | 'finish'> | null; assistance?: { storeId: string; productId: string } | undefined }) {
  const usesPoppins = sections.some(s => s.style?.font === 'poppins');
  const usesOutfit = sections.some(s => s.style?.font === 'outfit');
  useEffect(() => {
    // Carrega a Poppins só quando alguma seção a usa (display=swap: o texto aparece na hora).
    if (!usesPoppins || document.getElementById('sn-custom-poppins')) return;
    const link = Object.assign(document.createElement('link'), { id: 'sn-custom-poppins', rel: 'stylesheet', href: POPPINS_HREF });
    document.head.appendChild(link);
  }, [usesPoppins]);
  useEffect(() => {
    if (!usesOutfit || document.getElementById('sn-custom-outfit')) return;
    const link = Object.assign(document.createElement('link'), { id: 'sn-custom-outfit', rel: 'stylesheet', href: OUTFIT_HREF });
    document.head.appendChild(link);
  }, [usesOutfit]);
  if (!sections.length) return null;
  const list = <><style>{`[data-custom-section] :is(h1,h2,h3,[data-custom-title]){font-family:var(--custom-heading)}
[data-custom-section] [data-custom-subtitle]{font-family:var(--custom-subheading)}
[data-store-typography] [data-custom-section] :is(button,[role="button"]){font-family:var(--custom-button)}`}</style>{sections.map(s => <CustomSectionView key={s.id} section={s} preview={preview} assistance={assistance} />)}</>;
  const bg = area?.bg || '', gap = area?.block_gap ?? 0;
  if (!bg && !gap && area?.finish !== 'luminous') return <>{list}</>;
  // Fundo próprio só da área personalizada; ocupa a largura da página no celular.
  return (
    <div data-custom-area="" data-custom-finish={area?.finish === 'luminous' ? 'luminous' : undefined} className={!bg && !gap ? 'contents' : `flex flex-col ${bg ? '-mx-4 px-4 py-3 lg:mx-0 lg:rounded-3xl lg:px-6' : ''}`} style={{ background: bg || undefined, gap }}>
      {list}
    </div>
  );
}

/* ---------- peças compartilhadas ---------- */

function fontOf(font: CustomStyle['font'] | 'display' | 'body'): { className: string; style: CSSProperties } {
  if (font === 'poppins') return { className: '', style: { fontFamily: POPPINS_STACK } };
  return { className: '', style: { fontFamily: font === 'display' ? customFontFamilies(font).heading : customFontFamilies(font).body } };
}
/** A fonte própria vale só para esta seção; as demais opções seguem a Central de Fontes. */
function ownFont(st: CustomStyle): CSSProperties {
  return { fontFamily: customFontFamilies(st.font).heading, ...(st.font === 'poppins' ? { fontWeight: 800, lineHeight: 1.12 } : st.font === 'outfit' ? { fontWeight: 600, lineHeight: 1.25 } : {}) };
}
/** Hex + transparência (#rrggbb + aa). */
const alpha = (hex: string, a: string) => (/^#[0-9a-f]{6}$/i.test(hex) ? `${hex}${a}` : hex);
function cardStyle(s: CustomSection, st: CustomStyle, bg?: string): CSSProperties {
  return { background: bg || s.card_bg || '#ffffff', border: `1px solid ${s.card_border || alpha(st.text_color, '1f')}`, borderRadius: st.radius };
}
/** Colunas no computador; no celular um por linha (ou dois, quando a seção pedir). */
function colsStyle(cols: number, gap: number, mobile: 1 | 2 = 1): CSSProperties {
  return { '--cols': Math.max(1, Math.min(4, cols)), '--mcols': mobile, gap } as CSSProperties;
}
/** Tamanhos por aparelho via variáveis herdadas (o estilo em linha vence a tipografia global da loja). */
const SIZE_CLS = '[--it:var(--it-m)] [--tx:var(--tx-m)] md:[--it:var(--it-d)] md:[--tx:var(--tx-d)]';
const GRID_CLS = 'grid [grid-template-columns:repeat(var(--mcols,1),minmax(0,1fr))] md:[grid-template-columns:repeat(var(--cols),minmax(0,1fr))]';

function Placeholder({ text, show }: { text: string; show: boolean }) {
  return show ? <div className="grid min-h-24 place-items-center rounded-xl border-2 border-dashed border-sn-line px-4 py-6 text-center text-[13px] text-sn-soft">{text}</div> : null;
}

/** Bloco independente: fundo, borda, cantos, espaçamentos e largura do conteúdo próprios. */
function Frame({ st, children, bleed = false }: { st: CustomStyle; children: ReactNode; bleed?: boolean }) {
  const boxed = isBoxedBlock(st);
  const bw = st.border_width ?? 0;
  const families = customFontFamilies(st.font);
  const radius = boxed ? st.block_radius ?? st.radius + 6 : undefined;
  // Fundo em largura total (celular): o fundo vai até as bordas da tela, o conteúdo mantém o respiro lateral.
  const full = bleed && boxed;
  return (
    <div data-custom-section="" style={{ marginTop: st.spacing_top, marginBottom: st.spacing_bottom, '--custom-heading': families.heading, '--custom-subheading': families.subheading, '--custom-button': families.button, '--custom-finish-accent': st.accent_color } as CSSProperties}>
      <div
        data-custom-surface=""
        data-custom-block={boxed ? '' : undefined}
        data-full-bleed={full ? '' : undefined}
        className={`overflow-hidden ${full ? 'max-lg:-mx-4 max-lg:[--fb-x:16px] max-lg:[--fb-r:0px] max-lg:[border-inline-width:0]' : ''}`}
        style={{
          fontFamily: families.body, background: st.bg || undefined, textAlign: st.align, color: st.text_color,
          border: bw > 0 ? `${bw}px solid ${st.border_color || alpha(st.text_color, '1f')}` : undefined,
          borderRadius: full ? `var(--fb-r, ${radius}px)` : radius,
          padding: boxed ? `${Math.max(st.padding, 20)}px ${st.padding}px` : `${Math.round(st.padding / 2)}px 0`,
          ...(full ? { paddingInline: `calc(${st.padding}px + var(--fb-x, 0px))` } : {}),
        }}
      >
        {st.max_width ? <div className="mx-auto w-full" style={{ maxWidth: st.max_width }}>{children}</div> : children}
      </div>
    </div>
  );
}

function Heading({ s, st, compact = false, badge }: { s: CustomSection; st: CustomStyle; compact?: boolean; badge?: { bg: string; color: string } | undefined }) {
  const eyebrow = s.eyebrow?.trim(), title = s.title?.trim(), hl = s.title_highlight?.trim(), sub = s.subtitle?.trim();
  if (!eyebrow && !title && !hl && !sub) return null;
  return (
    <div style={{ marginBottom: compact ? 0 : s.heading_gap ?? 24 }}>
      {eyebrow && badge?.bg && <p className="mb-3"><span data-video-badge="" className="inline-block rounded-full px-4 py-1.5 text-[12px] font-bold uppercase leading-tight tracking-[0.06em]" style={{ background: badge.bg, color: badge.color }}>{eyebrow}</span></p>}
      {eyebrow && !badge?.bg && <p className="mb-2.5 text-[12px] font-semibold uppercase tracking-[0.18em]" style={{ color: st.accent_color }}>{eyebrow}</p>}
      {(title || hl) && (
        <h2 className="font-extrabold leading-[1.12] tracking-tight" style={{ ...ownFont(st), color: st.title_color, fontSize: st.title_size }}>
          {title}{title && hl ? ' ' : ''}{hl && <span style={{ color: st.accent_color }}>{hl}</span>}
        </h2>
      )}
      {sub && <p data-custom-subtitle className="mt-3 leading-relaxed" style={{ fontSize: Math.max(13, st.text_size), color: st.text_color }}>{sub}</p>}
    </div>
  );
}

function Img({ src, alt, ratio, radius, className = '' }: { src: string; alt: string; ratio?: string | undefined; radius: number; className?: string }) {
  return <img {...responsiveImage(src, '100vw')} alt={alt} loading="lazy" draggable={false} className={`block h-auto w-full object-cover ${className}`} style={{ aspectRatio: ratio, borderRadius: radius }} />;
}

function Body({ text, st }: { text?: string | undefined; st: CustomStyle }) {
  return text ? <p className="whitespace-pre-line leading-relaxed" style={{ fontSize: st.text_size, color: st.text_color }}>{text}</p> : null;
}

function IconBadge({ s, st, icon, size }: { s: CustomSection; st: CustomStyle; icon: string; size: number }) {
  const Icon = infoIcon(icon);
  const boxed = !!s.icon_bg;
  const color = s.icon_color ?? st.accent_color;
  return (
    <span data-benefit-icon={boxed ? '' : undefined} className="inline-grid shrink-0 place-items-center rounded-2xl" style={{ width: boxed ? size + 20 : size, height: boxed ? size + 20 : size, background: s.icon_bg || undefined, color, '--custom-icon-color': color } as CSSProperties}>
      <Icon size={size} strokeWidth={INFO_ICON_STROKE} />
    </span>
  );
}

/**
 * Grade 2 colunas: cada benefício num card próprio (fundo, borda e cantos), ícone num círculo
 * independente, título e descrição. Cards da mesma fileira têm a mesma altura (grade esticada).
 * --gs reduz espaços e textos em telas muito estreitas; no computador mantém as colunas da seção.
 */
function BenefitGridCards({ s, st, items }: { s: CustomSection; st: CustomStyle; items: CustomItem[] }) {
  const g = resolveGridCards(s, st);
  const desktopCols = isIntegratedBenefits(s) ? integratedColumns(s, items.length) : Math.max(1, Math.min(4, s.columns ?? 2));
  const px = (v: number) => `calc(${v}px * var(--gs, 1))`;
  const center = g.align === 'center';
  return (
    <div
      data-benefit-grid-cards=""
      className={`${GRID_CLS} [--gs:1] max-[359px]:[--gs:0.86] md:[--gs:1.08]`}
      style={{ '--cols': desktopCols, '--mcols': 2, gap: px(g.gap), textAlign: 'left' } as CSSProperties}
    >
      {items.map(it => {
        const Icon = it.icon ? infoIcon(it.icon) : null;
        return (
          <div
            key={it.id}
            data-benefit-card=""
            className="flex min-w-0 flex-col break-words"
            style={{
              background: g.bg, borderRadius: g.radius, padding: px(g.padding), minHeight: g.min_height || undefined,
              border: g.border_width > 0 ? `${g.border_width}px solid ${g.border_color || alpha(g.title_color, '1a')}` : undefined,
              alignItems: center ? 'center' : 'flex-start',
            }}
          >
            {Icon && (
              <span
                data-benefit-icon=""
                className="inline-grid shrink-0 place-items-center"
                style={{
                  width: g.icon_bg_on ? px(g.icon_box) : undefined, height: g.icon_bg_on ? px(g.icon_box) : undefined,
                  borderRadius: `${g.icon_radius}%`, background: g.icon_bg_on ? g.icon_bg : undefined, color: g.icon_color, marginBottom: px(g.icon_gap),
                  '--custom-icon-color': g.icon_color,
                } as CSSProperties}
              >
                <Icon size={Math.round(g.icon_size)} strokeWidth={g.icon_stroke} />
              </span>
            )}
            {it.title && <p data-custom-title className="w-full leading-[1.2] tracking-tight [text-wrap:balance]" style={{ color: g.title_color, fontSize: px(g.title_size), fontWeight: g.title_weight, textAlign: g.title_align }}>{it.title}</p>}
            {it.text && <p className="w-full whitespace-pre-line leading-[1.45] [text-wrap:pretty]" style={{ color: g.text_color, fontSize: px(g.text_size), fontWeight: g.text_weight, textAlign: g.text_align, marginTop: it.title ? px(g.text_gap) : 0 }}>{it.text}</p>}
          </div>
        );
      })}
    </div>
  );
}

/* ---------- seções ---------- */

function CustomSectionView({ section: s, preview, assistance }: { section: CustomSection; preview: boolean; assistance?: { storeId: string; productId: string } | undefined }) {
  const st = resolveStyle(s);
  const items = visibleItems(s);
  const ratio = ratioCss(s.ratio);
  const gap = s.gap ?? 12;
  const empty = (text: string) => (preview ? <Frame st={st}><Heading s={s} st={st} /><Placeholder show text={text} /></Frame> : null);

  if (s.type === 'service_locator') {
    // Mesma seção (e mesma busca) da Página inicial; só a aparência é deste produto.
    if (!s.locator) return null;
    const sp = locatorSpacing(s.locator);
    return <ServiceLocatorSection section={s.locator.section} storeId={assistance?.storeId} productId={assistance?.productId} preview={preview} placement={{ fullBleed: s.locator.full_bleed, spacingTop: sp.top, spacingBottom: sp.bottom, editorId: s.id }} />;
  }

  if (isEditorialSection(s)) {
    return <Frame st={st}><ProductEditorialSection section={s} style={st} /></Frame>;
  }

  if (s.type === 'highlight' || s.type === 'image_text') {
    const layout = s.layout ?? 'image_top';
    const hasText = !!(s.title?.trim() || s.title_highlight?.trim() || s.eyebrow?.trim() || s.subtitle?.trim() || s.text?.trim());
    if (!s.image && !hasText && !preview) return null;
    const img = s.image ? <Img src={s.image} alt={s.title || ''} ratio={ratio} radius={st.radius} /> : <Placeholder show={preview && (s.type === 'image_text' || !hasText)} text="Adicione uma imagem" />;
    const text = !hasText ? <Placeholder show={preview} text="Escreva o título e o texto no painel" /> : <div className="min-w-0"><Heading s={s} st={st} compact={!s.text?.trim()} /><Body text={s.text} st={st} /></div>;
    if (layout === 'overlay' && s.image) {
      return (
        <Frame st={{ ...st, bg: '', padding: 0, border_width: 0 }}>
          <div className="relative overflow-hidden" style={{ borderRadius: st.radius }}>
            <Img src={s.image} alt={s.title || ''} ratio={ratio} radius={0} />
            <div className="absolute inset-0 flex flex-col justify-center p-5 md:p-10" style={{ background: st.bg ? `linear-gradient(90deg, ${st.bg}ee 0%, ${st.bg}99 55%, transparent 100%)` : 'linear-gradient(90deg, rgba(0,0,0,.55), rgba(0,0,0,.1))', textAlign: st.align }}>
              {s.eyebrow && <p className="mb-2 max-w-[70%] text-[11px] font-semibold uppercase tracking-[0.18em]" style={{ color: st.accent_color }}>{s.eyebrow}</p>}
              {s.title && <h2 className="max-w-[70%] font-extrabold leading-tight tracking-tight" style={{ ...ownFont(st), color: st.title_color, fontSize: st.title_size }}>{s.title}{s.title_highlight && <> <span style={{ color: st.accent_color }}>{s.title_highlight}</span></>}</h2>}
              {s.subtitle && <p data-custom-subtitle className="mt-1.5 max-w-[70%]" style={{ color: st.text_color, fontSize: st.text_size }}>{s.subtitle}</p>}
              {s.text && <p className="mt-2 line-clamp-4 max-w-[70%] whitespace-pre-line" style={{ color: st.text_color, fontSize: st.text_size }}>{s.text}</p>}
            </div>
          </div>
        </Frame>
      );
    }
    const side = s.type === 'image_text' ? layout === 'left' || layout === 'right' : !!s.desktop_side;
    const imageFirst = s.type === 'image_text' ? layout !== 'right' && layout !== 'image_bottom' : layout !== 'text_top';
    const sideCls = side ? 'md:grid md:grid-cols-2 md:items-center md:gap-12' : '';
    return (
      <Frame st={st}>
        <div className={`flex flex-col gap-6 ${sideCls}`}>
          {imageFirst ? <>{img}{text}</> : <>{text}{img}</>}
        </div>
      </Frame>
    );
  }

  if (s.type === 'benefits') {
    if (!items.length) return empty('Adicione benefícios');
    const layout = s.layout ?? 'grid';
    const iconSize = s.icon_size ?? 24;
    const integrated = isIntegratedBenefits(s);
    const mcols = benefitMobileColumns(s);
    const itemTitle = resolveItemTitleSize(s, integrated ? 20 : 17);
    const textSize = Math.max(12, st.text_size - 1);
    // Duas colunas no celular: textos um pouco menores para caber sem cortar; no computador, o tamanho escolhido.
    const sizes = { '--it-m': `${mcols === 2 ? Math.min(itemTitle, 16) : itemTitle}px`, '--it-d': `${itemTitle}px`, '--tx-m': `${mcols === 2 ? Math.min(textSize, 13) : textSize}px`, '--tx-d': `${textSize}px` } as CSSProperties;
    const align = st.align === 'center' ? 'center' : st.align === 'right' ? 'flex-end' : 'flex-start';
    const inner = (it: CustomItem) => (
      <>
        {it.icon && <IconBadge s={s} st={st} icon={it.icon} size={iconSize} />}
        <div className="min-w-0 break-words">
          {it.title && <p data-custom-title className="font-bold leading-[1.2] tracking-tight" style={{ ...(st.font === 'poppins' ? { fontFamily: POPPINS_STACK, fontWeight: 700 } : {}), color: st.title_color, fontSize: 'var(--it)' }}>{it.title}</p>}
          {it.text && <p className={`${integrated ? 'mt-2' : 'mt-1'} whitespace-pre-line leading-relaxed`} style={{ color: st.text_color, fontSize: 'var(--tx)' }}>{it.text}</p>}
        </div>
      </>
    );
    if (isGridCards(s)) return <Frame st={st}><Heading s={s} st={st} /><BenefitGridCards s={s} st={st} items={items} /></Frame>;
    if (integrated) {
      // Um só contêiner: divisórias finas entre os benefícios (linhas no celular, grade no computador).
      const border = s.card_border || '#d8dad5';
      return (
        <Frame st={st}>
          <Heading s={s} st={st} />
          <div
            data-benefits-integrated=""
            data-mobile-columns={mcols}
            className={`${GRID_CLS} ${SIZE_CLS} overflow-hidden`}
            style={{ ...sizes, '--cols': integratedColumns(s, items.length), '--mcols': mcols, background: s.card_bg || '#f5f6f3', border: `1px solid ${border}`, borderRadius: st.radius, boxShadow: '0 12px 32px -22px rgba(11,14,13,.28)' } as CSSProperties}
          >
            {items.map(it => (
              <div key={it.id} className={`flex min-w-0 flex-col md:gap-4 md:px-7 md:py-9 ${mcols === 2 ? 'gap-3 px-3.5 py-6' : 'gap-4 px-7 py-8'}`} style={{ alignItems: align, boxShadow: `1px 0 0 ${border}, 0 1px 0 ${border}` }}>
                {inner(it)}
              </div>
            ))}
          </div>
        </Frame>
      );
    }
    const card = (it: CustomItem, cls = '') => (
      <div key={it.id} className={`flex min-w-0 flex-col gap-3 md:p-6 ${mcols === 2 ? 'p-4' : 'p-5'} ${cls}`} style={{ ...cardStyle(s, st), alignItems: align }}>{inner(it)}</div>
    );
    return (
      <Frame st={st}>
        <Heading s={s} st={st} />
        {layout === 'row' ? (
          <div className={`-mx-1 flex snap-x snap-mandatory overflow-x-auto px-1 pb-1 [scrollbar-width:none] ${SIZE_CLS}`} style={{ ...sizes, gap }}>{items.map(it => card(it, 'w-[72%] shrink-0 snap-start sm:w-[240px]'))}</div>
        ) : (
          <div className={`${GRID_CLS} ${SIZE_CLS}`} data-mobile-columns={mcols} style={{ ...sizes, ...colsStyle(s.columns ?? 2, gap, mcols) }}>{items.map(it => card(it))}</div>
        )}
      </Frame>
    );
  }

  if (s.type === 'comparison') {
    if (!items.length) return empty('Adicione diferenciais');
    const iconSize = s.icon_size ?? 20;
    const border = s.card_border || alpha(st.text_color, '1f');
    if (s.layout === 'columns') {
      return (
        <Frame st={st}>
          <Heading s={s} st={st} />
          <div className="overflow-hidden" style={{ ...cardStyle(s, st), textAlign: 'left' }}>
            {(s.col_label_1 || s.col_label_2) && (
              <div className="grid grid-cols-2 gap-4 px-4 py-3.5 text-[13px] font-bold uppercase tracking-wide" style={{ background: alpha(st.accent_color, '12'), color: st.accent_color }}>
                <span>{s.col_label_1}</span><span>{s.col_label_2}</span>
              </div>
            )}
            {items.map((it, i) => {
              const I = it.icon ? infoIcon(it.icon) : null;
              return (
                <div key={it.id} className={`grid grid-cols-2 gap-4 px-4 py-3.5 ${i || s.col_label_1 || s.col_label_2 ? 'border-t' : ''}`} style={{ borderColor: border, fontSize: st.text_size }}>
                  <span data-custom-title className="flex items-center gap-2 font-semibold" style={{ color: st.title_color }}>{I && <span className="shrink-0" style={{ color: s.icon_color ?? st.accent_color }}><I size={Math.min(iconSize, 22)} strokeWidth={INFO_ICON_STROKE} /></span>}{it.title}</span>
                  <span className="whitespace-pre-line" style={{ color: st.text_color }}>{it.text}</span>
                </div>
              );
            })}
          </div>
        </Frame>
      );
    }
    if (s.layout === 'plans') {
      return (
        <Frame st={st}>
          <Heading s={s} st={st} />
          <div className={GRID_CLS} style={{ ...colsStyle(s.columns ?? 1, gap), textAlign: 'left' }}>
            {items.map(it => (
              <div key={it.id} className="min-w-0 overflow-hidden" style={cardStyle(s, st)}>
                <div className="px-5 pb-5 pt-6" style={{ background: `linear-gradient(135deg, ${alpha(st.accent_color, '14')}, transparent 70%)` }}>
                  {it.kicker && <p className="text-[11px] font-semibold uppercase tracking-[0.2em]" style={{ color: st.accent_color }}>{it.kicker}</p>}
                  {it.title && <p data-custom-title className="mt-1 font-extrabold leading-none tracking-tight" style={{ color: st.title_color, fontSize: Math.round(st.title_size * 1.5) }}>{it.title}</p>}
                </div>
                {checkLines(it.text).length > 0 && (
                  <ul className="space-y-3 px-5 pb-6 pt-1">
                    {checkLines(it.text).map((line, i) => (
                      <li key={i} className="flex items-start gap-2.5 leading-snug" style={{ color: st.title_color, fontSize: st.text_size }}>
                        <Check size={18} strokeWidth={2.2} className="mt-px shrink-0" style={{ color: s.icon_color ?? st.accent_color }} />{line}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </Frame>
      );
    }
    return (
      <Frame st={st}>
        <Heading s={s} st={st} />
        <div className={GRID_CLS} style={{ ...colsStyle(s.columns ?? 1, gap), textAlign: 'left' }}>
          {items.map(it => (
            <div key={it.id} className="flex min-w-0 items-start gap-4 p-4 md:p-5" style={cardStyle(s, st)}>
              {it.icon && <span className="grid shrink-0 place-items-center rounded-xl" style={{ width: iconSize + 20, height: iconSize + 20, background: s.icon_bg || alpha(s.icon_color ?? st.accent_color, '14'), color: s.icon_color ?? st.accent_color }}>{(() => { const I = infoIcon(it.icon); return <I size={iconSize} strokeWidth={INFO_ICON_STROKE} />; })()}</span>}
              <div className="min-w-0">
                {it.title && <p data-custom-title className="font-bold leading-snug" style={{ color: st.title_color, fontSize: resolveItemTitleSize(s, 16) }}>{it.title}</p>}
                {it.text && <p className="mt-1 whitespace-pre-line leading-snug" style={{ color: st.text_color, fontSize: Math.max(12, st.text_size - 1) }}>{it.text}</p>}
              </div>
            </div>
          ))}
        </div>
      </Frame>
    );
  }

  if (s.type === 'gallery') {
    const imgs = items.filter(i => i.url);
    if (!imgs.length) return empty('Adicione imagens à galeria');
    const layout = s.layout ?? 'grid';
    const cols = Math.max(1, Math.min(4, s.columns ?? 2));
    const cap = resolveCaption(s, st);
    const capFont = fontOf(cap.font);
    const figure = (it: CustomItem, cls = '') => {
      const c = galleryCaption(it, cap);
      return (
        <figure key={it.id} className={`min-w-0 ${cls}`}>
          <Img src={it.url as string} alt={it.title || s.title || ''} ratio={ratio} radius={st.radius} />
          {c && (
            <figcaption className="min-w-0 break-words" style={{ marginTop: cap.gap, textAlign: cap.align }}>
              {c.title && <span className={`block font-semibold leading-snug ${capFont.className}`} style={{ ...capFont.style, color: cap.title_color, fontSize: cap.title_size }}>{c.title}</span>}
              {c.text && <span className={`block whitespace-pre-line leading-snug ${c.title ? 'mt-0.5' : ''}`} style={{ color: cap.text_color, fontSize: cap.text_size }}>{c.text}</span>}
            </figcaption>
          )}
        </figure>
      );
    };
    return (
      <Frame st={st}>
        <Heading s={s} st={st} />
        {layout === 'carousel' ? (
          <div className="-mx-1 flex snap-x snap-mandatory overflow-x-auto px-1 pb-1 [scrollbar-width:none]" style={{ gap }}>{imgs.map(it => figure(it, 'w-[82%] shrink-0 snap-start sm:w-[45%] lg:w-[32%]'))}</div>
        ) : layout === 'stack' ? (
          <div className="flex flex-col" style={{ gap }}>{imgs.map(it => figure(it))}</div>
        ) : (
          <div className="grid" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gap }}>{imgs.map(it => figure(it))}</div>
        )}
      </Frame>
    );
  }

  if (s.type === 'videos') {
    const vids = items.filter(i => i.url);
    if (!vids.length) return empty('Adicione vídeos');
    const layout = s.layout ?? 'stack';
    const v = resolveVideoCard(s, st);
    const highlights = visibleVideoHighlights(v);
    const border = v.video_border_width > 0 ? `${v.video_border_width}px solid ${v.video_border_color || '#ffffff'}` : undefined;
    const one = (it: CustomItem, cls = '', size: CSSProperties | null = null) => (
      <div key={it.id} className={`min-w-0 ${cls}`} style={size ?? undefined}>
        <ProductInlineVideo item={it} radius={st.radius} accent={v.play_color || st.accent_color} loop={s.loop !== false} autoplay={s.autoplay === true} controls={s.controls !== false} border={border} />
        {it.title && <p className="mt-2 font-medium leading-snug" style={{ color: st.text_color, fontSize: Math.max(12, st.text_size - 1) }}>{it.title}</p>}
      </div>
    );
    const media = layout === 'carousel' ? (
      <div className="-mx-1 flex snap-x snap-mandatory overflow-x-auto px-1 pb-1 [scrollbar-width:none]" style={{ gap }}>{vids.map(it => one(it, `${it.orientation === 'horizontal' ? 'w-[88%]' : 'w-[62%] sm:w-[34%]'} shrink-0 snap-start`))}</div>
    ) : layout === 'grid' ? (
      <div className="grid grid-cols-2" style={{ gap }}>{vids.map(it => one(it))}</div>
    ) : (
      <div className="flex flex-col items-center" style={{ gap }}>{vids.map(it => {
        const size = videoStackSize(v.size, it.orientation);
        return one(it, size ? '' : it.orientation === 'horizontal' ? 'w-full' : 'w-full max-w-[360px]', size);
      })}</div>
    );
    const hasText = !!(s.eyebrow?.trim() || s.title?.trim() || s.title_highlight?.trim() || s.subtitle?.trim() || highlights.length);
    const text = <><Heading s={s} st={st} badge={v.badge_bg ? { bg: v.badge_bg, color: v.badge_color } : undefined} />{highlights.length > 0 && <VideoHighlights list={highlights} v={v} st={st} gap={s.heading_gap ?? 24} />}</>;
    return (
      <Frame st={st} bleed={videoFullBleed(s, st)}>
        {s.desktop_side && hasText ? (
          <div className="md:grid md:grid-cols-2 md:items-center md:gap-10"><div className="min-w-0">{text}</div><div className="min-w-0">{media}</div></div>
        ) : <>{text}{media}</>}
      </Frame>
    );
  }

  if (s.type === 'reviews') {
    if (!items.length) return empty('Adicione avaliações reais com nome e depoimento');
    const resolved = resolveReviewsLook(s, st);
    const look = { ...resolved, preview_badge: preview && resolved.preview_badge };
    const list = (s.layout ?? 'carousel') === 'list';
    return (
      <Frame st={st} bleed={reviewsFullBleed(s, st)}>
        <Heading s={s} st={st} badge={look.badge_bg ? { bg: look.badge_bg, color: look.badge_color } : undefined} />
        {list ? (
          <div data-reviews-list="" className="flex flex-col" style={{ gap: look.gap, textAlign: 'left' }}>{items.map(it => <ReviewCard key={it.id} it={it} st={st} look={look} row />)}</div>
        ) : <ReviewsCarousel items={items} st={st} look={look} />}
      </Frame>
    );
  }

  if (s.type === 'before_after') {
    if (!beforeAfterReady(s)) return empty('Envie as duas fotos: antes e depois');
    return (
      <Frame st={st}>
        <Heading s={s} st={st} />
        <BeforeAfter section={s} st={st} ratio={ratio} />
        {s.text && <div className="mt-4"><Body text={s.text} st={st} /></div>}
      </Frame>
    );
  }

  if (s.type === 'value_cards') {
    if (!items.length) return empty('Adicione argumentos com números reais');
    const valueSize = s.value_size ?? 34;
    return (
      <Frame st={st}>
        <Heading s={s} st={st} />
        <div className={s.layout === 'grid' ? GRID_CLS : 'flex flex-col'} style={s.layout === 'grid' ? colsStyle(s.columns ?? 3, gap) : { gap }}>
          {items.map(it => {
            const color = it.color || st.title_color;
            const soft = it.color || st.text_color;
            return (
              <div key={it.id} className="flex min-w-0 flex-col gap-1.5 px-5 py-5 md:px-6 md:py-6" style={cardStyle(s, st, it.bg || undefined)}>
                {it.icon && <span className="mb-1" style={{ color: it.color || s.icon_color || st.accent_color }}>{(() => { const I = infoIcon(it.icon); return <I size={s.icon_size ?? 24} strokeWidth={INFO_ICON_STROKE} />; })()}</span>}
                {it.kicker && <p className="leading-snug" style={{ color: soft, opacity: it.color ? 0.85 : 1, fontSize: Math.max(12, st.text_size - 1) }}>{it.kicker}</p>}
                {it.title && <p data-custom-title className="font-extrabold leading-[1.05] tracking-tight" style={{ color, fontSize: valueSize }}>{it.title}</p>}
                {it.text && <p className="whitespace-pre-line leading-snug" style={{ color: soft, opacity: it.color ? 0.85 : 1, fontSize: Math.max(12, st.text_size - 1) }}>{it.text}</p>}
              </div>
            );
          })}
        </div>
      </Frame>
    );
  }

  if (s.type === 'steps') {
    if (!items.length) return empty('Adicione as etapas de uso');
    const iconSize = s.icon_size ?? 22;
    const border = s.card_border || alpha(st.text_color, '1f');
    const marker = (it: CustomItem, i: number) => {
      const I = it.icon ? infoIcon(it.icon) : null;
      return (
        <span className="grid size-11 shrink-0 place-items-center rounded-full text-[16px] font-extrabold" style={{ background: s.icon_color ?? st.accent_color, color: s.card_bg || '#ffffff' }}>
          {I ? <I size={Math.min(iconSize, 24)} strokeWidth={INFO_ICON_STROKE} /> : i + 1}
        </span>
      );
    };
    const media = (it: CustomItem) => (
      <>
        {it.url && <Img src={it.url} alt={it.title || ''} ratio={ratio} radius={Math.max(0, st.radius - 6)} className="mt-3" />}
        {it.video && <div className="mt-3"><ProductInlineVideo item={{ id: it.id, url: it.video, orientation: it.orientation ?? 'horizontal' }} radius={Math.max(0, st.radius - 6)} accent={st.accent_color} loop autoplay={false} controls /></div>}
      </>
    );
    const texts = (it: CustomItem, i: number) => (
      <>
        <p className="text-[11.5px] font-semibold uppercase tracking-[0.18em]" style={{ color: st.accent_color }}>{stepLabel(s, i)}</p>
        {it.title && <p data-custom-title className="mt-1 font-bold leading-snug" style={{ color: st.title_color, fontSize: resolveItemTitleSize(s, 17) }}>{it.title}</p>}
        {it.text && <p className="mt-1 whitespace-pre-line leading-relaxed" style={{ color: st.text_color, fontSize: Math.max(12, st.text_size - 1) }}>{it.text}</p>}
      </>
    );
    if (s.layout === 'list') {
      // Lista numerada (01, 02…) com divisórias finas entre os passos.
      return (
        <Frame st={st}>
          <Heading s={s} st={st} />
          <ol data-steps-list="" className="flex flex-col" style={{ textAlign: 'left' }}>
            {items.map((it, i) => (
              <li key={it.id} className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-5 py-5 md:gap-x-8 md:py-6" style={{ borderTop: `1px solid ${border}` }}>
                <span className="min-w-[2ch] leading-none tabular-nums" style={{ color: s.icon_color ?? st.accent_color, fontSize: s.value_size ?? 34, fontWeight: 300, ...(st.font === 'poppins' ? { fontFamily: POPPINS_STACK } : {}) }}>{stepNumber(i)}</span>
                <div className="min-w-0">
                  {it.title && <p data-custom-title className="font-bold leading-snug" style={{ ...(st.font === 'poppins' ? { fontFamily: POPPINS_STACK, fontWeight: 700 } : {}), color: st.title_color, fontSize: resolveItemTitleSize(s, 17) }}>{it.title}</p>}
                  {it.text && <p className="mt-1 whitespace-pre-line leading-relaxed" style={{ color: st.text_color, fontSize: Math.max(12, st.text_size - 1) }}>{it.text}</p>}
                  {media(it)}
                </div>
              </li>
            ))}
          </ol>
        </Frame>
      );
    }
    if (s.layout === 'grid') {
      return (
        <Frame st={st}>
          <Heading s={s} st={st} />
          <div className={GRID_CLS} style={{ ...colsStyle(s.columns ?? 3, gap), textAlign: 'left' }}>
            {items.map((it, i) => (
              <div key={it.id} className="flex min-w-0 flex-col p-5" style={cardStyle(s, st)}>
                {marker(it, i)}
                <div className="mt-4">{texts(it, i)}</div>
                {media(it)}
              </div>
            ))}
          </div>
        </Frame>
      );
    }
    return (
      <Frame st={st}>
        <Heading s={s} st={st} />
        <ol className="flex flex-col" style={{ textAlign: 'left' }}>
          {items.map((it, i) => (
            <li key={it.id} className="relative flex gap-4" style={{ paddingBottom: i === items.length - 1 ? 0 : gap + 8 }}>
              {i < items.length - 1 && <span aria-hidden className="absolute bottom-0 left-[21px] top-12 w-px" style={{ background: border }} />}
              {marker(it, i)}
              <div className="min-w-0 flex-1 p-4 md:p-5" style={cardStyle(s, st)}>
                {texts(it, i)}
                {media(it)}
              </div>
            </li>
          ))}
        </ol>
      </Frame>
    );
  }

  // FAQ
  if (!items.length) return empty('Adicione perguntas');
  return (
    <Frame st={st}>
      <Heading s={s} st={st} />
      <div className="flex flex-col gap-2.5" style={{ textAlign: 'left' }}>
        {items.map(it => <FaqItem key={it.id} item={it} s={s} st={st} />)}
      </div>
    </Frame>
  );
}

function FaqItem({ item: it, s, st }: { item: CustomItem; s: CustomSection; st: CustomStyle }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="overflow-hidden" style={cardStyle(s, st)}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex w-full items-center justify-between gap-4 px-4 py-4 text-left font-semibold md:px-5" style={{ ...(st.font === 'poppins' ? { fontFamily: POPPINS_STACK, fontWeight: 600 } : {}), color: st.title_color, fontSize: Math.max(14, st.text_size) }}>
        <span className="min-w-0">{it.title}</span>
        <span className="grid size-7 shrink-0 place-items-center rounded-full transition-transform duration-300" style={{ background: alpha(st.accent_color, '12'), color: st.accent_color, transform: open ? 'rotate(45deg)' : undefined }}><Plus size={16} /></span>
      </button>
      <div className="grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none" style={{ gridTemplateRows: open ? '1fr' : '0fr' }}>
        <div className="min-h-0 overflow-hidden">
          <p className="whitespace-pre-line px-4 pb-5 leading-relaxed md:px-5" style={{ color: st.text_color, fontSize: st.text_size }}>{it.text}</p>
        </div>
      </div>
    </div>
  );
}

/** Destaques curtos da seção de vídeo: etiquetas arredondadas com check. */
function VideoHighlights({ list, v, st, gap }: { list: VideoHighlight[]; v: VideoCardLook; st: CustomStyle; gap: number }) {
  return (
    <ul
      data-video-highlights=""
      className="flex w-full max-w-[440px] flex-col gap-2"
      style={{ marginBottom: gap, marginLeft: st.align === 'left' ? undefined : 'auto', marginRight: st.align === 'right' ? undefined : st.align === 'center' ? 'auto' : undefined, textAlign: 'left' }}
    >
      {list.map(h => (
        <li key={h.id} className="flex items-center gap-3 rounded-full border px-4 py-2.5 font-semibold leading-snug" style={{ background: v.hl_bg || alpha(v.hl_text, '14'), borderColor: v.hl_border || alpha(v.hl_text, '40'), color: v.hl_text, fontSize: Math.max(13, st.text_size) }}>
          <Check size={18} strokeWidth={2.6} className="shrink-0" style={{ color: v.hl_icon }} />
          <span className="min-w-0 break-words">{h.text}</span>
        </li>
      ))}
    </ul>
  );
}

/** Comparador arrastável: toque no celular, mouse no computador e setas do teclado. */
function BeforeAfter({ section: s, st, ratio }: { section: CustomSection; st: CustomStyle; ratio: string | undefined }) {
  const [pos, setPos] = useState(clampPercent(s.start ?? 50));
  useEffect(() => setPos(clampPercent(s.start ?? 50)), [s.start]);
  const ref = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const move = (x: number) => {
    const r = ref.current?.getBoundingClientRect();
    if (r && r.width) setPos(clampPercent(((x - r.left) / r.width) * 100));
  };
  const before = (s.label_before ?? 'Antes').trim(), after = (s.label_after ?? 'Depois').trim();
  return (
    <div
      ref={ref}
      role="slider" tabIndex={0} aria-label="Comparar antes e depois" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pos)}
      className="relative cursor-ew-resize touch-pan-y select-none overflow-hidden outline-none focus-visible:ring-2 focus-visible:ring-ring"
      style={{ borderRadius: st.radius, aspectRatio: ratio }}
      onPointerDown={e => { dragging.current = true; e.currentTarget.setPointerCapture(e.pointerId); move(e.clientX); }}
      onPointerMove={e => { if (dragging.current) move(e.clientX); }}
      onPointerUp={() => { dragging.current = false; }}
      onPointerCancel={() => { dragging.current = false; }}
      onKeyDown={e => {
        const step = e.shiftKey ? 10 : 4;
        if (e.key === 'ArrowLeft') { e.preventDefault(); setPos(p => clampPercent(p - step)); }
        else if (e.key === 'ArrowRight') { e.preventDefault(); setPos(p => clampPercent(p + step)); }
        else if (e.key === 'Home') { e.preventDefault(); setPos(0); }
        else if (e.key === 'End') { e.preventDefault(); setPos(100); }
      }}
    >
      <img {...responsiveImage(s.image_after ?? '', '100vw')} alt={after || 'Depois'} draggable={false} loading="lazy" className={ratio ? 'absolute inset-0 h-full w-full object-cover' : 'block h-auto w-full'} />
      <img {...responsiveImage(s.image ?? '', '100vw')} alt={before || 'Antes'} draggable={false} loading="lazy" className="absolute inset-0 h-full w-full object-cover" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }} />
      {before && <span className="pointer-events-none absolute left-3 top-3 rounded-full bg-foreground/65 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-background">{before}</span>}
      {after && <span className="pointer-events-none absolute right-3 top-3 rounded-full bg-foreground/65 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-background">{after}</span>}
      <span aria-hidden className="pointer-events-none absolute inset-y-0 w-[3px] -translate-x-1/2 bg-background shadow-[0_0_0_1px_rgba(0,0,0,.08)]" style={{ left: `${pos}%` }}>
        <span className="absolute left-1/2 top-1/2 grid size-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-background shadow-md" style={{ color: st.accent_color }}><ChevronsLeftRight size={20} /></span>
      </span>
    </div>
  );
}

/* ---------- Avaliações de Clientes ---------- */

type RLook = ReturnType<typeof resolveReviewsLook>;
function initial(name: string) { return name.trim().charAt(0).toLocaleUpperCase('pt-BR'); }

function ReviewMedia({ it, radius, accent, look }: { it: CustomItem; radius: number; accent: string; look: RLook }) {
  if (!it.url) return null;
  const aspect = reviewMediaAspect(look, it);
  if (it.media_type === 'video') return <ProductInlineVideo item={it} radius={radius} accent={accent} loop={false} autoplay={false} controls={false} aspectRatio={look.compact ? aspect : undefined} />;
  return <img {...responsiveImage(it.url, '100vw')} alt="" loading="lazy" draggable={false} className="block w-full object-cover" style={{ borderRadius: radius, aspectRatio: aspect }} />;
}

/** Depoimento resumido em N linhas com "Ler mais"/"Ler menos"; o botão só aparece quando o texto passa do limite. */
function ReviewText({ text, lines, st, accent }: { text: string; lines: number | null; st: CustomStyle; accent: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [open, setOpen] = useState(false);
  const [overflow, setOverflow] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || !lines || open) return;
    const check = () => setOverflow(el.scrollHeight - el.clientHeight > 1);
    check();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [lines, open, text]);
  const clamp: CSSProperties = lines && !open ? { display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: lines, overflow: 'hidden' } : {};
  return (
    <div className="min-w-0">
      <p ref={ref} data-review-text="" className="whitespace-pre-line leading-snug" style={{ color: st.text_color, fontSize: st.text_size, ...clamp }}>{text}</p>
      {lines && (overflow || open) && (
        <button type="button" aria-expanded={open} onClick={() => setOpen(v => !v)} className="mt-1 text-[13px] font-semibold underline-offset-2 hover:underline" style={{ color: accent }}>
          {open ? 'Ler menos' : 'Ler mais'}
        </button>
      )}
    </div>
  );
}

/**
 * Selo compacto "Comprador verificado" (escudo com check, SVG inline — sem imagens extras).
 * Em cards estreitos a fonte diminui pela largura disponível (nunca abaixo de 10px), sem cortar o texto.
 */
function VerifiedBadge({ look, kind = 'verified' }: { look: RLook; kind?: 'verified' | 'customer' }) {
  const px = look.verified_bg ? look.verified_padding : 0;
  const py = look.verified_bg ? Math.max(2, Math.round(look.verified_padding * 0.4)) : 0;
  const fit = `clamp(10px, calc((100cqi - ${px * 2 + 8}px) / 13.6), ${look.verified_size}px)`;
  const icon = `min(${look.verified_icon_size}px, 1.3em)`;
  return (
    <div style={{ containerType: 'inline-size' }}>
      <span data-verified-badge="" className="inline-flex max-w-full items-center gap-1.5 font-semibold leading-tight"
        style={{ background: look.verified_bg || undefined, color: look.verified_color, fontSize: fit, borderRadius: look.verified_radius, padding: `${py}px ${px}px` }}>
        <svg aria-hidden="true" viewBox="0 0 24 24" className="shrink-0" style={{ width: icon, height: icon }}>
          {kind === 'verified' ? <>
            <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" fill={look.verified_icon_color} />
            <path d="m8.5 12.2 2.4 2.4 4.6-4.8" fill="none" stroke={look.verified_bg || '#ffffff'} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
          </> : <>
            <path d="M12 3c5 0 9 3.4 9 7.6s-4 7.6-9 7.6c-.9 0-1.8-.1-2.6-.3L5 20l1-3.7C4.2 14.9 3 12.9 3 10.6 3 6.4 7 3 12 3z" fill={look.verified_icon_color} />
            <path d="M12 14.2s-3.4-2-3.4-4.2a1.8 1.8 0 0 1 3.4-.8 1.8 1.8 0 0 1 3.4.8c0 2.2-3.4 4.2-3.4 4.2z" fill={look.verified_bg || '#ffffff'} />
          </>}
        </svg>
        <span className="min-w-0">{kind === 'verified' ? VERIFIED_BADGE_TEXT : customerBadgeText(look)}</span>
      </span>
    </div>
  );
}

function ReviewCard({ it, st, look, row = false }: { it: CustomItem; st: CustomStyle; look: RLook; row?: boolean }) {
  const rating = reviewRating(it.rating);
  const innerR = Math.max(0, look.radius - 6);
  const border = look.border_width > 0 ? `${look.border_width}px solid ${look.border_color || alpha(st.text_color, '26')}` : undefined;
  const body = (
    <div className="flex min-w-0 flex-1 flex-col" style={{ gap: look.compact ? look.item_gap : 6 }}>
      <div className="flex gap-0.5" role="img" aria-label={`Nota ${rating} de 5`}>
        {[1, 2, 3, 4, 5].map(n => <Star key={n} size={17} style={{ color: look.star_color }} fill={n <= rating ? 'currentColor' : 'none'} strokeWidth={1.6} />)}
      </div>
      {(() => { const kind = reviewBadgeKind(it, look, look.preview_badge); return kind ? <VerifiedBadge look={look} kind={kind} /> : null; })()}
      {it.title?.trim() && <p className="font-extrabold leading-tight" style={{ ...ownFont(st), color: st.title_color, fontSize: Math.max(16, st.text_size + 3) }}>{it.title}</p>}
      <ReviewText text={it.text ?? ''} lines={reviewClampLines(look)} st={st} accent={look.name_color} />
      <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 ${look.compact ? 'pt-1' : 'mt-auto pt-2'}`}>
        <span className="flex min-w-0 items-center gap-2">
          <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full text-[14px] font-bold" style={{ background: alpha(look.name_color, '1a'), color: look.name_color }}>{initial(it.name ?? '')}</span>
          <span className="truncate text-[14px] font-bold" style={{ color: look.name_color }}>{it.name}</span>
        </span>
        {it.date?.trim() && <span className="text-[12px]" style={{ color: st.text_color }}>{it.date}</span>}
        {reviewSourceLabel(it) && <span className="text-[12px] italic" style={{ color: st.text_color, opacity: 0.8 }}>{reviewSourceLabel(it)}</span>}
      </div>
    </div>
  );
  return (
    <article data-review-card="" className={`flex min-w-0 ${look.compact ? '' : 'h-full'} ${row ? `flex-row ${look.compact ? 'items-start' : 'items-stretch'} gap-3` : 'flex-col gap-3'}`} style={{ background: look.card_bg, border, borderRadius: look.radius, padding: look.padding }}>
      {it.url && <div className={row ? 'w-[38%] max-w-[200px] shrink-0' : 'w-full'}><ReviewMedia it={it} radius={innerR} accent={st.accent_color} look={look} /></div>}
      {body}
    </article>
  );
}

/** Carrossel com toque (Embla); no celular ~1,2 cards visíveis, no computador até 3. */
function ReviewsCarousel({ items, st, look }: { items: CustomItem[]; st: CustomStyle; look: RLook }) {
  const [ref, api] = useEmblaCarousel({ align: 'start', containScroll: 'trimSnaps' });
  const [sel, setSel] = useState(0);
  const [snaps, setSnaps] = useState<number[]>([]);
  useEffect(() => {
    if (!api) return;
    const upd = () => { setSel(api.selectedScrollSnap()); setSnaps(api.scrollSnapList()); };
    upd(); api.on('select', upd); api.on('reInit', upd);
    return () => { api.off('select', upd); api.off('reInit', upd); };
  }, [api]);
  const arrow = 'absolute top-[38%] z-10 hidden size-10 -translate-y-1/2 place-items-center rounded-full bg-background shadow-md sm:grid disabled:opacity-0';
  return (
    <div className="relative" style={{ textAlign: 'left' }}>
      <div ref={ref} className="overflow-hidden" style={{ touchAction: 'pan-y pinch-zoom' }}>
        <div className={`flex ${look.compact ? 'items-start' : ''}`} style={{ marginLeft: -look.gap }}>
          {items.map((it, i) => (
            <div key={it.id} className="min-w-0 shrink-0 grow-0 basis-[82%] transition-opacity sm:basis-1/2 lg:basis-1/3" style={{ paddingLeft: look.gap, opacity: snaps.length > 1 && i !== sel ? 0.92 : 1 }}>
              <ReviewCard it={it} st={st} look={look} />
            </div>
          ))}
        </div>
      </div>
      {snaps.length > 1 && <>
        <button type="button" aria-label="Avaliação anterior" disabled={!api?.canScrollPrev()} onClick={() => api?.scrollPrev()} className={`${arrow} left-1`} style={{ color: look.arrow_color }}><ChevronLeft size={22} /></button>
        <button type="button" aria-label="Próxima avaliação" disabled={!api?.canScrollNext()} onClick={() => api?.scrollNext()} className={`${arrow} right-1`} style={{ color: look.arrow_color }}><ChevronRight size={22} /></button>
        {look.dots && <div className="mt-4 flex justify-center gap-2">{snaps.map((_, i) => <button key={i} type="button" aria-label={`Ir para avaliação ${i + 1}`} onClick={() => api?.scrollTo(i)} className="size-2.5 rounded-full transition-transform" style={{ background: look.arrow_color, opacity: i === sel ? 1 : 0.25, transform: i === sel ? 'scale(1.15)' : undefined }} />)}</div>}
      </>}
    </div>
  );
}
