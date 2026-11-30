import { applyStorePalette, storePaletteVars } from '@/lib/store-palette';
import { NcPixSavings, NcPixSecurity } from "./NcPixTrust";
import "./checkout-layout.css";
import "./checkout-step-finish.css";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { CHECKOUT_PATH } from "@/lib/checkout-route";
import { PIX_VALIDITY_MS } from "@/lib/pix-time";
import { preloadPixQr } from '@/lib/pix-qr-loader';
import { prepareReferenceCheckout } from "@/lib/checkout-reference";
import { prepareCheckoutNotice } from '@/lib/checkout-notice';
import { prepareCheckoutPix } from '@/lib/checkout-pix-presentation';
import { prepareCheckoutPixStatus } from '@/lib/checkout-pix-status';
import { prepareCheckoutCard } from '@/lib/checkout-card-presentation';
import { prepareCheckoutHeader } from '@/lib/checkout-header-finish';
import { NcHeader } from './NcHeader';
import { NcNotice } from './NcNotice';
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { CreditCard, Info, Loader2, LockKeyhole, Mail, MapPin, Phone, ShieldCheck, X } from "lucide-react";
import { toast } from "sonner";
import { PixIcon } from "@/components/store/VerifiedBadge";
import { AddCardSheet } from "@/components/checkout/PaymentMethods";
import { brl, digits, isValidCep, isValidCpfCnpj, isValidEmail, isValidPhone, maskCep, maskDocument, maskPhone } from "@/lib/format";
import { clearDraft, emptyDraft, useCheckoutDraft, type CheckoutDraft } from "@/lib/checkout-store";
import { cardAvailable, installmentPlan, pixDiscountCents, resolvePaymentMethods } from "@/lib/payment-methods";
import { cartItemKey, withCartItems } from '@/lib/cart-items';
import { cartAvailableQuantity, cartVariantLines, clampCartQuantity, selectionComplete } from '@/lib/cart-drawer';
import { useCartCatalog } from '@/lib/use-cart-catalog';
import { cartPixDiscountCents } from '@/lib/cart-pricing';
import { withPaymentConditions } from "@/lib/store-discounts";
import { initialShippingId, selectedShippingOption, shippingOptions as sharedShippingOptions } from "@/lib/shipping";
import { variantImage, variantPricing, type Product, type StoreSettings } from "@/lib/product-types";
import { ncInitialMethod, ncAvailableSelection, ncPaymentOrder, ncFontsHref, resolveNewCheckout, withCheckoutCardFailure, type NcSectionKey, type NewCheckoutConfig } from "@/lib/new-checkout";
import { createOrder, createPixCharge, getPaymentStatus, getCartProducts, switchOrderToPix } from "@/lib/store.functions";
import { checkCheckoutCoupon } from "@/lib/coupons.functions";
import { normalizeCouponCode } from "@/lib/coupons";
import { readTracking } from "@/lib/utm-tracking";
import { logPixSubmit, pixRetryBlocked } from "@/lib/pix-attempt";
import { rememberPixOrder, rememberedPixTokens } from "@/lib/pix-orders";
import { getPixOrders, renewExpiredPixOrder } from "@/lib/pix-recovery.functions";
import { trackAddPaymentInfo, trackPaymentPending } from "@/lib/meta-pixel";
import { NcButton, NcCard, NcEdit, NcField, NcSection, NcStep, PayOption, ncHeading, ncVars } from "./NcParts";
import { NcSummary, brlMinus, type NcSummaryItem, type NcSummaryLine } from "./NcSummary";
import { NcFooter } from "./NcFooter";
import { NcPixPage } from "./NcPixPage";

export const NC_PIX_KEY = "loja:nc-pix-order";
const DEMO: CheckoutDraft = {
  ...emptyDraft,
  customer: { name: "Cliente Teste", email: "cliente@exemplo.com", phone: "(61) 99999-0000", document: "529.982.247-25" },
  address: { cep: "71691-130", street: "Rua de Exemplo", number: "25", complement: "", district: "Centro", city: "Brasília", state: "DF" },
};
const DEMO_PIX = "00020101021226820014br.gov.bcb.pix2560exemplo.prévia/nenhum-pagamento-real5204000053039865802BR6304ABCD";

type Pix = { orderNumber: string; total: number; code: string | null; qr: string | null; expiresAt: number };
type Step = 1 | 2 | 3;

function isPixCharge(v: unknown): v is { ok: true; configured: true; total?: number; qr_code?: string | null; copy_paste?: string | null; expires_in?: number; expires_at?: string | null } {
  return !!v && typeof v === "object" && (v as Record<string, unknown>)["ok"] === true && (v as Record<string, unknown>)["configured"] === true;
}
function chargeToPix(orderNumber: string, total: number, c: { qr_code?: string | null; copy_paste?: string | null; expires_in?: number; expires_at?: string | null }): Pix {
  const expiresAt = typeof c.expires_in === "number" ? Date.now() + c.expires_in * 1000 : c.expires_at ? Date.parse(c.expires_at) : Date.now() + PIX_VALIDITY_MS;
  return { orderNumber, total, code: c.copy_paste ?? null, qr: c.qr_code ?? null, expiresAt };
}

export function NewCheckout({ store: inputStore, product, mode, config, catalog = [], focus, pedido }: {
  store: StoreSettings; product: Product | null; mode: "live" | "preview"; config?: NewCheckoutConfig;
  catalog?: Product[]; focus?: NcSectionKey; pedido?: string;
}) {
  const store = useMemo(() => applyStorePalette(inputStore), [inputStore]);
  const preview = mode === "preview";
  const failurePreview = preview && focus === 'card_decline';
  const appearance = useMemo(() => prepareCheckoutHeader(prepareCheckoutCard(prepareCheckoutPixStatus(prepareCheckoutPix(prepareCheckoutNotice(prepareReferenceCheckout(config ?? store.home?.new_checkout, store.id),store.id), store.id), store.id), store.id), store.id), [config, store.home?.new_checkout, store.id]);
  const cfg = useMemo(() => resolveNewCheckout(appearance), [appearance]);
  const reference = appearance.reference_version === 1;
  const cleanCard = cfg.payment.card_model === "clean";
  const checkoutRoot = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const { draft, ready, update } = useCheckoutDraft();
  const submitOrder = useServerFn(createOrder);
  const openPix = useServerFn(createPixCharge);
  const toPix = useServerFn(switchOrderToPix);
  const readStatus = useServerFn(getPaymentStatus);
  const readOwnedPixOrders = useServerFn(getPixOrders);
  const renewPixOrder = useServerFn(renewExpiredPixOrder);
  const renewingPix = useRef(false);
  const [newPixBusy, setNewPixBusy] = useState(false);
  const checkCoupon = useServerFn(checkCheckoutCoupon);
  const fetchCart = useServerFn(getCartProducts);

  const defaultShippingId = initialShippingId(store.home?.shipping);
  const previousShippingDefault = useRef(defaultShippingId);
  const [form, setForm] = useState<CheckoutDraft>(() => ({ ...emptyDraft, shipping_id: defaultShippingId }));
  const [step, setStep] = useState<Step>(1);
  const [addressOk, setAddressOk] = useState(false);
  const [cepLoaded, setCepLoaded] = useState(false);
  const [manualCity, setManualCity] = useState(false);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [selectedMethod, setMethod] = useState<"pix" | "card" | null>(null);
  const revealPixChoice = useRef(false);
  const pendingCardPixOrder = useRef<{ orderNo: string; context: string } | null>(null);
  const paymentEntered = useRef(false);
  const initialPreview = useRef(cfg.payment.initial_method);
  const [summaryOpen, setSummaryOpen] = useState(cfg.summary.expanded);
  // No computador o resumo fica na coluna direita já aberto, como na referência.
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1024px)");
    const expand = () => { if (desktop.matches) setSummaryOpen(true); };
    expand();
    desktop.addEventListener?.("change", expand);
    return () => desktop.removeEventListener?.("change", expand);
  }, []);
  const [couponInput, setCouponInput] = useState("");
  const [coupon, setCoupon] = useState<{ code: string; cents: number } | null>(null);
  const [couponBusy, setCouponBusy] = useState(false);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [addonOn, setAddonOn] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [cardBusy, setCardBusy] = useState(false);
  const [retryBlocked, setRetryBlocked] = useState(false);
  const [pix, setPix] = useState<Pix | null>(null);
  const [pixStatus, setPixStatus] = useState("aguardando_pagamento");
  const [now, setNow] = useState(() => Date.now());
  const restored = useRef(false);
  const stepRef = useRef<Step>(1);
  stepRef.current = step;

  // Scroll the actual document/preview container after the prior step collapses.
  // Never scroll on initial render or while selecting a section in the editor.
  const previousStage = useRef({ step, addressOk });
  useEffect(() => {
    const previous = previousStage.current;
    previousStage.current = { step, addressOk };
    if (!reference || (preview && focus) || (previous.step === step && previous.addressOk === addressOk)) return;
    const frame = requestAnimationFrame(() => {
      const selector = step === 2 && addressOk ? '[data-nc="shipping"]' : `[data-nc-step="${step}"]`;
      const target = checkoutRoot.current?.querySelector(selector);
      target?.scrollIntoView?.({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    });
    return () => cancelAnimationFrame(frame);
  }, [step, addressOk, reference, preview, focus]);

  // Rascunho real (live) ou dados de teste (prévia).
  useEffect(() => {
    if (preview) { setForm(f => (f.customer.email ? f : { ...emptyDraft, shipping_id: defaultShippingId })); return; }
    if (ready && draft) { setForm({ ...emptyDraft, ...draft }); if (isValidCep(draft.address.cep) && draft.address.city) setCepLoaded(true); }
  }, [ready, draft, preview]); // eslint-disable-line react-hooks/exhaustive-deps
  const formRef = useRef(form);
  formRef.current = form;
  const patch = (next: Partial<CheckoutDraft>) => { const merged = { ...formRef.current, ...next }; formRef.current = merged; setForm(merged); if (!preview) update(merged); };
  // Only the editor follows changes to the initial preference. A buyer keeps their valid choice.
  useEffect(() => {
    const changed = previousShippingDefault.current !== defaultShippingId;
    previousShippingDefault.current = defaultShippingId;
    if (preview && changed) setForm(f => ({ ...f, shipping_id: defaultShippingId }));
  }, [preview, defaultShippingId]);

  // Fontes escolhidas no editor.
  useEffect(() => {
    const href = ncFontsHref(cfg.style);
    if (!href) return;
    let link = document.getElementById("nc-fonts") as HTMLLinkElement | null;
    if (!link) { link = document.createElement("link"); link.id = "nc-fonts"; link.rel = "stylesheet"; document.head.append(link); }
    link.href = href;
  }, [cfg.style]);

  // Prévia: leva à etapa onde a seção selecionada aparece.
  useEffect(() => {
    if (!preview || !focus) return;
    const fill = () => { setForm(f => ({ ...f, customer: f.customer.email ? f.customer : DEMO.customer, address: f.address.cep ? f.address : DEMO.address })); setCepLoaded(true); };
    if (focus === "pix") { setPix({ orderNumber: "0000000000", total: 0, code: DEMO_PIX, qr: null, expiresAt: Date.now() + PIX_VALIDITY_MS }); return; }
    setPix(null);
    // Só muda de etapa quando a seção escolhida não está visível (cliques dentro da etapa atual não a reiniciam).
    const cur = stepRef.current;
    if (focus === "customer") { if (cur !== 1) setStep(1); }
    else if (focus === "delivery") { if (cur !== 2) { fill(); setStep(2); setAddressOk(false); } }
    else if (focus === "shipping") { fill(); setStep(2); setAddressOk(true); }
    else if (focus === "payment" || focus === "offer" || focus === "finish" || focus === 'card_decline') {
      if (cur !== 3) { fill(); setStep(3); setAddressOk(true); }
      if (focus === 'card_decline') setMethod('card');
    }
  }, [focus, preview]);

  const basket = useCartCatalog(store.id, form, !preview && !!form.items?.length);
  const basketItems = !preview && form.items ? (!form.store_id || form.store_id === store.id ? form.items : []) : (product ? [{ slug: product.slug, quantity: Math.max(1, form.quantity || 1), variant: form.variant }] : []);
  const basketLines = basketItems.map(item => {
    const p = form.items && !preview ? basket.products.find(p => p.slug === item.slug) : product;
    const pricing = p ? variantPricing(p, item.variant) : null;
    return { item, product: p, pricing, key: cartItemKey(item), cents: pricing ? Math.round(pricing.price * 100) * item.quantity : 0 };
  });
  const cartReady = !!basketLines.length && !(!preview && form.items?.length && (basket.loading || basket.error)) && basketLines.every(l => l.product && l.pricing?.available && selectionComplete(l.product, l.item.variant) && l.item.quantity <= cartAvailableQuantity(l.product, l.item.variant, basketItems));
  function changeLine(key: string, quantity: number | null) {
    if (preview || !form.items) { if (quantity !== null) patch({ quantity }); return; }
    const next = form.items.flatMap(item => {
      if (cartItemKey(item) !== key) return [item];
      if (quantity === null) return [];
      const p = basket.products.find(p => p.slug === item.slug);
      return p ? [{ ...item, quantity: clampCartQuantity(quantity, cartAvailableQuantity(p, item.variant, form.items!)) }] : [item];
    });
    patch(withCartItems(formRef.current, next));
    if (!next.length) void navigate({ to: '/' });
  }

  // Produto da Oferta adicional: só o produto escolhido no editor, da mesma loja, sem variações e com estoque.
  const offerCatalog = preview ? catalog.find(p => p.id === cfg.offer.product_id) ?? null : null;
  const offerQuery = useQuery({
    queryKey: ["nc-offer", store.id, cfg.offer.product_slug],
    enabled: !preview && cfg.offer.enabled && !!cfg.offer.product_slug,
    staleTime: 60_000,
    queryFn: async () => (await fetchCart({ data: { store_id: store.id, slugs: [cfg.offer.product_slug!] } }))[0] ?? null,
  });
  const offerRaw = preview ? offerCatalog : (offerQuery.data as Product | null | undefined) ?? null;
  const offer = cfg.offer.enabled && offerRaw && offerRaw.id === cfg.offer.product_id && !basketLines.some(l => l.product?.id === offerRaw.id) && Number(offerRaw.stock ?? 0) > 0 && !(offerRaw.variants ?? []).length ? offerRaw : null;
  const addon = addonOn && offer ? offer : null;

  const primarySections = basketLines[0]?.product?.sections ?? product?.sections;
  const payCfg = useMemo(() => withCheckoutCardFailure(withPaymentConditions(resolvePaymentMethods(store.checkout?.payment_methods), store.home, primarySections), appearance.card_decline), [store.checkout?.payment_methods, store.home, primarySections, appearance.card_decline]);
  const showCard = cardAvailable(payCfg) || failurePreview;
  const showPix = payCfg.pix.enabled;
  const summaryPreview = preview && focus === "summary";
  const method = ncAvailableSelection(selectedMethod, showPix, showCard);
  useEffect(() => {
    if (!revealPixChoice.current || method !== 'pix' || step !== 3) return;
    revealPixChoice.current = false;
    const frame = requestAnimationFrame(() => {
      const option = checkoutRoot.current?.querySelector('[data-nc-payment-method="pix"]');
      option?.querySelector('button')?.focus({ preventScroll: true });
      option?.scrollIntoView?.({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    });
    return () => cancelAnimationFrame(frame);
  }, [method, step]);
  useEffect(() => {
    if (!preview && step === 3 && method === 'pix' && !pix) void preloadPixQr().catch(() => {});
  }, [preview, step, method, pix]);
  useEffect(() => {
    if (summaryPreview) setSummaryOpen(true);
  }, [summaryPreview]);
  const orderedMethods = ncPaymentOrder(cfg.payment.order, showPix, showCard);
  useEffect(() => {
    const previewChanged = preview && initialPreview.current !== cfg.payment.initial_method;
    initialPreview.current = cfg.payment.initial_method;
    if (step === 3 && (!paymentEntered.current || previewChanged)) {
      paymentEntered.current = true;
      setMethod(failurePreview ? 'card' : ncInitialMethod(cfg.payment.initial_method, showPix, showCard));
    } else if (selectedMethod !== method) setMethod(method);
    else if (!paymentEntered.current && cfg.payment.initial_method === "legacy" && !showPix && showCard) setMethod("card");
  }, [step, cfg.payment.initial_method, showPix, showCard, selectedMethod, method, preview, summaryPreview, failurePreview]);

  const shipping = useMemo(() => sharedShippingOptions(undefined, store.home?.shipping), [store.home?.shipping]);
  const selectedShipping = selectedShippingOption(shipping, store.home?.shipping, form.shipping_id);
  const quantity = Math.max(1, form.quantity || 1);
  const addonCents = addon ? Math.round(Number(addon.price) * 100) : 0;
  const productsCents = basketLines.reduce((s, l) => s + l.cents, 0) + addonCents;
  const couponCents = coupon ? Math.min(coupon.cents, Math.max(0, productsCents - 100)) : 0;
  const shippingCents = Math.round(Number(selectedShipping?.price ?? 0) * 100);
  const grossCents = productsCents - couponCents + shippingCents;
  const pixOffCents = showPix ? (form.items && !preview
    ? cartPixDiscountCents([...basketLines.map(l => ({ subtotalCents: l.cents, sections: l.product?.sections })), ...(addon ? [{ subtotalCents: addonCents, sections: primarySections }] : [])], store.checkout?.payment_methods, store.home, couponCents, shippingCents)
    : pixDiscountCents(grossCents, payCfg)) : 0;
  const pixTotalCents = grossCents - pixOffCents;
  const totalCents = method === "pix" ? pixTotalCents : grossCents;
  const summaryPix = pixOffCents > 0 && (method === "pix" || (method === null && cfg.summary.highlight_pix_initially));
  const summaryTotalCents = summaryPix ? pixTotalCents : totalCents;
  const summarySavingsCents = couponCents + (summaryPix ? pixOffCents : 0);
  const plan = useMemo(() => (showCard ? installmentPlan(grossCents, payCfg) : []), [showCard, grossCents, payCfg]);
  const freeN = plan.filter(i => i.free).reduce((m, i) => Math.max(m, i.n), 0);
  const bestInst = plan.find(i => i.n === freeN);

  const couponKey = JSON.stringify([productsCents, basketItems, addon?.id]);
  const currentCouponKey = useRef(couponKey);
  currentCouponKey.current = couponKey;
  const couponRequest = useRef(0);
  // Cupom: confere de novo quando o valor dos produtos muda (o servidor confere mais uma vez ao criar o pedido).
  async function applyCoupon(raw = couponInput) {
    const code = normalizeCouponCode(raw);
    if (!code || !product) { setCouponError("Informe o código do cupom."); return; }
    const request = ++couponRequest.current;
    const key = currentCouponKey.current;
    setCouponBusy(true); setCouponError(null);
    try {
      const res = await checkCoupon({ data: { slug: form.items?.[0]?.slug ?? product.slug, code, quantity, variant: form.variant, ...(!preview && form.items ? { store_id: store.id, items: form.items } : {}), ...(addon ? { addon_id: addon.id } : {}) } });
      if (request !== couponRequest.current || key !== currentCouponKey.current) return;
      if (res.ok) { setCoupon({ code: res.code, cents: res.discount_cents }); setCouponInput(""); }
      else { setCoupon(null); setCouponError(res.error); }
    } catch { if (request === couponRequest.current) { setCoupon(null); setCouponError("Não foi possível validar o cupom agora."); } }
    finally { if (request === couponRequest.current) setCouponBusy(false); }
  }
  const lastCouponKey = useRef(couponKey);
  useEffect(() => {
    if (lastCouponKey.current === couponKey) return;
    lastCouponKey.current = couponKey;
    if (coupon) void applyCoupon(coupon.code);
  }, [couponKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Validação das etapas.
  const c = form.customer, a = form.address;
  const paymentContext = JSON.stringify([grossCents, c, a, basketItems, form.variant, quantity, selectedShipping?.id, coupon?.code, addon?.id]);
  const nameOk = c.name.trim().split(/\s+/).length >= 2 && c.name.trim().length >= 5;
  const emailOk = isValidEmail(c.email), phoneOk = isValidPhone(c.phone), docOk = isValidCpfCnpj(c.document);
  const step1Ok = nameOk && emailOk && phoneOk && docOk;
  const cepOk = isValidCep(a.cep);
  const addrOk = cepOk && a.street.trim().length >= 2 && !!a.number.trim() && a.district.trim().length >= 2 && a.city.trim().length >= 2 && a.state.trim().length >= 2;
  const err = (k: string, ok: boolean, msg: string) => (touched[k] && !ok ? msg : null);
  const touch = (...keys: string[]) => setTouched(t => ({ ...t, ...Object.fromEntries(keys.map(k => [k, true])) }));

  function continue1() { touch("name", "email", "phone", "doc"); if (step1Ok) setStep(2); }
  function confirmAddress() { touch("name", "cep", "street", "number", "district", "city", "state"); if (addrOk && nameOk) setAddressOk(true); }
  function continue2() { if (addrOk && step1Ok && selectedShipping) { patch({ shipping_id: selectedShipping.id }); setStep(3); } }

  async function lookupCep(value: string) {
    const raw = digits(value);
    if (raw.length !== 8) { setCepLoaded(false); return; }
    try {
      const res = await fetch(`https://viacep.com.br/ws/${raw}/json/`);
      const d = (await res.json()) as { erro?: boolean; logradouro?: string; bairro?: string; localidade?: string; uf?: string };
      if (d.erro) { setManualCity(true); setCepLoaded(true); toast.error("CEP não encontrado. Preencha o endereço manualmente."); return; }
      setManualCity(!d.localidade);
      const f = formRef.current;
      patch({ address: { ...f.address, cep: maskCep(raw), street: d.logradouro || f.address.street, district: d.bairro || f.address.district, city: d.localidade ?? "", state: d.uf ?? "" } });
      setCepLoaded(true);
    } catch { setManualCity(true); setCepLoaded(true); toast.error("Não foi possível consultar o CEP agora. Preencha manualmente."); }
  }

  // Pix: relógio, confirmação do pagamento e reabertura do mesmo Pix ao atualizar a página.
  useEffect(() => { if (!pix) return; const id = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(id); }, [pix]);
  useEffect(() => {
    if (preview || !pix) return;
    let active = true;
    setPixStatus("aguardando_pagamento");
    const id = window.setInterval(async () => {
      try {
        const { status } = await readStatus({ data: { order_number: pix.orderNumber } });
        if (!active) return;
        setPixStatus(status);
        if (status === "pago" || status === "aprovado") {
          window.clearInterval(id);
          clearDraft();
          window.localStorage.removeItem(NC_PIX_KEY);
          void navigate({ to: "/pedido-confirmado", search: { pedido: pix.orderNumber } });
        }
      } catch { /* Retain the last confirmed state; a failed query never marks an order paid. */ }
    }, 6000);
    return () => { active = false; window.clearInterval(id); };
  }, [pix, preview, navigate, readStatus]);
  useEffect(() => {
    if (preview || restored.current || !pedido) return;
    restored.current = true;
    if (window.localStorage.getItem(NC_PIX_KEY) !== pedido) return;
    void openPix({ data: { order_number: pedido } }).then((charge: unknown) => {
      if (isPixCharge(charge)) setPix(chargeToPix(pedido, Number(charge.total ?? 0), charge));
      else if (pixRetryBlocked(charge)) { setRetryBlocked(true); toast.error((charge as { error?: string }).error); }
      else window.localStorage.removeItem(NC_PIX_KEY);
    });
  }, [pedido, preview]); // eslint-disable-line react-hooks/exhaustive-deps

  function showCharge(orderNumber: string, total: number, charge: Parameters<typeof chargeToPix>[2], token?: string) {
    setNow(Date.now());
    setPix(chargeToPix(orderNumber, total, charge));
    window.localStorage.setItem(NC_PIX_KEY, orderNumber);
    void navigate({ to: CHECKOUT_PATH, search: { pedido: orderNumber }, replace: true });
    rememberPixOrder(token, store.id);
    void trackPaymentPending(store.id, orderNumber, total, product?.id);
    window.scrollTo({ top: 0 });
  }

  function orderData(m?: "card") {
    return { tracking: readTracking(), slug: form.items?.[0]?.slug ?? product!.slug, quantity, variant: form.variant, ...(!preview && form.items ? { store_id: store.id, items: form.items } : {}), shipping_id: selectedShipping?.id ?? "", shipping_quote_cents: shippingCents, customer: form.customer, address: form.address,
      ...(m ? { method: m } : {}), ...(coupon ? { coupon: coupon.code } : {}), ...(addon ? { addon_id: addon.id } : {}) };
  }

  async function placePix() {
    if (!product || !cartReady || couponBusy || placing || retryBlocked) return;
    if (!selectedShipping) { toast.error("Selecione uma opção de frete para continuar."); return; }
    if (!step1Ok || !addrOk) { toast.error("Revise seus dados e o endereço de entrega."); return; }
    const started = performance.now();
    setPlacing(true);
    void trackAddPaymentInfo(store.id, product, quantity, grossCents / 100, [...basketLines.filter(l => l.product).map(l => ({ id: l.product!.id, quantity: l.item.quantity })), ...(addon ? [{ id: addon.id, quantity: 1 }] : [])]);
    try {
      const fromCardOrder = pendingCardPixOrder.current?.orderNo;
      if (fromCardOrder) {
        const sw = await toPix({ data: { order_number: fromCardOrder } });
        if (sw.ok) {
          if (pendingCardPixOrder.current?.context === paymentContext) {
            const charge: unknown = await openPix({ data: { order_number: sw.order_number } });
            logPixSubmit(started, charge, store.id);
            if (isPixCharge(charge)) showCharge(sw.order_number, Number(charge.total ?? 0), charge, sw.access_token);
            else { if (pixRetryBlocked(charge)) setRetryBlocked(true); toast.error((charge as { error?: string } | null)?.error ?? "Não foi possível gerar o Pix agora. Tente novamente."); }
            return;
          }
          // Changed details need a fresh order, after the server confirms the
          // previous card attempt is safe to leave. No charge uses its old data.
          pendingCardPixOrder.current = null;
        }
        else if (sw.reason === "paid") { clearDraft(); void navigate({ to: "/pedido-confirmado", search: { pedido: fromCardOrder } }); return; }
        else if (sw.reason === "card_pending") { toast.error("Seu pagamento com cartão ainda está em processamento. Aguarde a confirmação antes de pagar com Pix."); return; }
        else if (sw.reason === "pix_disabled") { toast.error("Pagamento via Pix indisponível nesta loja."); return; }
      }
      const result = await submitOrder({ data: orderData() });
      if (!result.ok) { toast.error(result.error); return; }
      const charge: unknown = await openPix({ data: { order_number: result.order_number } });
      logPixSubmit(started, charge, store.id);
      if (isPixCharge(charge)) showCharge(result.order_number, Number(charge.total ?? result.total), charge, (result as { access_token?: string }).access_token);
      else {
        if (pixRetryBlocked(charge)) setRetryBlocked(true);
        toast.error((charge as { error?: string } | null)?.error ?? "Não foi possível gerar o Pix agora. Tente novamente.");
      }
    } catch { toast.error("Não foi possível concluir agora. Tente novamente."); }
    finally { setPlacing(false); }
  }

  async function prepareCardOrder(): Promise<string | null> {
    if (preview) { toast.info("Prévia: nenhum pedido ou cobrança foi criado."); return null; }
    if (!product || !cartReady || couponBusy) { toast.error("Revise os itens do carrinho."); return null; }
    if (!selectedShipping) { toast.error("Selecione uma opção de frete para continuar."); return null; }
    if (!step1Ok || !addrOk) { toast.error("Revise seus dados e o endereço de entrega."); return null; }
    void trackAddPaymentInfo(store.id, product, quantity, grossCents / 100, [...basketLines.filter(l => l.product).map(l => ({ id: l.product!.id, quantity: l.item.quantity })), ...(addon ? [{ id: addon.id, quantity: 1 }] : [])]);
    const result = await submitOrder({ data: orderData("card") });
    if (!result.ok) { toast.error(result.error); return null; }
    return result.order_number;
  }

  function finish() {
    if (preview) { toast.info("Prévia: nenhum pedido ou cobrança foi criado."); return; }
    if (!method) return;
    if (method === "pix") void placePix();
  }

  async function newPix() {
    if (preview || !pix || renewingPix.current || retryBlocked) return;
    renewingPix.current = true;
    setNewPixBusy(true);
    try {
      const tokens = rememberedPixTokens(store.id);
      const owned = tokens.length ? (await readOwnedPixOrders({ data: { tokens, direct: true } }))
        .find(o => o.order_number === pix.orderNumber && o.store.id === store.id) : undefined;
      if (!owned) {
        window.localStorage.removeItem(NC_PIX_KEY);
        setPix(null); setStep(3); setRetryBlocked(false);
        void navigate({ to: CHECKOUT_PATH, search: {}, replace: true });
        toast.info("Confira seus dados para gerar um novo pedido e Pix.");
        return;
      }
      if (owned.state === "pago") {
        clearDraft();
        window.localStorage.removeItem(NC_PIX_KEY);
        void navigate({ to: "/pedido-confirmado", search: { pedido: pix.orderNumber } });
        return;
      }
      const renewed = await renewPixOrder({ data: { token: owned.token } });
      if (!renewed.ok) {
        if ("order_number" in renewed && renewed.order_number) {
          window.localStorage.setItem(NC_PIX_KEY, renewed.order_number);
          rememberPixOrder(renewed.token, store.id);
          setPix(null); setStep(3);
          setRetryBlocked(Boolean(renewed.retry_blocked));
          void navigate({ to: CHECKOUT_PATH, search: { pedido: renewed.order_number }, replace: true });
        }
        toast.error(renewed.error);
        return;
      }
      showCharge(renewed.order_number, Number(renewed.charge.total), renewed.charge, renewed.token);
    } catch {
      setRetryBlocked(true);
      toast.error("Não foi possível confirmar o novo Pix. Aguarde antes de tentar novamente.");
    } finally {
      renewingPix.current = false;
      setNewPixBusy(false);
    }
  }

  const logo = cfg.header.logo_url || store.checkout?.logo_url || store.logo_url;
  const savingsCents = couponCents + (method === "pix" ? pixOffCents : 0);
  const pixBadge = form.items && form.items.length > 1 ? (pixOffCents > 0 ? `${brl(pixOffCents / 100)} de desconto` : null) : payCfg.pix.discount_enabled && payCfg.pix.discount_value > 0 ? (payCfg.pix.discount_type === "percent" ? `${payCfg.pix.discount_value.toLocaleString("pt-BR")}% de desconto` : `${brl(payCfg.pix.discount_value)} de desconto`) : null;
  const cardBadge = showCard ? (freeN > 1 ? `${freeN}x sem juros` : payCfg.card.max_installments > 1 ? `Até ${payCfg.card.max_installments}x` : null) : null;

  const header = <NcHeader cfg={cfg} logo={logo} name={store.name} storeId={store.id}/>;

  const footer = cfg.footer.visible && <NcSection cfg={cfg} k="footer">
    <NcFooter store={store} config={(config ?? store.home?.new_checkout)?.footer} payments={payCfg} preview={preview} />
  </NcSection>;

  if (pix) {
    const left = Math.floor((pix.expiresAt - now) / 1000);
    return <div data-nc="style" data-store-palette={store.home?.palette_version} data-nc-shared={Object.keys(cfg.style.shared ?? {}).join(" ")} style={{ ...storePaletteVars(store), ...ncVars(cfg), "--nc-maxw": `${cfg.style.max_width}px` } as React.CSSProperties} className="nc-checkout min-h-screen">
      {header}
      <main className="mx-auto px-3 py-4" style={{ maxWidth: cfg.style.max_width }}>
        <NcPixPage cfg={cfg} orderNumber={pix.orderNumber} total={preview ? pixTotalCents / 100 : pix.total} code={pix.code} qr={pix.qr} secondsLeft={left} onNewPix={newPix} newPixBusy={newPixBusy || retryBlocked} preview={preview} paymentStatus={preview ? 'aguardando_pagamento' : pixStatus} />
      </main>
      {footer}
    </div>;
  }

  const banner = !cfg.notice.visible && cfg.banner.visible && (cfg.banner.image_mobile || cfg.banner.image_desktop) && <NcSection cfg={cfg} k="banner">
    {(() => {
      const img = <picture>
        {cfg.banner.image_desktop && <source media="(min-width: 1024px)" srcSet={cfg.banner.image_desktop} />}
        <img src={cfg.banner.image_mobile || cfg.banner.image_desktop} alt={cfg.banner.alt} className="block h-auto w-full object-cover" style={{ borderRadius: cfg.banner.radius }} />
      </picture>;
      return cfg.banner.link && !preview ? <a href={cfg.banner.link}>{img}</a> : img;
    })()}
  </NcSection>;

  const couponBox = cfg.coupon.visible && <NcSection cfg={cfg} k="coupon">
    <NcCard>
      <p data-nc-type="auxiliary" className="mb-2.5 uppercase" style={{ color: cfg.coupon.title_color }}>{cfg.coupon.title}</p>
      <div className="nc-coupon-input flex gap-2">
        <input data-nc-type="content" value={couponInput} onChange={e => { setCouponInput(e.target.value.toUpperCase()); setCouponError(null); }} onKeyDown={e => { if (e.key === "Enter") void applyCoupon(); }} placeholder={cfg.coupon.placeholder} aria-label={cfg.coupon.placeholder}
          className="min-w-0 flex-1 border px-3 uppercase outline-none" style={{ borderColor: couponError ? "var(--nc-error)" : "var(--nc-field-border)", borderRadius: "var(--nc-field-radius)", background: "var(--nc-field)", minHeight: 40 }} />
        <button type="button" data-nc-type="button" onClick={() => void applyCoupon()} disabled={couponBusy} className="flex items-center justify-center px-4 text-white disabled:opacity-60" style={{ background: cfg.coupon.button_bg, borderRadius: "var(--nc-btn-radius)", fontFamily: "var(--nc-type-button-font)" }}>
          {couponBusy ? <Loader2 size={15} className="animate-spin" /> : cfg.coupon.button_label}
        </button>
      </div>
      {coupon && <div className="nc-coupon-chip mt-3 inline-flex items-center gap-2 rounded-md border px-2 py-1" style={{ borderColor: "var(--nc-border)", background: "color-mix(in srgb, var(--nc-border) 45%, var(--nc-card))" }}>
        <span>{coupon.code}</span>
        <button type="button" aria-label="Remover cupom" onClick={() => { couponRequest.current++; setCouponBusy(false); setCoupon(null); setCouponInput(""); setCouponError(null); }} className="grid size-4 place-items-center rounded-full" style={{ color: "var(--nc-muted)" }}><X size={11} /></button>
      </div>}
      {couponError && <p data-nc-type="secondary" className="mt-1.5" style={{ color: "var(--nc-error)" }}>{couponError}</p>}
    </NcCard>
  </NcSection>;

  // Itens e valores do resumo: tudo vindo dos cálculos reais acima (nada é somado de novo aqui).
  const addonImage = addon ? (addon.media ?? []).find(m => m.type !== "video")?.url ?? null : null;
  const summaryItems: NcSummaryItem[] = [
    ...basketLines.map(({ item, product: p, pricing: price, key, cents }) => ({
      id: key, image: p ? variantImage(p, item.variant) ?? null : null,
      title: p?.title ?? item.slug, variant: p ? cartVariantLines(p, item.variant).join(' · ') || undefined : 'Produto indisponível',
      quantity: item.quantity, maxQuantity: p ? cartAvailableQuantity(p, item.variant, basketItems) : 1,
      lineCents: cents, previousCents: price ? Math.round(price.previous_price * 100) * item.quantity : 0,
      onQuantity: (q: number) => changeLine(key, q), ...(!preview && form.items ? { onRemove: () => changeLine(key, null) } : {}),
    })),
    ...(addon ? [{ id: addon.id, image: addonImage, title: addon.title, quantity: 1, maxQuantity: 1, lineCents: addonCents,
      previousCents: Math.round(Math.max(0, Number(addon.previous_price ?? 0)) * 100), onRemove: () => setAddonOn(false) }] : []),
  ];
  const summaryLines: NcSummaryLine[] = [
    { label: "Subtotal:", value: brl(productsCents / 100) },
    { label: "Entrega:", value: selectedShipping ? brl(shippingCents / 100) : "Selecione o frete" },
    ...(couponCents > 0 ? [{ label: "Cupom:", value: brlMinus(couponCents), green: true }] : []),
    ...(summaryPix ? [{ label: "Desconto Pix:", value: brlMinus(pixOffCents), green: true }] : []),
  ];

  const summary = cfg.summary.visible && product && <NcSection cfg={cfg} k="summary">
    {!cartReady && !preview && <p role="alert" className="mb-3 rounded-lg border p-3 text-sm" style={{ borderColor: 'var(--nc-border)' }}>{basket.loading ? 'Atualizando os itens do carrinho…' : 'Revise os itens: um produto ou a quantidade está indisponível.'}{basket.error && <button type="button" className="ml-2 underline" onClick={() => void basket.refetch()}>Tentar novamente</button>}</p>}
    <NcSummary cfg={cfg} open={summaryOpen} onToggle={() => setSummaryOpen(o => !o)}
      itemCount={basketItems.reduce((s, i) => s + i.quantity, 0) + (addon ? 1 : 0)} items={summaryItems} lines={summaryLines}
      totalCents={summaryTotalCents} totalOnPix={summaryPix} pixBeforeSelection={summaryPix && method === null}
      installmentText={showCard && bestInst && freeN > 1 && !summaryPix ? `${freeN}x de ${brl(bestInst.installmentCents / 100)}` : null}
      savingsCents={summarySavingsCents} pixDiscountText={pixBadge} couponSlot={couponBox} />
  </NcSection>;

  const doneBox = (children: React.ReactNode, onEdit: () => void) => <div data-nc-type="content" className="nc-done flex items-center justify-between gap-3 rounded-lg border px-4 py-3.5" style={{ borderColor: "var(--nc-border)", background: "var(--nc-card)" }}><div className="min-w-0 space-y-1">{children}</div><NcEdit onClick={onEdit} /></div>;

  const offerBlock = offer && <NcSection cfg={cfg} k="offer" className="nc-offer">
  {cfg.offer.badge_text && <span data-nc-type="product" className="nc-offer-ribbon" style={{ background: "var(--nc-success)" }}>{cfg.offer.badge_text}</span>}
  <h3 data-nc-type="title" className="text-center uppercase" style={{ color: "var(--nc-accent)" }}>{cfg.offer.title}</h3>
  {cfg.offer.subtitle && <p data-nc-type="content" className="mt-3 text-center" style={{ color: "var(--nc-muted)" }}>{cfg.offer.subtitle}</p>}
  <div className="mt-4 rounded-lg border-2 border-dashed p-3" style={{ background: cfg.offer.bg, borderColor: addonOn ? "var(--nc-accent)" : cfg.offer.border }}>
    <button type="button" onClick={() => setAddonOn(v => !v)} aria-pressed={addonOn} className="mb-4 flex w-full items-center gap-3 rounded-md border px-2 py-1.5 text-left uppercase" style={{ borderColor: "var(--nc-border)", background: "color-mix(in srgb, var(--nc-border) 40%, var(--nc-card))" }}>
      <span aria-hidden className="grid size-6 shrink-0 place-items-center rounded border" style={{ borderColor: "var(--nc-field-border)", background: addonOn ? "var(--nc-accent)" : "var(--nc-card)", color: "#fff" }}>{addonOn ? "✓" : ""}</span>
      {addonOn ? "Adicionado ao pedido · remover" : cfg.offer.cta_label}
    </button>
    <div className="flex items-center gap-4">
      {addonImage || (offer.media ?? []).find(m => m.type !== "video")?.url ? <img src={addonImage ?? (offer.media ?? []).find(m => m.type !== "video")?.url} alt={offer.title} className="size-20 rounded-md object-contain" /> : null}
      <div className="">
        {Number(offer.previous_price) > Number(offer.price) && <s className="block" style={{ color: "var(--nc-muted)" }}>{brl(Number(offer.previous_price))}</s>}
        <strong data-nc-type="value" className="tabular-nums" style={{ color: "var(--nc-success)" }}>{brl(Number(offer.price))}</strong>
      </div>
    </div>
    <p data-nc-type="content" className="mt-3">{offer.title}</p>
  </div>
</NcSection>;

  const finishBlock = <NcSection cfg={cfg} k="finish" className="nc-finish space-y-3 pt-2">
            <NcButton onClick={method === "card" ? undefined : finish} type={method === "card" ? "submit" : "button"} form={method === "card" ? "nc-card-payment" : undefined} disabled={!cartReady || !selectedShipping || couponBusy || placing || cardBusy || retryBlocked || !method || (!showPix && !showCard)}>{placing || cardBusy ? <Loader2 size={18} className="animate-spin" /> : cfg.finish.label}</NcButton>
            {cfg.finish.show_savings && savingsCents > 0 && method !== "pix" && <p data-nc-type="content" className="rounded-lg border px-3 py-2.5 text-center" style={{ background: "color-mix(in srgb, var(--nc-success) 8%, var(--nc-card))", borderColor: "color-mix(in srgb, var(--nc-success) 22%, transparent)", color: "var(--nc-success)" }}>{cfg.finish.savings_text} {brl(savingsCents / 100)}</p>}
            {cfg.finish.show_security && cfg.finish.security_text && method !== "pix" && <p data-nc-type="secondary" className="flex items-center justify-center gap-1.5 text-center opacity-90" style={{ color: "var(--nc-muted)" }}>{cleanCard && method === "card" ? <LockKeyhole size={14} className="shrink-0" /> : <ShieldCheck size={14} className="shrink-0" style={{ color: "var(--nc-success)" }} />} {cfg.finish.security_text}</p>}
          </NcSection>;

  const steps = <NcCard className="nc-steps">
    <fieldset disabled={cardBusy} className="min-w-0">
    <NcSection cfg={cfg} k="customer">
      <NcStep n={1} title={cfg.customer.title} state={step === 1 ? "active" : "done"}>
        {step === 1 ? <div className="nc-fields space-y-3">
          <NcField label={cfg.customer.name_label} placeholder="Maria Mendes Silva" name="name" autoComplete="name" value={c.name} onChange={v => patch({ customer: { ...c, name: v } })} onBlur={() => touch("name")} valid={nameOk} error={err("name", nameOk, "Informe seu nome completo.")} />
          <NcField label={cfg.customer.email_label} placeholder="seuemail@exemplo.com" name="email" type="email" inputMode="email" autoComplete="email" value={c.email} onChange={v => patch({ customer: { ...c, email: v.trim() } })} onBlur={() => touch("email")} valid={emailOk} error={err("email", emailOk, "Informe um e-mail válido.")} />
          <NcField label={cfg.customer.phone_label} placeholder="(99) 99999-9999" name="tel" inputMode="tel" autoComplete="tel" value={c.phone} onChange={v => patch({ customer: { ...c, phone: maskPhone(v) } })} onBlur={() => touch("phone")} valid={phoneOk} error={err("phone", phoneOk, "Informe um celular válido com DDD.")} />
          <NcField label={cfg.customer.document_label} placeholder="000.000.000-00" name="cpf" inputMode="numeric" value={c.document} onChange={v => patch({ customer: { ...c, document: maskDocument(v) } })} onBlur={() => touch("doc")} valid={docOk} error={err("doc", docOk, "Informe um CPF válido.")} />
          <NcButton onClick={continue1}>{cfg.customer.button_label}</NcButton>
        </div> : doneBox(<>
          <p data-nc-type="product" className="mb-1.5 truncate">{c.name}</p>
          <p data-nc-type="secondary" className="flex min-w-0 items-center gap-2" style={{ color: "var(--nc-muted)" }}><Mail size={14} className="shrink-0" /> <span className="truncate">{c.email}</span></p>
          <p data-nc-type="secondary" className="flex items-center gap-2" style={{ color: "var(--nc-muted)" }}><Phone size={14} className="shrink-0" /> {c.phone}</p>
        </>, () => setStep(1))}
      </NcStep>
    </NcSection>

    <NcSection cfg={cfg} k="delivery">
      <NcStep n={2} title={cfg.delivery.title} state={step === 2 ? "active" : step > 2 ? "done" : "idle"}
        badge={cfg.delivery.badge_visible && cfg.delivery.badge_text ? <span data-nc-type="auxiliary" className="rounded px-1.5 py-0.5 uppercase text-white" style={{ background: cfg.delivery.badge_bg }}>{cfg.delivery.badge_text}</span> : null}>
        {step === 2 ? <div className="nc-fields space-y-3">
          <div className={`nc-postal grid items-center gap-3 ${!manualCity && a.city ? "grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)]" : "grid-cols-1"}`}>
            <NcField label={cfg.delivery.cep_label} placeholder="00000-000" name="postal-code" inputMode="numeric" autoComplete="postal-code" value={a.cep} onChange={v => { const m = maskCep(v); patch({ address: { ...a, cep: m } }); setAddressOk(false); void lookupCep(m); }} onBlur={() => touch("cep")} valid={cepOk && cepLoaded} error={err("cep", cepOk, "Informe um CEP válido.")} />
            {!manualCity && a.city && <p data-nc-type="content" className="">{a.city}/{a.state}</p>}
          </div>
          <NcField label="Endereço" placeholder="Rua das Flores" autoComplete="address-line1" disabled={!cepLoaded} value={a.street} onChange={v => { patch({ address: { ...a, street: v } }); setAddressOk(false); }} onBlur={() => touch("street")} valid={a.street.trim().length >= 2} error={err("street", a.street.trim().length >= 2, "Informe o endereço.")} />
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,2.15fr)] gap-3">
            <NcField label="Número" placeholder="000" inputMode="numeric" disabled={!cepLoaded} value={a.number} onChange={v => { patch({ address: { ...a, number: v } }); setAddressOk(false); }} onBlur={() => touch("number")} valid={!!a.number.trim()} error={err("number", !!a.number.trim(), "Informe o número.")} maxLength={10} />
            <NcField label="Complemento" disabled={!cepLoaded} value={a.complement ?? ""} onChange={v => patch({ address: { ...a, complement: v } })} placeholder="Apt 503, Bloco 1" />
          </div>
          <NcField label="Bairro" placeholder="Centro" disabled={!cepLoaded} value={a.district} onChange={v => { patch({ address: { ...a, district: v } }); setAddressOk(false); }} onBlur={() => touch("district")} valid={a.district.trim().length >= 2} error={err("district", a.district.trim().length >= 2, "Informe o bairro.")} />
          {manualCity && <div className="grid grid-cols-[minmax(0,1fr)_90px] gap-3">
            <NcField label="Cidade" placeholder="São Paulo" value={a.city} onChange={v => { patch({ address: { ...a, city: v } }); setAddressOk(false); }} onBlur={() => touch("city")} valid={a.city.trim().length >= 2} error={err("city", a.city.trim().length >= 2, "Informe a cidade.")} />
            <NcField label="UF" placeholder="SP" value={a.state} onChange={v => { patch({ address: { ...a, state: v.toUpperCase().slice(0, 2) } }); setAddressOk(false); }} onBlur={() => touch("state")} valid={a.state.trim().length === 2} error={err("state", a.state.trim().length >= 2, "UF")} />
          </div>}
          <NcField label="Destinatário" placeholder="Nome completo" autoComplete="name" disabled={!cepLoaded} value={c.name} onChange={v => patch({ customer: { ...c, name: v } })} valid={nameOk} error={err("name", nameOk, "Informe o nome completo do destinatário.")} onBlur={() => touch("name")} />
          {!addressOk ? <NcButton onClick={confirmAddress}>{cfg.delivery.confirm_label}</NcButton> : <NcSection cfg={cfg} k="shipping" className="space-y-3">
            <div className="space-y-1">
              <p data-nc-type="title" className="">{cfg.shipping.title}</p>
              {cfg.shipping.description && <p data-nc-type="secondary" className="text-left" style={{ color: "color-mix(in srgb, var(--nc-muted) 75%, var(--nc-card))" }}>{cfg.shipping.description}</p>}
            </div>
            {shipping.map(o => { const on = o.id === selectedShipping?.id; return <button key={o.id} type="button" onClick={() => patch({ shipping_id: o.id })} aria-pressed={on} className="nc-shipping-option flex w-full items-center gap-3 rounded-md border px-4 py-4 text-left" style={{ borderColor: on ? "var(--nc-accent)" : "var(--nc-border)" }}>
              <span className="grid size-4 shrink-0 place-items-center rounded-full border-2" style={{ borderColor: on ? "var(--nc-accent)" : "var(--nc-field-border)" }}>{on && <span className="size-2 rounded-full" style={{ background: "var(--nc-accent)" }} />}</span>
              <span className="min-w-0 flex-1"><span className="block">{o.label}</span>{o.description && <span data-nc-type="secondary" className="block" style={{ color: "var(--nc-muted)" }}>{o.description}</span>}</span>
              <span className="min-w-0 text-right"><strong className="block whitespace-nowrap" style={{ color: o.price > 0 ? "var(--nc-text)" : "var(--nc-success)" }}>{o.price > 0 ? brl(o.price) : "Grátis"}</strong>{cfg.shipping.show_deadline && <span data-nc-type="secondary" className="block" style={{ color: "var(--nc-muted)" }}>{o.deadline ?? o.eta}</span>}</span>
            </button>; })}
            {!selectedShipping && <p data-nc-type="secondary" style={{ color: "var(--nc-muted)" }}>Selecione uma opção de frete para continuar.</p>}
            <NcButton onClick={continue2} disabled={!selectedShipping}>{cfg.delivery.continue_label}</NcButton>
          </NcSection>}
        </div> : step > 2 ? doneBox(<>
          <p data-nc-type="product" className="mb-1 flex items-center gap-2"><MapPin size={15} className="shrink-0" style={{ color: "var(--nc-muted)" }} /> {a.street}, {a.number}{a.complement ? ` · ${a.complement}` : ""}</p>
          <p data-nc-type="secondary" className="pl-[23px]" style={{ color: "var(--nc-muted)" }}>{a.city} - {a.state} | CEP: {a.cep}</p>
          <p data-nc-type="secondary" className="pl-[23px]" style={{ color: "var(--nc-muted)" }}>{selectedShipping ? `${selectedShipping.label} · ${shippingCents > 0 ? brl(shippingCents / 100) : "Grátis"}` : "Selecione o frete"}</p>
        </>, () => { setStep(2); setAddressOk(false); }) : null}
      </NcStep>
    </NcSection>

    <NcSection cfg={cfg} k="payment">
      <NcStep n={3} title={cfg.payment.title} state={step === 3 ? "active" : "idle"} last>
        {step === 3 ? <div className="space-y-3">
          <div className="flex flex-col" style={{ gap: "var(--nc-pay-gap)" }}>
          {orderedMethods.map(paymentMethod => paymentMethod === "card" ? <PayOption key="card" on={method === "card"} onClick={() => setMethod("card")} icon={<CreditCard size={18} />} label={cfg.payment.card_label} badge={cfg.payment.show_card_badge ? cardBadge : null} clean={cleanCard} subtitle={cleanCard ? cfg.payment.card_text : undefined}
            topContent={cfg.payment.card_notice_visible && cfg.payment.card_notice_text.trim() ? <div className="nc-card-notice" style={{background:cfg.payment.card_notice_bg,color:cfg.payment.card_notice_color}}><Info size={20} aria-hidden /><span>{cfg.payment.card_notice_text}</span></div> : null}>
            {!cleanCard && <p data-nc-type="content" className="" style={{ color: "var(--nc-muted)" }}>{cfg.payment.card_text}</p>}
            {!cleanCard && bestInst && <p data-nc-type="content" className="mt-2">{freeN > 1 ? <>Em até <strong>{freeN}x de {brl(bestInst.installmentCents / 100)}</strong> sem juros</> : <>Total no cartão: <strong>{brl(grossCents / 100)}</strong></>}</p>}
            <AddCardSheet key={paymentContext} inline compactLabels={reference} clean={cleanCard} customerDocument={c.document} onEditCustomer={() => setStep(1)} formId="nc-card-payment" onBusyChange={setCardBusy} cfg={payCfg} totalCents={grossCents} onClose={() => setMethod(showPix ? "pix" : null)} prepareOrder={prepareCardOrder} customerName={c.name} previewProviderError={failurePreview}
              onPaid={no => { clearDraft(); void navigate({ to: "/pedido-confirmado", search: { pedido: no } }); }}
              onPayPix={no => {
                if (!preview && no) pendingCardPixOrder.current = { orderNo: no, context: paymentContext };
                revealPixChoice.current = true;
                setMethod('pix');
              }} />
            {offerBlock}
            {cleanCard && finishBlock}
          </PayOption> : <PayOption key="pix" paymentMethod="pix" on={method === "pix"} onClick={() => setMethod("pix")} icon={<PixIcon size={18} />} label={cfg.payment.pix_label} badge={cfg.payment.show_pix_badge ? pixBadge : null}>
            <p data-nc-type="content" className="" style={{ color: "var(--nc-muted)" }}>{cfg.payment.pix_text}</p>
            <p data-nc-type="content" className="mt-2.5 flex items-baseline justify-between gap-3" style={{ color: "var(--nc-text)" }}>Valor no Pix: <strong data-nc-type="total" className="tabular-nums" style={{ color: "var(--nc-success)" }}>{brl(pixTotalCents / 100)}</strong></p>
            {cfg.finish.show_savings && <NcPixSavings label={cfg.finish.savings_text} cents={savingsCents} />}
            {cfg.finish.show_security && <NcPixSecurity />}
            {offerBlock}
          </PayOption>)}
          {!showPix && !showCard && <p data-nc-type="content" className="rounded-md border px-3 py-2.5" style={{ borderColor: "var(--nc-border)", color: "var(--nc-muted)" }}>Nenhuma forma de pagamento está ativa nesta loja.</p>}
          </div>

          {!(cleanCard && method === "card") && finishBlock}
        </div> : null}
      </NcStep>
    </NcSection>
    </fieldset>
  </NcCard>;

  // Uma página: etapas à esquerda no desktop; cupom/resumo acima no celular.
  const asideRow = banner ? "lg:row-start-2" : "lg:row-start-1";
  return <div ref={checkoutRoot} data-nc="style" data-nc-step-finish={cfg.style.step_finish === "luminous" ? "luminous" : undefined} data-store-palette={store.home?.palette_version} data-nc-reference={reference ? "caccio" : undefined} data-nc-shared={Object.keys(cfg.style.shared ?? {}).join(" ")} style={{ ...storePaletteVars(store), ...ncVars(cfg), "--nc-maxw": `${cfg.style.max_width}px` } as React.CSSProperties} className="nc-checkout min-h-screen">
    {header}
    <NcNotice cfg={cfg} storeId={store.id} preview={preview}/>
    <main className="nc-main mx-auto w-full">
      {preview && <p data-nc-type="content" className="nc-preview mb-3 rounded-md px-3 py-2 text-center" style={{ background: "color-mix(in srgb, var(--nc-accent) 10%, var(--nc-card))", color: "var(--nc-accent)" }}>Prévia · nenhum pedido ou cobrança é criado</p>}
      {!product ? <NcCard className="text-center">Seu carrinho está vazio. Escolha um produto para continuar.</NcCard> :
      <div className="nc-layout grid min-w-0 gap-[var(--nc-gap)] lg:grid-cols-[minmax(0,65fr)_minmax(320px,33fr)] lg:items-start">
        {banner && <div className="min-w-0 lg:col-span-2 lg:row-start-1">{banner}</div>}
        <div className={`nc-aside grid min-w-0 gap-[var(--nc-gap)] lg:col-start-2 ${asideRow}`}>
          <div className={cfg.summary.visible ? "lg:hidden" : ""}>{couponBox}</div>
          {summary}
        </div>
        <div className={`min-w-0 lg:col-start-1 ${asideRow}`}>{steps}</div>
      </div>}
      {footer}
    </main>
  </div>;
}
