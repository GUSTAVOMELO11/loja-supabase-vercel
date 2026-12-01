import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { Block } from "@/components/product/DescriptionBlocks";
import { sanitizeHtml } from "@/lib/sanitize-html";
import type { DescriptionBlock, Product, StoreSettings } from "@/lib/product-types";
import type { BenefitIconStyle } from "@/lib/benefit-icons";
import {
  INFO_ICON_STROKE, infoIcon, parseBasicText, resolveInfoCardLook, resolveInfoStyles, resolveInfoTabCardLook, visibleInfoCards, visibleInfoItems,
  type InfoContent, type InlinePart, type ProductInfoConfig,
} from "@/lib/product-info";
import { BenefitIcon } from "./BenefitIcon";

function Inline({ parts }: { parts: InlinePart[] }) {
  return <>{parts.map((p, i) => (p.bold ? <strong key={i} className="font-semibold">{p.text}</strong> : <span key={i}>{p.text}</span>))}</>;
}

function Content({ content }: { content: InfoContent }) {
  if (content.kind === "html") {
    return (
      <div
        className="space-y-3 [&_h2]:mt-4 [&_h2]:text-[17px] [&_h2]:font-bold [&_h3]:mt-3 [&_h3]:text-[15px] [&_h3]:font-bold [&_img]:my-2 [&_img]:max-w-full [&_img]:rounded-lg [&_iframe]:my-2 [&_iframe]:w-full [&_iframe]:rounded-lg [&_li]:ml-5 [&_ol]:list-decimal [&_ul]:list-disc [&_a]:underline [&_video]:w-full [&_video]:rounded-lg"
        dangerouslySetInnerHTML={{ __html: sanitizeHtml(content.html) }}
      />
    );
  }
  if (content.kind === "blocks") return <div className="space-y-3">{content.blocks.map((b, i) => <Block key={i} block={b as unknown as DescriptionBlock} />)}</div>;
  if (content.kind === "specs") {
    return (
      <dl className="divide-y divide-sn-line">
        {content.specs.map((s) => <div key={s.label} className="flex justify-between gap-4 py-2"><dt>{s.label}</dt><dd className="text-right">{s.value}</dd></div>)}
      </dl>
    );
  }
  return (
    <div className="space-y-3">
      {parseBasicText(content.text).map((b, i) =>
        b.type === "ul"
          ? <ul key={i} className="ml-5 list-disc space-y-1">{b.items.map((it, j) => <li key={j}><Inline parts={it} /></li>)}</ul>
          : <p key={i}>{b.lines.map((l, j) => <span key={j}>{j > 0 && <br />}<Inline parts={l} /></span>)}</p>,
      )}
    </div>
  );
}

/** Seção "Informações e Garantias" da página de produto: cartões com ícone + abas expansíveis. */
export function ProductInfoSection({ config, product, store, preview = false, iconStyle = "line" }: { config: ProductInfoConfig; product: Product; store: StoreSettings; preview?: boolean | undefined; iconStyle?: BenefitIconStyle | undefined }) {
  const { card: cs, accordion: as, layout } = resolveInfoStyles(config);
  const cards = visibleInfoCards(config);
  const items = visibleInfoItems(config, { product, policies: store.policies }, preview);
  const [open, setOpen] = useState<string[]>([]);
  if (!cards.length && !items.length) return null;
  const toggle = (id: string) =>
    setOpen((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : as.single_open ? [id] : [...cur, id]));
  const twoCols = layout.desktop_columns === 2 && cards.length > 1;

  return (
    <div
      data-editor-section="product-info"
      style={{
        marginTop: layout.section_top, marginBottom: layout.section_bottom, maxWidth: `${layout.width}%`,
        marginLeft: layout.align === "left" ? 0 : "auto", marginRight: layout.align === "right" ? 0 : "auto",
      }}
    >
      {cards.length > 0 && (
        <div className={`grid min-w-0 ${twoCols ? "lg:grid-cols-2" : ""}`} style={{ gap: cs.gap }}>
          {cards.map((c) => {
            const look = resolveInfoCardLook(c, config.card_style, iconStyle);
            const box = {
              background: look.background, borderRadius: look.radius, padding: look.padding, border: look.border,
              minHeight: (c.min_height ?? cs.min_height) || undefined, width: `${c.width ?? cs.width}%`,
            };
            const title = c.title && <p className="min-w-0 break-words leading-tight" style={{ color: c.title_color ?? "#111111", fontSize: cs.title_size, fontWeight: Number(cs.title_weight) }}>{c.title}</p>;
            const desc = (gap: number) => c.description && <p className="break-words leading-snug" style={{ marginTop: c.title ? gap : 0, color: c.desc_color ?? "#222222", fontSize: cs.desc_size }}>{c.description}</p>;
            if (c.model === 'minimalist' || c.model === 'highlight') {
              const Icon = infoIcon(c.icon);
              const highlighted = c.model === 'highlight';
              return <div key={c.id} data-info-card={c.model} className="flex min-w-0 max-w-full items-center gap-3" style={box}>
                <span className="grid shrink-0 place-items-center" style={{ width: highlighted ? 42 : 32, height: highlighted ? 42 : 32, borderRadius: highlighted ? '50%' : undefined, background: highlighted ? look.iconColor : undefined, color: highlighted ? '#ffffff' : look.iconColor }}>
                  <Icon size={highlighted ? 25 : 28} strokeWidth={1.7} aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  {c.title && <p style={{ color: c.title_color ?? '#171717', fontSize: cs.title_size, fontWeight: 600, lineHeight: 1.4, overflowWrap: 'anywhere' }}>{c.title}</p>}
                  {c.description && <p style={{ marginTop: 4, color: c.desc_color ?? '#262626', fontSize: cs.desc_size, lineHeight: 1.55, overflowWrap: 'anywhere' }}>{c.description}</p>}
                </div>
              </div>;
            }
            if (look.premium) {
              // Estilo dos Cards: ícone ao lado do bloco de texto, no mesmo padrão dos cards de Compra e pagamento.
              const glyph = look.iconStyle === "line" ? cs.icon_size : Math.max(14, Math.round(cs.icon_size * 0.75));
              return (
                <div key={c.id} data-info-card="premium" className="flex min-w-0 max-w-full items-center" style={{ ...box, gap: cs.inner_gap }}>
                  <BenefitIcon id={c.icon} style={look.iconStyle} color={look.iconColor} size={glyph} badgeBg={look.badgeBg} finish="luminous" />
                  <div className="min-w-0 flex-1">{title}{desc(cs.text_gap)}</div>
                </div>
              );
            }
            const Icon = infoIcon(c.icon);
            return (
              <div key={c.id} className="min-w-0 max-w-full" style={box}>
                <div className="flex min-w-0 items-center" style={{ gap: cs.inner_gap }}>
                  <Icon aria-hidden size={cs.icon_size} strokeWidth={INFO_ICON_STROKE} className="shrink-0" style={{ color: look.iconColor }} />
                  {title}
                </div>
                {c.description && <p className="break-words leading-snug" style={{ marginTop: cs.text_gap, color: c.desc_color ?? "#222222", fontSize: cs.desc_size }}>{c.description}</p>}
              </div>
            );
          })}
        </div>
      )}
      {items.length > 0 && as.cards && (
        // "Abas em cards": cada aba em um card individual, mantendo o mesmo abrir/fechar da lista.
        <div className="grid min-w-0" style={{ marginTop: cards.length ? layout.cards_to_accordion : 0, gap: as.card_gap }}>
          {items.map(({ item, content }) => {
            const look = resolveInfoTabCardLook(item, config, iconStyle);
            const isOpen = open.includes(item.id);
            const panelId = `info-${item.id}`;
            const titleColor = item.title_color ?? as.title_color;
            const glyph = look.iconStyle === "line" ? as.icon_size : Math.max(14, Math.round(as.icon_size * 0.9));
            return (
              <div
                key={item.id}
                data-info-tab="card"
                className="min-w-0 max-w-full overflow-hidden"
                style={{ background: look.background, border: look.border, borderRadius: look.radius, boxShadow: look.shadow }}
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => toggle(item.id)}
                  className="flex w-full min-w-0 items-center text-left"
                  style={{ minHeight: as.row_height, padding: look.padding, gap: 12 }}
                >
                  <BenefitIcon id={item.icon} style={look.iconStyle} color={look.iconColor} size={glyph} badgeBg={look.badgeBg} finish="luminous" />
                  <span className="min-w-0 flex-1 break-words leading-tight" style={{ color: titleColor, fontSize: as.title_size, fontWeight: look.titleWeight }}>{item.title}</span>
                  <ChevronDown aria-hidden size={20} strokeWidth={1.9} className={`shrink-0 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`} style={{ color: look.iconColor }} />
                </button>
                {isOpen && (
                  <div id={panelId} className="min-w-0 break-words leading-relaxed" style={{ color: item.text_color ?? as.text_color, fontSize: as.text_size, paddingInline: look.padding, paddingBottom: look.padding }}>
                    <div className="border-t pt-3" style={{ borderColor: as.card_border_color }}>
                      {content ? <Content content={content} /> : <p className="italic opacity-70">Sem conteúdo cadastrado para este produto ou loja. Na loja publicada, esta aba fica oculta até o conteúdo existir.</p>}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
      {items.length > 0 && !as.cards && (
        <div
          style={{
            marginTop: cards.length ? layout.cards_to_accordion : 0, borderTop: as.divider_width ? `${as.divider_width}px solid ${as.divider_color}` : undefined,
            background: as.bg, borderRadius: as.radius, overflow: as.radius ? "hidden" : undefined,
          }}
        >
          {items.map(({ item, content }) => {
            const Icon = infoIcon(item.icon);
            const isOpen = open.includes(item.id);
            const panelId = `info-${item.id}`;
            return (
              <div key={item.id} style={{ borderBottom: as.divider_width ? `${as.divider_width}px solid ${item.divider_color ?? as.divider_color}` : undefined }}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => toggle(item.id)}
                  className="flex w-full items-center gap-3 text-left"
                  style={{ minHeight: as.row_height, paddingInline: as.radius ? 12 : 0 }}
                >
                  <Icon aria-hidden size={as.icon_size} strokeWidth={INFO_ICON_STROKE} className="shrink-0" style={{ color: item.icon_color ?? as.icon_color }} />
                  <span className="min-w-0 flex-1 break-words" style={{ color: item.title_color ?? as.title_color, fontSize: as.title_size }}>{item.title}</span>
                  <ChevronDown aria-hidden size={18} strokeWidth={INFO_ICON_STROKE} className={`shrink-0 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`} style={{ color: item.title_color ?? as.title_color }} />
                </button>
                {isOpen && (
                  <div id={panelId} className="min-w-0 break-words leading-relaxed" style={{ color: item.text_color ?? as.text_color, fontSize: as.text_size, paddingBottom: as.spacing, paddingInline: as.radius ? 12 : 0 }}>
                    {content ? <Content content={content} /> : <p className="italic opacity-70">Sem conteúdo cadastrado para este produto ou loja. Na loja publicada, esta aba fica oculta até o conteúdo existir.</p>}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
