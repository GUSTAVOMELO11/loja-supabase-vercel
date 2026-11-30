import { Minus, Plus, ShoppingCart } from "lucide-react";
import { useMemo, useState, type Ref } from "react";

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { brl } from "@/lib/format";
import { installmentPlan, resolvePaymentMethods, type PaymentMethodsConfig } from "@/lib/payment-methods";
import { withPaymentConditions } from "@/lib/store-discounts";
import { buttonRadius, installmentSummary, methodsMetrics, pixCardWidth, pixOffer, resolvePurchase, savingsPercent, shapeRadius, type PixOffer, type ProductPurchaseConfig } from "@/lib/product-purchase";
import type { Product, StoreSettings } from "@/lib/product-types";
import { PixIcon } from "./PixIcon";
import { ProductPaymentOptions } from './ProductPaymentOptions';
import { referencePaymentOptions } from '@/lib/product-payment-options';

export { PixIcon };

/** Pop-up "Formas de pagamento": mesmas condições reais nos dois modelos (Drop Meta e Tema Vision). */
export function PaymentOptionsDialog({ open, onOpenChange, priceCents, pix, pay, iconColor }: { open: boolean; onOpenChange: (v: boolean) => void; priceCents: number; pix: PixOffer | null; pay: PaymentMethodsConfig; iconColor: string }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Formas de pagamento</DialogTitle>
          <DialogDescription>Condições para {brl(priceCents / 100)}.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 text-[14px]">
          {pix && (
            <div className="rounded-xl border border-sn-line p-3">
              <p className="flex items-center gap-2 font-semibold"><PixIcon size={20} color={iconColor} /> Pix</p>
              <p className="mt-1">{brl(pix.pixCents / 100)}{pix.label ? ` · ${pix.label}` : ""}</p>
              <p className="mt-0.5 text-sn-soft">{pay.pix.text}</p>
            </div>
          )}
          {pay.card.enabled && (
            <div className="rounded-xl border border-sn-line p-3">
              <p className="font-semibold">{pay.card.title}</p>
              <ul className="mt-2 divide-y divide-sn-line">
                {installmentPlan(priceCents, pay).map((p) => (
                  <li key={p.n} className="flex justify-between py-1.5">
                    <span>{p.n}x {brl(p.installmentCents / 100)}</span>
                    <span className="text-sn-soft">{p.free ? "sem juros" : `total ${brl(p.totalCents / 100)}`}</span>
                  </li>
                ))}
              </ul>
              {pay.card.show_brands && pay.card.brands.some((b) => b.enabled) && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {pay.card.brands.filter((b) => b.enabled).map((b) => <img key={b.id} src={b.url} alt={b.name} className="h-6 w-auto" loading="lazy" />)}
                </div>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

type Props = {
  product: Product;
  store: StoreSettings;
  config: ProductPurchaseConfig;
  qty: number;
  setQty: (fn: (q: number) => number) => void;
  onBuy: () => void;
  onCart: () => void;
  ctaRef: Ref<HTMLDivElement>;
};

/** Bloco "Compra e pagamento": só apresentação; carrinho e checkout continuam no BuySheet existente. */
export function ProductPurchaseBlock({ product, store, config, qty, setQty, onBuy, onCart, ctaRef }: Props) {
  const c = resolvePurchase(config);
  const [methodsOpen, setMethodsOpen] = useState(false);
  const pay = useMemo(() => withPaymentConditions(resolvePaymentMethods(store.checkout?.payment_methods), store.home, product.sections), [store.checkout?.payment_methods, store.home, product.sections]);
  const priceCents = Math.round(product.price * 100);
  const pct = savingsPercent(product.price, product.previous_price);
  const pix = pixOffer(priceCents, pay);
  const inst = installmentSummary(priceCents, pay);
  const radius = buttonRadius(c);
  const center = c.title_align === "center";
  const referenceMethods = referencePaymentOptions(store.id, store.home?.product_payment_options);
  const paymentOptions = <ProductPaymentOptions pay={pay} priceCents={priceCents} config={store.home?.product_payment_options} legacyVisible={c.methods_show} />;
  const m = methodsMetrics(c);
  const widthClass = (mode: "auto" | "full" | "custom") => (mode === "full" ? "w-full" : mode === "auto" ? "w-fit max-w-full" : "max-w-full");

  // Mesmo selo de economia; só a posição muda (acima dos preços ou ao lado do preço riscado).
  const beside = c.badge_position === "beside";
  const badge = c.badge_show && pct !== null && (
        <span
          className="inline-flex items-center font-semibold uppercase tracking-wide"
          style={{ background: c.badge_bg, color: c.badge_color, borderRadius: shapeRadius(c.badge_shape), fontSize: c.badge_size, padding: `${Math.round(c.badge_size * 0.35)}px ${Math.round(c.badge_size * 0.9)}px` }}
        >
          {c.badge_text.includes("{desconto}") ? c.badge_text.replace("{desconto}", `${pct}%`) : `${c.badge_text} ${pct}%`.trim()}
        </span>
      );

  return (
    <div
      data-editor-section="price"
      className={`flex flex-col ${center ? "items-center text-center" : "items-start"}`}
      style={{ gap: c.gap, paddingTop: c.padding_top, paddingBottom: c.padding_bottom }}
    >
      {!beside && badge}

      <div>
        <div className={`flex flex-wrap items-baseline gap-x-3 gap-y-1 ${center ? "justify-center" : ""}`}>
          <span data-price style={{ color: c.price_color, fontSize: c.price_size, fontWeight: c.price_weight, lineHeight: 1.1 }}>{brl(product.price)}</span>
          {c.compare_show && product.previous_price > product.price && (
            <span data-price className="line-through" style={{ color: c.compare_color, fontSize: c.compare_size, lineHeight: 1.1 }}>{brl(product.previous_price)}</span>
          )}
          {beside && badge && <span className="flex self-center">{badge}</span>}
        </div>
        {referenceMethods && store.home?.product_payment_options?.position === 'after_price' && paymentOptions}
        {c.installments_show && inst && (
          <p className="mt-1.5 text-[16px]" style={{ color: c.installments_color }}>
            Até {inst.n}x {brl(inst.installmentCents / 100)}{inst.free ? " sem juros" : ""}
          </p>
        )}
      </div>

      {referenceMethods && store.home?.product_payment_options?.position !== 'after_price' && paymentOptions}
      {!referenceMethods && c.methods_show && (pay.pix.enabled || pay.card.enabled) && (
        <button
          type="button"
          onClick={() => setMethodsOpen(true)}
          className={`inline-flex shrink-0 items-center justify-center whitespace-nowrap border leading-none transition-opacity hover:opacity-80 ${widthClass(c.methods_width)}`}
          style={{
            background: c.methods_bg, color: c.methods_color, borderColor: c.methods_border, borderRadius: m.radius,
            fontSize: m.fontSize, fontWeight: c.methods_weight, height: m.height, paddingInline: m.paddingX,
            width: c.methods_width === "custom" ? c.methods_width_px : undefined,
          }}
        >
          <span className="truncate">{c.methods_text}</span>
        </button>
      )}

      {c.pix_show && pix && (
        <div
          data-pix-card
          className="flex items-center border text-left"
          style={{
            background: c.pix_bg, borderRadius: c.pix_radius, padding: c.pix_padding, gap: c.pix_icon_gap,
            borderColor: `color-mix(in srgb, ${c.pix_icon} 16%, transparent)`,
            minHeight: c.pix_height || undefined,
            ...pixCardWidth(c),
            alignSelf: c.pix_align === "center" ? "center" : c.pix_align === "right" ? "flex-end" : "flex-start",
          }}
        >
          <PixIcon color={c.pix_icon} size={c.pix_icon_size} />
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center" style={{ columnGap: c.pix_badge_gap, rowGap: 4 }}>
              <span data-price className="whitespace-nowrap font-semibold leading-tight" style={{ color: c.pix_text, fontSize: c.pix_title_size }}>{brl(pix.pixCents / 100)} no PIX</span>
              {pix.label && (
                <span
                  className={`inline-flex items-center whitespace-nowrap rounded-full font-bold leading-none tracking-wide${c.pix_badge_pulse ? ' pix-badge-pulse' : ''}`}
                  style={{ background: c.pix_badge_bg, color: c.pix_badge_color, fontSize: c.pix_badge_size, padding: `${Math.round(c.pix_badge_size * 0.42)}px ${Math.round(c.pix_badge_size * 0.8)}px` }}
                >
                  {pix.label}
                </span>
              )}
            </p>
            <p className="mt-1 leading-snug" style={{ color: c.pix_secondary, fontSize: c.pix_secondary_size }}>
              {pix.savingCents > 0 ? `Pague com PIX e economize ${brl(pix.savingCents / 100)}` : pix.text}
            </p>
          </div>
        </div>
      )}

      <div ref={ctaRef} className="flex w-full flex-col" style={{ gap: Math.max(10, Math.round(c.gap * 0.75)) }}>
        <div className={`flex w-full items-stretch gap-3 ${center && c.cart_width === "auto" ? "justify-center" : ""}`}>
          <div
            data-editor-section="quantity"
            className="inline-flex shrink-0 items-center gap-1 border px-1.5"
            style={{ background: c.qty_bg, borderColor: c.qty_border, borderRadius: radius, height: c.button_height }}
          >
            <button type="button" aria-label="Diminuir" className="grid size-9 place-items-center rounded-full" style={{ color: c.qty_buttons }} onClick={() => setQty((q) => Math.max(1, q - 1))}><Minus size={18} /></button>
            <span className="min-w-6 text-center text-[17px]" style={{ color: c.qty_color }}>{qty}</span>
            <button type="button" aria-label="Aumentar" className="grid size-9 place-items-center rounded-full" style={{ color: c.qty_buttons }} onClick={() => setQty((q) => q + 1)}><Plus size={18} /></button>
          </div>
          {c.cart_show && (
            <button
              type="button"
              onClick={onCart}
              className={`inline-flex min-w-0 items-center justify-center gap-2 px-4 transition-opacity hover:opacity-85 active:scale-[0.99] ${c.cart_width === "full" ? "flex-1" : ""}`}
              data-store-button="" style={{ background: c.cart_bg, color: c.cart_color, borderRadius: radius, height: c.button_height, fontSize: c.cart_font_size }}
            >
              <ShoppingCart size={19} style={{ color: c.cart_icon }} className="shrink-0" />
              <span className="truncate">{c.cart_text}</span>
            </button>
          )}
        </div>
        {c.buy_show && (
          <button
            type="button"
            onClick={onBuy}
            className={`px-8 transition-opacity hover:opacity-90 active:scale-[0.99] ${c.buy_width === "full" ? "w-full" : center ? "self-center" : "self-start"}`}
            data-store-button="" style={{ background: c.buy_bg, color: c.buy_color, borderRadius: radius, height: c.button_height, fontWeight: c.buy_weight, fontSize: c.buy_font_size }}
          >
            {c.buy_text}
          </button>
        )}
      </div>

      <PaymentOptionsDialog open={methodsOpen} onOpenChange={setMethodsOpen} priceCents={priceCents} pix={pix} pay={pay} iconColor={c.pix_icon} />
    </div>
  );
}
