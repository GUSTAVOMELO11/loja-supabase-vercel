import { responsiveImage } from '@/lib/media-url';
import { Banknote, ChevronRight, CreditCard, Minus, Plus, ShoppingCart } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type Ref } from "react";

import { brl } from "@/lib/format";
import { resolvePaymentMethods } from "@/lib/payment-methods";
import { withPaymentConditions } from "@/lib/store-discounts";
import {
  badgeLabel, buttonRadius, installmentSummary, methodsMetrics, pixOffer, resolveVision, resolveVisionCards, savingsPercent, shapeRadius, stockNotice, stockText,
  benefitColumns, visibleBenefits, visionCardStyle, type ProductPurchaseConfig,
} from "@/lib/product-purchase";
import { optionSelectable, variantPricing, type Product, type StoreSettings } from "@/lib/product-types";
import { ProductVariants } from "./ProductVariants";
import { BenefitIcon } from "./BenefitIcon";
import { useBenefitTextFit } from "./useBenefitTextFit";
import { PaymentOptionsDialog, PixIcon } from "./ProductPurchaseBlock";
import { ProductPaymentOptions } from './ProductPaymentOptions';
import { referencePaymentOptions } from '@/lib/product-payment-options';

type Props = {
  variantDevice?: 'mobile' | 'desktop' | undefined;
  product: Product;
  store: StoreSettings;
  config: ProductPurchaseConfig;
  qty: number;
  setQty: (fn: (q: number) => number) => void;
  onBuy: (selection: Record<string, string>) => void;
  onCart: (selection: Record<string, string>) => void;
  ctaRef: Ref<HTMLDivElement>;
  onSelectionChange?: (selection: Record<string, string>) => void;
  onVariantChoose?: (selection: Record<string, string>) => void;
};

/** Primeira opção vendável de cada grupo, como na referência (variante já marcada). */
function firstSelection(product: Product): Record<string, string> {
  const out: Record<string, string> = {};
  for (const group of product.variants ?? []) {
    const opt = group.options.find((o) => optionSelectable(product, out, group.name, o.value));
    if (opt) out[group.name] = opt.value;
  }
  return out;
}

/**
 * Modelo "Tema Vision" da seção Compra e pagamento. Só apresentação: preços, Pix, parcelas, variantes e
 * estoque vêm do produto e das regras da loja; carrinho e checkout continuam no BuySheet existente.
 */
export function VisionPurchaseBlock({ product, store, config, qty, setQty, onBuy, onCart, ctaRef, onSelectionChange, onVariantChoose, variantDevice }: Props) {
  const c = resolveVision(config);
  const [methodsOpen, setMethodsOpen] = useState(false);
  const [selection, setSelection] = useState<Record<string, string>>(() => firstSelection(product));
  useEffect(() => { onSelectionChange?.(selection); }, [selection, onSelectionChange]);
  const groups = (product.variants ?? []).filter((g) => g.options.length > 0);
  const complete = groups.every((g) => selection[g.name]);
  const pricing = variantPricing(product, selection);
  const price = complete ? pricing.price : product.price;
  const previous = complete ? pricing.previous_price : product.previous_price;
  const stock = complete ? pricing.stock : Number(product.stock ?? 0);

  const pay = useMemo(() => withPaymentConditions(resolvePaymentMethods(store.checkout?.payment_methods), store.home, product.sections), [store.checkout?.payment_methods, store.home, product.sections]);
  const priceCents = Math.round(price * 100);
  const pct = savingsPercent(price, previous);
  const pix = pixOffer(priceCents, pay);
  const inst = installmentSummary(priceCents, pay);
  const radius = buttonRadius(c);
  const m = methodsMetrics(c);
  const notice = c.stock_show ? stockNotice(stock, product.catalog?.stock_tracked === true, c.stock_limit) : null;
  const maxQty = Math.max(1, Math.min(stock || 1, 20));
  const center = c.title_align === "center";
  // "Estilo dos Cards" (opcional): só envolve as informações já existentes; desligado = layout atual.
  const cards = resolveVisionCards(c.cards);
  const cardBox = visionCardStyle(cards);
  const priceCard = cards.enabled && cards.price_show;
  const benefits = cards.enabled && cards.benefits_show ? visibleBenefits(cards) : [];
  const methodsAvailable = c.methods_show && (pay.pix.enabled || pay.card.enabled);
  const referenceMethods = referencePaymentOptions(store.id, store.home?.product_payment_options);
  const paymentOptions = <ProductPaymentOptions pay={pay} priceCents={priceCents} config={store.home?.product_payment_options} legacyVisible={c.methods_show} />;
  const methodsCard = cards.enabled && cards.methods_show;
  // Título e descrição de cada benefício sempre em uma linha cada (mesmo tamanho em todos os benefícios).
  const benefitsRef = useRef<HTMLDivElement>(null);
  useBenefitTextFit(benefitsRef, [
    benefits.map((b) => `${b.title}|${b.subtitle ?? ""}`).join("§"), cards.benefits_layout, cards.benefits_title_size,
    cards.benefits_text_size, cards.benefits_uppercase, cards.benefits_icon_size, cards.padding, cards.benefits_mobile_cols,
  ]);

  const beside = c.badge_position === "beside";
  const badge = c.badge_show && pct !== null && (
    <span
      data-vision-badge
      className="inline-flex items-center whitespace-nowrap font-bold uppercase leading-none"
      style={{ background: c.badge_bg, color: c.badge_color, borderRadius: shapeRadius(c.badge_shape), fontSize: c.badge_size, padding: `${Math.round(c.badge_size * 0.45)}px ${Math.round(c.badge_size * 0.6)}px` }}
    >
      {badgeLabel(c.badge_text, pct)}
    </span>
  );

  const choose = (group: string, value: string) => {
    if (value && !optionSelectable(product, selection, group, value)) return;
    const next = { ...selection, [group]: value };
    setSelection(next);
    onVariantChoose?.(next);
  };

  const text = stockText(c.stock_text);
  const priceInfo = (
      <div className={`flex w-full flex-col ${center ? "items-center" : "items-start"}`}>
        <div className={`flex flex-wrap items-center gap-x-2.5 gap-y-1 ${center ? "justify-center" : ""}`}>
          <span data-price style={{ color: c.price_color, fontSize: c.price_size, fontWeight: c.price_weight, lineHeight: 1.1 }}>{brl(price)}</span>
          {c.compare_show && previous > price && (
            <span data-price className="line-through" style={{ color: c.compare_color, fontSize: c.compare_size, lineHeight: 1.1 }}>{brl(previous)}</span>
          )}
          {beside && badge}
        </div>
        {referenceMethods && store.home?.product_payment_options?.position === 'after_price' && paymentOptions}
        {c.installments_show && inst && (
          <p data-vision-installments className="mt-2 flex items-center gap-2 leading-tight" style={{ color: c.installments_color, fontSize: c.installments_size }}>
            {c.installments_icon_show && <CreditCard size={Math.round(c.installments_size * 1.15)} strokeWidth={1.6} className="shrink-0" />}
            <span>até {inst.n}x de <strong style={{ color: c.installments_value_color }}>{brl(inst.installmentCents / 100)}</strong>{inst.free ? " sem juros" : ""}</span>
          </p>
        )}
        {c.pix_show && pix && (
          <p data-vision-pix className="mt-1.5 flex flex-wrap items-center gap-2 leading-tight" style={{ color: c.pix_text, fontSize: c.pix_title_size }}>
            <PixIcon size={c.pix_icon_size} color={c.pix_icon} />
            <span>ou <strong data-price style={{ color: c.pix_price_color }}>{brl(pix.pixCents / 100)}</strong> no Pix</span>
            {c.pix_badge_show && pix.label && (
              <span
                className={`inline-flex items-center whitespace-nowrap rounded-full font-bold leading-none${c.pix_badge_pulse ? " pix-badge-pulse" : ""}`}
                style={{ background: c.pix_badge_bg, color: c.pix_badge_color, fontSize: c.pix_badge_size, padding: `${Math.round(c.pix_badge_size * 0.42)}px ${Math.round(c.pix_badge_size * 0.8)}px` }}
              >
                {pix.label}
              </span>
            )}
          </p>
        )}
      </div>
  );

  return (
    <div
      data-editor-section="price"
      data-purchase-model="vision"
      className={`flex flex-col ${center ? "items-center text-center" : "items-start"}`}
      style={{ gap: cards.enabled ? cards.gap : c.gap, paddingTop: c.padding_top, paddingBottom: c.padding_bottom }}
    >
      {priceCard ? (
        <div data-vision-price-card className={`flex w-full flex-col ${center ? "items-center" : "items-start"}`} style={{ ...cardBox, gap: Math.round(cards.padding * 0.6) }}>
          {!beside && badge}
          {priceInfo}
        </div>
      ) : (
        <>
          {!beside && badge}
          {priceInfo}
        </>
      )}

      {referenceMethods && store.home?.product_payment_options?.position !== 'after_price' && paymentOptions}
      {benefits.length > 0 && (() => {
        const cols = benefitColumns(benefits.length, cards.benefits_mobile_cols);
        const stacked = cards.benefits_layout === "stacked";
        const style = cards.benefits_icon_style;
        const iconSize = cards.benefits_icon_size ?? 24;
        const legacyIcon = style === "line" && cards.benefits_icon_size === undefined;
        const titleColor = cards.benefits_title_color ?? c.installments_color;
        const textColor = cards.benefits_text_color ?? c.installments_color;
        return (
          <div
            ref={benefitsRef}
            data-vision-benefits
            data-benefits-layout={cards.benefits_layout}
            className="grid w-full grid-cols-[repeat(var(--bm),minmax(0,1fr))] sm:grid-cols-[repeat(var(--bd),minmax(0,1fr))]"
            style={{
              ...cardBox, paddingInline: Math.max(4, Math.round(cards.padding * 0.4)),
              rowGap: cols.mobile < cols.desktop ? Math.max(10, Math.round(cards.padding * 0.7)) : undefined,
              ["--bm" as string]: cols.mobile, ["--bd" as string]: cols.desktop,
            }}
          >
            {benefits.map((b, i) => {
              const dividers = cards.benefits_dividers;
              const leftM = dividers && i % cols.mobile !== 0;
              const leftD = dividers && i > 0;
              const topM = dividers && i >= cols.mobile && cols.mobile < cols.desktop;
              const border = `${leftM ? "border-l" : "border-l-0"} ${leftD ? "sm:border-l" : "sm:border-l-0"} ${topM ? "border-t pt-2.5 sm:border-t-0 sm:pt-0" : ""}`;
              const icon = (
                <BenefitIcon
                  id={b.icon}
                  style={style}
                  color={b.color ?? cards.icon_color}
                  size={iconSize}
                  badgeBg={cards.benefits_badge_bg}
                  className={legacyIcon ? "size-[22px] sm:size-7" : undefined}
                />
              );
              const title = (
                <strong
                  data-bl="t"
                  className={`block w-full whitespace-nowrap font-semibold leading-tight ${cards.benefits_title_size ? "" : "text-[length:calc(12px*var(--bt-s,1))] sm:text-[length:calc(14px*var(--bt-s,1))]"} ${cards.benefits_uppercase ? "uppercase tracking-wide" : ""}`}
                  style={{ color: titleColor, fontSize: cards.benefits_title_size ? `calc(${cards.benefits_title_size}px * var(--bt-s, 1))` : undefined }}
                >
                  {b.title}
                </strong>
              );
              const subtitle = b.subtitle && (
                <span
                  data-bl="d"
                  className={`mt-0.5 block w-full whitespace-nowrap font-normal leading-tight ${cards.benefits_text_size ? "" : "text-[length:calc(11px*var(--bd-s,1))] sm:text-[length:calc(12.5px*var(--bd-s,1))]"} ${cards.benefits_text_color ? "" : "opacity-75"}`}
                  style={{ color: textColor, fontSize: cards.benefits_text_size ? `calc(${cards.benefits_text_size}px * var(--bd-s, 1))` : undefined }}
                >
                  {b.subtitle}
                </span>
              );
              if (stacked) {
                return (
                  <div key={b.id} data-benefit-item className={`flex min-w-0 flex-col items-center px-1 text-center sm:px-3 ${border}`} style={{ borderColor: cards.border_color, gap: Math.max(6, Math.round(iconSize * 0.3)) }}>
                    {icon}
                    <span className="flex w-full min-w-0 flex-col items-center break-words">
                      {title}
                      {cards.benefits_title_line && <span aria-hidden className="my-1.5 block h-px w-3/5" style={{ background: cards.border_color }} />}
                      {subtitle}
                    </span>
                  </div>
                );
              }
              return (
                <div key={b.id} data-benefit-item className={`flex min-w-0 flex-col items-center gap-1.5 px-1 text-center sm:flex-row sm:gap-2.5 sm:px-3 sm:text-left ${border}`} style={{ borderColor: cards.border_color }}>
                  {icon}
                  <span className="w-full min-w-0 break-words sm:flex-1">
                    {title}
                    {subtitle}
                  </span>
                </div>
              );
            })}
          </div>
        );
      })()}

      {!referenceMethods && methodsAvailable && !methodsCard && (
        <button
          type="button"
          onClick={() => setMethodsOpen(true)}
          className={`inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap border leading-none transition-opacity hover:opacity-80 ${c.methods_width === "full" ? "w-full" : c.methods_width === "auto" ? "w-fit max-w-full" : "max-w-full"}`}
          style={{
            background: c.methods_bg, color: c.methods_color, borderColor: c.methods_border, borderRadius: m.radius,
            fontSize: m.fontSize, fontWeight: c.methods_weight, height: m.height, paddingInline: m.paddingX,
            width: c.methods_width === "custom" ? c.methods_width_px : undefined,
          }}
        >
          {c.methods_icon_show && <Banknote size={Math.round(m.fontSize * 1.35)} strokeWidth={1.8} className="shrink-0" />}
          <span className="truncate">{c.methods_text}</span>
        </button>
      )}

      {config.variants ? <ProductVariants product={product} selection={selection} onChoose={choose} config={config.variants} legacy={c} device={variantDevice} /> : (c.variants_show && groups.map((group) => {
        const chosen = group.options.find((o) => o.value === selection[group.name]);
        return (
          <div key={group.name} data-vision-variants data-editor-section="variants" className="w-full">
            <p style={{ color: c.variant_label_color, fontSize: c.variant_label_size }}>
              {group.label}:{chosen ? ` ${chosen.label}` : ""}
            </p>
            <div className={`mt-2 flex flex-wrap gap-2 ${center ? "justify-center" : ""}`}>
              {group.options.map((o) => {
                const selected = selection[group.name] === o.value;
                const available = optionSelectable(product, selection, group.name, o.value);
                return (
                  <button
                    key={o.value}
                    type="button"
                    aria-pressed={selected}
                    aria-disabled={!available}
                    title={!available ? (o.sold_out_text || "Indisponível") : undefined}
                    onClick={() => choose(group.name, o.value)}
                    className={`inline-flex items-center gap-2 px-4 transition-colors ${available ? "" : "cursor-not-allowed line-through opacity-45"}`}
                    style={{
                      minHeight: c.variant_height, minWidth: c.variant_height * 1.5, justifyContent: "center",
                      background: c.variant_bg, color: c.variant_text, fontSize: c.variant_font_size, borderRadius: c.variant_radius,
                      border: `${selected ? 2 : 1}px solid ${selected ? c.variant_selected_border : c.variant_border}`,
                    }}
                  >
                    {group.use_image && o.image && <img {...responsiveImage(o.image, 'auto, 32px')} alt="" className="size-8 rounded object-cover" loading="lazy" />}
                    {o.label}
                  </button>
                );
              })}
            </div>
          </div>
        );
      }))}

      <div ref={ctaRef} className="flex w-full flex-col" style={{ gap: Math.max(8, Math.round(c.gap * 0.6)) }}>
        {notice && (
          <div data-stock-notice className="w-full">
            <p className="text-center leading-tight" style={{ color: c.stock_text_color, fontSize: c.stock_text_size }}>
              {text.before}<strong style={{ color: c.stock_number_color }}>{notice.units}</strong>{text.after}
            </p>
            <div className="mt-1 w-full overflow-hidden rounded-full" style={{ height: c.stock_bar_height, background: c.stock_track_color }} role="progressbar" aria-valuenow={notice.units} aria-valuemin={0} aria-valuemax={c.stock_limit} aria-label="Estoque disponível">
              <div className="h-full rounded-full" style={{ width: `${notice.percent}%`, background: c.stock_bar_color }} />
            </div>
          </div>
        )}
        <div className={`flex w-full items-stretch gap-2 ${center && c.cart_width === "auto" ? "justify-center" : ""}`}>
          <div
            data-editor-section="quantity"
            className="inline-flex shrink-0 items-center justify-between gap-1 border px-1"
            style={{ background: c.qty_bg, borderColor: c.qty_border, borderRadius: radius, height: c.button_height, minWidth: 104 }}
          >
            <button type="button" aria-label="Diminuir" className="grid size-9 place-items-center" style={{ color: c.qty_buttons }} onClick={() => setQty((q) => Math.max(1, q - 1))}><Minus size={16} /></button>
            <span className="min-w-5 text-center text-[16px]" style={{ color: c.qty_color }}>{qty}</span>
            <button type="button" aria-label="Aumentar" className="grid size-9 place-items-center" style={{ color: c.qty_buttons }} onClick={() => setQty((q) => Math.min(maxQty, q + 1))}><Plus size={16} /></button>
          </div>
          {c.cart_show && (
            <button
              type="button"
              onClick={() => onCart(selection)}
              className={`inline-flex min-w-0 items-center justify-center gap-2 px-4 transition-opacity hover:opacity-85 active:scale-[0.99] ${c.cart_width === "full" ? "flex-1" : ""}`}
              data-store-button="" style={{ background: c.cart_bg, color: c.cart_color, borderRadius: radius, height: c.button_height, fontSize: c.cart_font_size, fontWeight: c.cart_weight, boxShadow: cards.enabled ? `0 10px 22px -14px ${c.cart_bg}` : undefined }}
            >
              {c.cart_icon_show && <ShoppingCart size={19} style={{ color: c.cart_icon }} className="shrink-0" />}
              <span className="truncate">{c.cart_text}</span>
            </button>
          )}
        </div>
        {c.buy_show && (
          <button
            type="button"
            onClick={() => onBuy(selection)}
            className={`px-8 transition-opacity hover:opacity-90 active:scale-[0.99] ${c.buy_width === "full" ? "w-full" : center ? "self-center" : "self-start"}`}
            data-store-button="" style={{ background: c.buy_bg, color: c.buy_color, borderRadius: radius, height: c.button_height, fontWeight: c.buy_weight, fontSize: c.buy_font_size }}
          >
            {c.buy_text}
          </button>
        )}
      </div>

      {!referenceMethods && methodsAvailable && methodsCard && (
        <button
          type="button"
          data-vision-methods-card
          onClick={() => setMethodsOpen(true)}
          className="flex w-full items-center gap-3 text-left transition-opacity hover:opacity-85"
          style={{ ...cardBox, paddingBlock: Math.max(10, Math.round(cards.padding * 0.8)), color: c.methods_color, fontSize: m.fontSize + 1, fontWeight: c.methods_weight }}
        >
          {c.methods_icon_show && <CreditCard size={Math.round((m.fontSize + 1) * 1.55)} strokeWidth={1.6} className="shrink-0" style={{ color: cards.icon_color }} />}
          <span className="min-w-0 flex-1 truncate">{c.methods_text}</span>
          <ChevronRight size={20} strokeWidth={1.8} className="shrink-0" style={{ color: cards.icon_color }} />
        </button>
      )}

      <PaymentOptionsDialog open={methodsOpen} onOpenChange={setMethodsOpen} priceCents={priceCents} pix={pix} pay={pay} iconColor={c.pix_icon} />
    </div>
  );
}
