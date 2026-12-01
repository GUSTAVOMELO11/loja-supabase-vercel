import { useEffect, useRef } from "react";
import { CHECKOUT_PATH } from "@/lib/checkout-route";
import type { CSSProperties } from "react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from 'sonner';

import { CircleCheck, Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";

import { brl } from "@/lib/format";
import { readDraft, writeDraft, useCheckoutDraft } from "@/lib/checkout-store";
import {
  cartAvailableQuantity,
  cartLine,
  cartShipping,
  resolveCartLook,
  type CartDrawerConfig,
} from "@/lib/cart-drawer";
import { removeCartItem, updateCartQuantity } from "@/lib/side-cart";
import { trackInitiateCheckout } from "@/lib/meta-pixel";
import { useCartCatalog } from "@/lib/use-cart-catalog";
import { cartItemKey, draftCartItems, withCartItems } from "@/lib/cart-items";
import { cartPixDiscountCents } from "@/lib/cart-pricing";
import { variantPricing } from "@/lib/product-types";
import { selectionComplete } from "@/lib/cart-drawer";
import { PixIcon } from "@/components/store/VerifiedBadge";
import type { Product, StoreSettings } from "@/lib/product-types";

type PreviewItem = { product: Product; variant: Record<string, string>; quantity: number };

/**
 * Carrinho Lateral Clean. Mostra o produto guardado no rascunho do checkout
 * (o mesmo que /pagamento cobra). Na prévia do editor recebe um item real e fica inerte.
 */
export function SideCart({
  store,
  config,
  open,
  onClose,
  preview,
}: {
  store: StoreSettings;
  config: CartDrawerConfig | undefined;
  open: boolean;
  onClose: () => void;
  preview?: PreviewItem | undefined;
}) {
  const look = resolveCartLook(config);
  const navigate = useNavigate();
  const { draft, ready } = useCheckoutDraft();
  const catalog = useCartCatalog(store.id, draft, !preview && ready);
  const items = preview
    ? [{ slug: preview.product.slug, variant: preview.variant, quantity: preview.quantity }]
    : catalog.items;
  const products = preview ? [preview.product] : catalog.products;
  const lines = items.map((item) => {
    const product = products.find((p) => p.slug === item.slug);
    const pricing = product ? variantPricing(product, item.variant) : null;
    const max = product ? cartAvailableQuantity(product, item.variant, items) : 0;
    const view = product ? cartLine(product, item.variant, item.quantity, store.home?.shipping, preview ? undefined : draft?.shipping_id) : null;
    const valid =
      !!product &&
      !!pricing?.available &&
      selectionComplete(product, item.variant) &&
      item.quantity <= max;
    return {
      item,
      key: cartItemKey(item),
      product,
      view: view ? { ...view, maxQuantity: max } : null,
      valid,
      subtotalCents: pricing ? Math.round(pricing.price * 100) * item.quantity : 0,
    };
  });
  const loading = !preview && (!ready || catalog.loading);
  const valid = !loading && !catalog.error && lines.length > 0 && lines.every((l) => l.valid);
  const units = items.reduce((s, i) => s + i.quantity, 0);
  const subtotalCents = lines.reduce((s, l) => s + l.subtotalCents, 0);
  const shipping = cartShipping(store.home?.shipping, preview ? undefined : draft?.shipping_id);
  const totalCents = subtotalCents + Math.round(shipping.price * 100);
  const pixOff = cartPixDiscountCents(
    lines.map((l) => ({ subtotalCents: l.subtotalCents, sections: l.product?.sections })),
    store.checkout?.payment_methods,
    store.home,
    0,
    Math.round(shipping.price * 100),
  );
  // Um rascunho antigo só ganha uma loja após a leitura realmente conferir o catálogo dela.
  useEffect(() => {
    if (!preview && draft && !draft.store_id && valid)
      writeDraft(withCartItems({ ...draft, store_id: store.id }, items));
  }, [draft?.store_id, valid, preview, store.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const clearUnavailable = () => {
    if (preview || !open || !draft || draft.store_id !== store.id || !catalog.loaded || catalog.error || catalog.loading) return;
    const saved = readDraft();
    if (!saved || saved.store_id !== store.id) return;
    const checked = new Set(items.map(item => item.slug));
    const current = draftCartItems(saved);
    const available = current.filter(item => !checked.has(item.slug) || catalog.products.some(product => product.slug === item.slug));
    if (available.length === current.length) return;
    writeDraft(withCartItems(saved, available));
    toast('Itens removidos do catálogo foram retirados do carrinho.');
  };
  const hasDeletedItems = !preview && draft?.store_id === store.id && catalog.loaded && !catalog.error && !catalog.loading && lines.some(line => !line.product);
  const checkoutPath = CHECKOUT_PATH;
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open || preview) return;
    const previous = document.body.style.overflow;
    const previousFocus = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key !== "Tab") return;
      const nodes = panelRef.current?.querySelectorAll<HTMLElement>(
        'button:not(:disabled), a[href], input:not(:disabled), [tabindex="0"]',
      );
      const first = nodes?.[0],
        last = nodes?.[nodes.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last?.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    closeRef.current?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
      previousFocus?.focus?.({ preventScroll: true });
    };
  }, [open, preview, onClose]);

  if (!open) return null;

  const vars = {
    "--cart-panel": look.panel_bg,
    "--cart-card": look.card_bg,
    "--cart-title": look.title_color,
    "--cart-text": look.text_color,
    "--cart-btn": look.button_bg,
    "--cart-btn-text": look.button_text,
    "--cart-border": look.border_color,
    "--cart-ship": look.shipping_color,
    "--cart-continue": look.continue_color,
  } as CSSProperties;
  const cardStyle: CSSProperties = {
    borderRadius: look.card_radius,
    border: look.border_width > 0 ? `${look.border_width}px solid var(--cart-border)` : "none",
    padding: look.card_padding,
    gap: look.card_gap,
  };
  const inert = preview ? () => undefined : null;
  const finish = () => {
    if (preview || !valid) return;
    // A leitura usada na prévia do carrinho não autoriza preços: o servidor confere novamente o pedido.
    const first = lines[0]!;
    if (first.product)
      void trackInitiateCheckout(store.id, first.product, units, {
        total: totalCents / 100,
        contents: lines.map((l) => ({ id: l.product!.id, quantity: l.item.quantity })),
      });
    void navigate({ to: checkoutPath }).catch(() => window.location.assign(checkoutPath));
  };

  const continueBtn =
    !look.continue_enabled ? null : (
      <button
        type="button"
        onClick={inert ?? onClose}
        className={`mt-3 h-12 w-full rounded-xl text-[14px] font-medium ${look.continue_style === "outline" ? "border-2" : ""}`}
        style={{
          color: "var(--cart-continue)",
          borderColor: "var(--cart-continue)",
          borderRadius: config?.continue_radius,
          ...(look.continue_style === "outline" ? { borderWidth: look.continue_border_width } : {}),
        }}
      >
        Continuar comprando
      </button>
    );

  return (
    <div
      data-side-cart=""
      data-editor-section-id="cart"
      role="dialog"
      aria-modal="true"
      aria-label="Meu Carrinho"
      className="fixed inset-0 z-[60]"
      style={vars}
    >
      <button
        type="button"
        aria-label="Fechar carrinho"
        onClick={inert ?? onClose}
        className="absolute inset-0 bg-foreground/45 animate-in fade-in duration-200"
      />
      <aside
        ref={panelRef}
        className="absolute right-0 top-0 flex h-full w-[calc(100%-1.5rem)] max-w-[440px] flex-col overflow-hidden shadow-2xl animate-in slide-in-from-right duration-300 ease-out"
        style={{ background: "var(--cart-panel)", height: "100dvh" }}
      >
        <header
          className="shrink-0 border-b px-5 pb-4 pt-5"
          style={{ borderColor: "var(--cart-border)" }}
        >
          <div className="flex items-center gap-3">
            <ShoppingBag
              size={26}
              strokeWidth={1.9}
              style={{ color: "var(--cart-title)" }}
              className="shrink-0"
            />
            <h2
              className="min-w-0 flex-1 truncate text-[20px] font-semibold"
              style={{ color: "var(--cart-title)" }}
            >
              Meu carrinho
            </h2>
            <button
              ref={closeRef}
              type="button"
              aria-label="Fechar"
              onClick={inert ?? onClose}
              className="-mr-2 grid size-11 shrink-0 place-items-center rounded-full"
              style={{ color: "var(--cart-text)" }}
            >
              <X size={26} strokeWidth={1.8} />
            </button>
          </div>
          {look.show_description && (
            <p className="mt-2 text-[14px]" style={{ color: "var(--cart-text)" }}>
              {units} {units === 1 ? "produto no carrinho" : "produtos no carrinho"}
            </p>
          )}
          {look.notice_enabled && look.notice_text.trim() && valid && (!look.notice_free_shipping_only || shipping.free) && (
            <div role="note" aria-label="Mensagem do carrinho" className="mt-3 flex items-center gap-2 rounded-lg px-3 py-2.5 text-[13px] leading-relaxed" style={{ color: "var(--cart-title)", background: "color-mix(in srgb, var(--cart-ship) 8%, var(--cart-panel))" }}>
              <CircleCheck size={18} className="shrink-0" style={{ color: "var(--cart-ship)" }} aria-hidden="true" />
              <p className="min-w-0 whitespace-pre-line break-words [overflow-wrap:anywhere]">{look.notice_text}</p>
            </div>
          )}
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-4 py-5">
          {loading ? (
            <div
              className="h-[132px] animate-pulse rounded-2xl"
              style={{ background: "var(--cart-card)" }}
            />
          ) : items.length ? (
            <div className="space-y-3">
              {catalog.error && !preview && (
                <p role="alert" className="text-sm" style={{ color: "var(--cart-text)" }}>
                  Não foi possível atualizar os valores.{" "}
                  <button
                    type="button"
                    className="underline"
                    onClick={() => void catalog.refetch()}
                  >
                    Tentar novamente
                  </button>
                </p>
              )}
              {hasDeletedItems && <div role="note" className="rounded-lg border p-3 text-sm" style={{ color: "var(--cart-text)", borderColor: "var(--cart-border)" }}>
                <p>Há produtos que não estão mais disponíveis no catálogo. Remova esses itens para continuar.</p>
                <button type="button" className="mt-2 font-semibold underline" onClick={clearUnavailable}>Remover itens indisponíveis</button>
              </div>}
              {lines.map(({ item, key, view, valid: available, subtotalCents: itemCents }) => (
                <article
                  key={key}
                  data-cart-item={item.slug}
                  className="flex min-w-0 shadow-sm"
                  style={{ ...cardStyle, background: "var(--cart-card)" }}
                >
                  <div className="grid w-[76px] shrink-0 place-items-center overflow-hidden rounded-lg sm:w-[92px]">
                    {view?.image && (
                      <img
                        src={view.image}
                        alt={view.name}
                        className="max-h-28 w-full object-contain p-1"
                      />
                    )}
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <p
                      data-product-title
                      className="line-clamp-2 text-[14px] font-semibold leading-snug"
                      style={{ color: "var(--cart-title)" }}
                    >
                      {view?.name ?? item.slug}
                    </p>
                    {view?.variantLines.map((v) => (
                      <p key={v} className="mt-0.5 text-xs" style={{ color: "var(--cart-text)" }}>
                        {v}
                      </p>
                    ))}
                    {view && (
                      <p
                        data-price
                        className="mt-1 text-[15px] font-semibold tabular-nums"
                        style={{ color: "var(--cart-title)" }}
                      >
                        {brl(view.unitPrice)}
                      </p>
                    )}
                    {!available && (
                      <p
                        role="alert"
                        className="mt-1 text-xs"
                        style={{ color: "var(--cart-text)" }}
                      >
                        Revise a quantidade ou remova este item indisponível.
                      </p>
                    )}
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <div
                        className="flex h-10 items-center rounded-lg border"
                        style={{ borderColor: "var(--cart-border)", color: "var(--cart-title)" }}
                      >
                        <button
                          type="button"
                          aria-label={`Diminuir quantidade de ${view?.name ?? item.slug}`}
                          disabled={item.quantity <= 1 || !view}
                          onClick={() =>
                            !preview &&
                            view &&
                            updateCartQuantity(item.quantity - 1, view.maxQuantity, key)
                          }
                          className="grid h-10 w-9 place-items-center disabled:opacity-35"
                        >
                          <Minus size={15} />
                        </button>
                        <span
                          aria-live="polite"
                          className="min-w-6 text-center text-sm tabular-nums"
                        >
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          aria-label={`Aumentar quantidade de ${view?.name ?? item.slug}`}
                          disabled={!available || !view || item.quantity >= view.maxQuantity}
                          onClick={() =>
                            !preview &&
                            view &&
                            updateCartQuantity(item.quantity + 1, view.maxQuantity, key)
                          }
                          className="grid h-10 w-9 place-items-center disabled:opacity-35"
                        >
                          <Plus size={15} />
                        </button>
                      </div>
                      <button
                        type="button"
                        aria-label={`Remover ${view?.name ?? item.slug}`}
                        onClick={() => !preview && removeCartItem(key)}
                        className="grid size-10 place-items-center rounded-lg"
                        style={{ color: "var(--cart-text)" }}
                      >
                        <Trash2 size={18} strokeWidth={1.6} />
                      </button>
                    </div>
                    {view && item.quantity > 1 && (
                      <p
                        className="mt-2 text-xs tabular-nums"
                        style={{ color: "var(--cart-text)" }}
                      >
                        Subtotal: {brl(itemCents / 100)}
                      </p>
                    )}
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="grid place-items-center px-4 py-14 text-center">
              <p className="text-[16px] font-medium" style={{ color: "var(--cart-title)" }}>
                Seu carrinho está vazio.
              </p>
              {look.continue_enabled && <button
                type="button"
                onClick={inert ?? onClose}
                className="mt-4 h-11 rounded-xl border px-5 text-[15px] font-semibold"
                style={{
                  color: "var(--cart-continue)",
                  borderColor: "var(--cart-border)",
                  background: "var(--cart-card)",
                  borderRadius: config?.continue_radius,
                  borderWidth: config?.continue_border_width,
                }}
              >
                Continuar comprando
              </button>}
            </div>
          )}
        </div>

        {items.length > 0 && !loading && (
          <footer
            className="shrink-0 border-t px-5 pt-4"
            style={{
              background: "var(--cart-card)",
              borderColor: "var(--cart-border)",
              paddingBottom: "max(1rem, env(safe-area-inset-bottom))",
            }}
          >
            <div className="space-y-2 text-[14px]" style={{ color: "var(--cart-title)" }}>
              <div className="flex justify-between gap-3">
                <span>Subtotal</span>
                <span className="tabular-nums">{valid ? brl(subtotalCents / 100) : "—"}</span>
              </div>
              {look.show_shipping && (
                <div className="flex justify-between gap-3">
                  <span>Frete</span>
                  <span
                    className="font-medium"
                    style={{ color: shipping.free ? "var(--cart-ship)" : undefined }}
                  >
                    {shipping.pending ? "Escolha no checkout" : shipping.free ? "Grátis" : brl(shipping.price)}
                  </span>
                </div>
              )}
              <div
                className="flex justify-between gap-3 border-t pt-3 text-[20px] font-semibold"
                style={{ borderColor: "var(--cart-border)" }}
              >
                <span>Total</span>
                <span data-cart-total className="tabular-nums">
                  {valid ? brl(totalCents / 100) : "—"}
                </span>
              </div>
            </div>
            {look.show_pix_offer && valid && pixOff > 0 && (
              <div className="mt-3 flex items-center justify-center gap-2 rounded-xl bg-green-50 px-3 py-2.5 text-[13px] font-semibold text-green-800">
                <PixIcon size={19} />
                <span>OU {brl((totalCents - pixOff) / 100)} NO PIX</span>
              </div>
            )}
            <button
              type="button"
              onClick={finish}
              disabled={!valid}
              className="mt-4 min-h-12 w-full rounded-xl px-3 text-[15px] font-semibold uppercase transition-opacity active:opacity-90 disabled:opacity-45"
              style={{ background: "var(--cart-btn)", color: "var(--cart-btn-text)", borderRadius: config?.button_radius }}
            >
              Finalizar compra
            </button>
            {continueBtn}
          </footer>
        )}
      </aside>
    </div>
  );
}
