import { emptyDraft, readDraft, writeDraft } from '@/lib/checkout-store';
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NC_PIX_KEY, NewCheckout } from "./NewCheckout";
import type { Product, StoreSettings } from "@/lib/product-types";
import type { NewCheckoutConfig } from "@/lib/new-checkout";

const api = vi.hoisted(() => ({ order: vi.fn(), charge: vi.fn(), pay: vi.fn(), coupon: vi.fn(), catalog: vi.fn(), status: vi.fn(), navigate: vi.fn(), ownedPix: vi.fn(), renewPix: vi.fn(), toPix: vi.fn(), cardConfig: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => api.navigate }));
vi.mock("@/lib/store.functions", () => ({
  createOrder: api.order, createPixCharge: api.charge, payOrderWithCard: api.pay,
  getPaymentStatus: api.status, getProductBySlug: vi.fn(), getCartProducts: api.catalog, switchOrderToPix: api.toPix,
  getWappiCardConfig: api.cardConfig, confirmWappiCardPayment: vi.fn(),
}));
vi.mock('@/lib/wappi-card-browser', () => ({
  wappiCardSettings: vi.fn().mockResolvedValue({}), prepareWappiThreeDS: vi.fn().mockResolvedValue(undefined),
  tokenizeWappiCard: vi.fn().mockResolvedValue('local-card-test-token'), finishWappiThreeDS: vi.fn(), mountWappiIframe: vi.fn(),
}));
vi.mock("@/lib/coupons.functions", () => ({ checkCheckoutCoupon: api.coupon }));
vi.mock("@/lib/meta-pixel", () => ({ trackAddPaymentInfo: vi.fn(), trackPaymentPending: vi.fn() }));
vi.mock("@/lib/pix-orders", async importOriginal => ({ ...await importOriginal<typeof import("@/lib/pix-orders")>(), rememberPixOrder: vi.fn() }));
vi.mock("@/lib/pix-recovery.functions", () => ({ getPixOrders: api.ownedPix, renewExpiredPixOrder: api.renewPix }));
vi.mock("@/lib/utm-tracking", () => ({ readTracking: () => ({}) }));

const product = {
  id: "11111111-1111-4111-8111-111111111111", store_id: "test-store", slug: "teste", title: "Produto de teste",
  price: 100, previous_price: 120, stock: 10, variants: [], media: [], sections: {},
} as unknown as Product;
const store = {
  id: "test-store", name: "Loja de teste", home: {},
  checkout: { payment_methods: { pix: { enabled: true, discount_enabled: true, discount_value: 5 }, card: { enabled: true, provider: "wappi", max_installments: 6, free_installments: 6 } } },
} as unknown as StoreSettings;

function show(focus?: "payment" | "pix" | "shipping" | "summary" | "card_decline", config?: NewCheckoutConfig, selectedStore = store) {
  return render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <NewCheckout store={selectedStore} product={product} mode="preview" {...(focus ? { focus } : {})} {...(config ? { config } : {})} />
  </QueryClientProvider>);
}

beforeEach(() => {
  vi.clearAllMocks();
  api.ownedPix.mockReset().mockResolvedValue([]);
  api.renewPix.mockReset();
  localStorage.clear();
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ json: async () => ({ logradouro: "Rua de teste", bairro: "Centro", localidade: "Brasília", uf: "DF" }) }));
});

describe("checkout em uma página", () => {
  it("shows the shared 30-minute validity in the Pix editor preview without creating a charge", () => {
    show("pix");
    expect(screen.getByText("30:00")).toBeInTheDocument();
    expect(api.order).not.toHaveBeenCalled(); expect(api.charge).not.toHaveBeenCalled();
  });
  const shipping = { options: [
    { id: "gratis", name: "Entrega econômica", price_cents: 0, min_days: 6, max_days: 9 },
    { id: "express", name: "Entrega expressa", description: "Envio rápido", price_cents: 990, min_days: 1, max_days: 2, days_type: "business" as const },
  ] };
  it("preselects the configured method and updates the actual summary when choosing another", () => {
    const { container } = show("shipping", { summary: { expanded: true } }, { ...store, home: { shipping: { ...shipping, default_id: "express" } } });
    expect(screen.getByRole("button", { name: /Entrega expressa/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("Envio rápido")).toBeInTheDocument();
    expect(screen.getByText("Entre 1 e 2 dias úteis")).toBeInTheDocument();
    expect(container.querySelector('[data-nc="summary"]')).toHaveTextContent(/Entrega:.*9,90/);
    fireEvent.click(screen.getByRole("button", { name: /Entrega econômica/ }));
    expect(screen.getByRole("button", { name: /Entrega econômica/ })).toHaveAttribute("aria-pressed", "true");
    expect(container.querySelector('[data-nc="summary"]')).toHaveTextContent(/Entrega:.*0,00/);
    expect(api.order).not.toHaveBeenCalled(); expect(api.charge).not.toHaveBeenCalled();
  });
  it("requires the customer's choice when the merchant disables preselection", () => {
    const { container } = show("shipping", { summary: { expanded: true } }, { ...store, home: { shipping: { ...shipping, default_id: null } } });
    expect(container.querySelector('.nc-shipping-option[aria-pressed="true"]')).toBeNull();
    expect(screen.getByRole("button", { name: "Continuar" })).toBeDisabled();
    expect(container.querySelector('[data-nc="summary"]')).toHaveTextContent("Selecione o frete");
    fireEvent.click(screen.getByRole("button", { name: /Entrega expressa/ }));
    expect(screen.getByRole("button", { name: "Continuar" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Continuar" }));
    expect(container.querySelector('[data-nc-step="3"]')).toHaveClass("nc-step--active");
    expect(api.order).not.toHaveBeenCalled(); expect(api.charge).not.toHaveBeenCalled();
  });
  it('cartão clean mantém um formulário, um botão e um cabeçalho editável dentro de Pagamento', () => {
    const selectedStore = { ...store, id: 'eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8' } as StoreSettings;
    const { container } = show('payment', { card_presentation_version: 1, payment: { card_model: 'clean', card_notice_visible: true, card_notice_text: 'PARCELAMENTO COM JUROS DE ATÉ 6% POR PARCELA' } }, selectedStore);
    fireEvent.click(screen.getByRole('button', { name: /Cartão de crédito/ }));
    expect(screen.getByText('PARCELAMENTO COM JUROS DE ATÉ 6% POR PARCELA')).toBeInTheDocument();
    expect(screen.getByLabelText('Nome impresso no cartão')).toBeInTheDocument();
    expect(screen.getByLabelText('CPF do titular do cartão')).toHaveAttribute('readonly');
    const form = container.querySelector('#nc-card-payment');
    expect(form).toHaveClass('nc-clean-card');
    expect(container.querySelectorAll('#nc-card-payment')).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: 'Finalizar compra' })).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Finalizar compra' }).closest('.nc-pay-option--clean')).toBe(form?.closest('.nc-pay-option--clean'));
    expect(form?.closest('.nc-pay-option--clean')?.querySelector('img')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Finalizar compra' }));
    expect(screen.getByText('Número do cartão é obrigatório')).toBeInTheDocument();
    expect(api.order).not.toHaveBeenCalled(); expect(api.pay).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Editar CPF nos seus dados' }));
    expect(container.querySelector('[data-nc-step="1"]')).toHaveClass('nc-step--active');
  });
  it('replaces the banner visually with the notice and restores the same saved image when disabled', () => {
    const config: NewCheckoutConfig={header_notice_version:1,banner:{visible:true,image_mobile:'/banner-existente.webp',alt:'Banner existente'},notice:{visible:true,text:'Mensagem da barra'}};
    const first=show(undefined,config);expect(screen.getByText('Mensagem da barra')).toBeVisible();expect(screen.queryByRole('img',{name:'Banner existente'})).toBeNull();first.unmount();
    show(undefined,{...config,notice:{...config.notice,visible:false}});expect(screen.getByRole('img',{name:'Banner existente'})).toHaveAttribute('src','/banner-existente.webp');expect(api.order).not.toHaveBeenCalled();expect(api.charge).not.toHaveBeenCalled();
  });
  it('approved reference keeps the full customer journey, editing and payment totals without creating orders', async () => {
    const selectedStore = { ...store, id: 'eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8' } as StoreSettings;
    const scroll = vi.fn();
    const previous = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = scroll;
    try {
      const { container } = show(undefined, { payment: { initial_method: 'none', order: 'pix_first' } }, selectedStore);
      expect(container.querySelector('.nc-checkout')).toHaveAttribute('data-nc-reference', 'caccio');
      fireEvent.change(screen.getByPlaceholderText('Maria Mendes Silva'), { target: { value: 'Cliente Exemplo' } });
      fireEvent.change(screen.getByPlaceholderText('seuemail@exemplo.com'), { target: { value: 'cliente@example.com' } });
      fireEvent.change(screen.getByPlaceholderText('(99) 99999-9999'), { target: { value: '11987654321' } });
      fireEvent.change(screen.getByPlaceholderText('000.000.000-00'), { target: { value: '52998224725' } });
      fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
      await waitFor(() => expect(scroll).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' }));
      expect(container.querySelector('[data-nc-step="1"]')).toHaveClass('nc-step--done');
      fireEvent.change(screen.getByPlaceholderText('00000-000'), { target: { value: '71691130' } });
      await waitFor(() => expect(screen.getByPlaceholderText('Rua das Flores')).toHaveValue('Rua de teste'));
      fireEvent.change(screen.getByPlaceholderText('000'), { target: { value: '12' } });
      fireEvent.click(screen.getByRole('button', { name: 'Confirmar endereço' }));
      expect(screen.getByText('Opções de frete')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
      expect(container.querySelector('[data-nc-step="3"]')).toHaveAttribute('aria-current', 'step');
      fireEvent.click(screen.getByRole('button', { name: /^Pix/ }));
      expect(screen.getByText('Valor no Pix:').parentElement).toHaveTextContent('95,00');
      fireEvent.click(screen.getByRole('button', { name: /Cartão de crédito/ }));
      expect(screen.getByLabelText('Número do cartão')).toBeInTheDocument();
      fireEvent.click(screen.getAllByRole('button', { name: 'Editar' })[0]!);
      expect(screen.getByPlaceholderText('Maria Mendes Silva')).toHaveValue('Cliente Exemplo');
      expect(api.order).not.toHaveBeenCalled();
      expect(api.charge).not.toHaveBeenCalled();
      expect(api.pay).not.toHaveBeenCalled();
    } finally { Element.prototype.scrollIntoView = previous; }
  });
  it('opening and closing a custom policy preserves entered data, quantity and the current step without payment calls', () => {
    const { container } = show(undefined, { footer: { policies: [{ id: 'privacy', name: 'Privacidade própria', text: 'Um parágrafo.\n\nOutro parágrafo.', visible: true }] }, summary: { expanded: true } });
    const name = screen.getByPlaceholderText('Maria Mendes Silva');
    fireEvent.change(name, { target: { value: 'Cliente Exemplo' } });
    fireEvent.click(screen.getByRole('button', { name: 'Aumentar quantidade' }));
    const total = container.querySelector('.nc-summary-total-price')?.textContent;
    fireEvent.click(screen.getByRole('button', { name: 'Privacidade própria' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Fechar$/ }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(name).toHaveValue('Cliente Exemplo');
    expect(container.querySelector('.nc-summary-quantity')).toHaveTextContent('2');
    expect(container.querySelector('.nc-summary-total-price')?.textContent).toBe(total);
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeInTheDocument();
    expect(api.order).not.toHaveBeenCalled();
    expect(api.charge).not.toHaveBeenCalled();
    expect(api.pay).not.toHaveBeenCalled();
  });
  it('initial highlighting shows 95 from 100 without selecting payment and follows quantity and card choice', () => {
    const { container } = show(undefined, { summary: { expanded: true, highlight_pix_initially: true }, payment: { initial_method: 'none' } });
    const summary = container.querySelector('.nc-summary');
    expect(summary).toHaveTextContent('95,00');
    expect(summary).toHaveTextContent('5,00');
    fireEvent.click(screen.getByRole('button', { name: 'Aumentar quantidade' }));
    expect(summary).toHaveTextContent('190,00');
    expect(summary).toHaveTextContent('10,00');
    expect(api.order).not.toHaveBeenCalled();
    expect(api.charge).not.toHaveBeenCalled();
  });
  it('highlighting is independent of none initial selection and card removes exclusive Pix savings', () => {
    const { container } = show('payment', { summary: { expanded: true, highlight_pix_initially: true }, payment: { initial_method: 'none' } });
    expect(screen.getByRole('button', { name: /^Pix/ })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: /Cartão de crédito/ })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: 'Finalizar compra' })).toBeDisabled();
    expect(container.querySelector('.nc-summary')).toHaveTextContent('95,00');
    fireEvent.click(screen.getByRole('button', { name: /Cartão de crédito/ }));
    expect(container.querySelector('.nc-summary-total-price')).toHaveTextContent('100,00');
    expect(container.querySelector('.nc-summary-savings')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /^Pix/ }));
    expect(container.querySelector('.nc-summary-total-price')).toHaveTextContent('95,00');
  });
  it('highlighting with no discount never displays Pix savings', () => {
    const noDiscount = { ...store, checkout: { payment_methods: { pix: { enabled: true, discount_enabled: false }, card: { enabled: true, provider: 'wappi' } } } } as unknown as StoreSettings;
    const { container } = show(undefined, { summary: { expanded: true, highlight_pix_initially: true } }, noDiscount);
    expect(container.querySelector('.nc-summary-total-price')).toHaveTextContent('100,00');
    expect(container.querySelector('.nc-summary-savings')).toBeNull();
  });

  it('summary editing opens the real Pix breakdown without changing the published initial choice', () => {
    const { container } = show('summary', { summary: { expanded: false, highlight_pix_initially: true }, payment: { initial_method: 'none' } });
    expect(container.querySelector('.nc-summary')).toHaveTextContent('95,00');
    expect(container.querySelector('.nc-summary')).toHaveTextContent('5,00');
    expect(screen.getByRole('button', { name: 'Recolher resumo do pedido' })).toHaveAttribute('aria-expanded', 'true');
    expect(api.order).not.toHaveBeenCalled();
    expect(api.charge).not.toHaveBeenCalled();
  });

  it('summary editing never applies the Pix discount when Pix is disabled', () => {
    const onlyCard = { ...store, checkout: { payment_methods: { pix: { enabled: false }, card: { enabled: true, provider: 'wappi', max_installments: 6, free_installments: 6 } } } } as unknown as StoreSettings;
    const { container } = show('summary', undefined, onlyCard);
    expect(container.querySelector('.nc-summary-total-price')).toHaveTextContent('100,00');
    expect(container.querySelector('.nc-summary-total-price')).not.toHaveTextContent('95,00');
    expect(api.order).not.toHaveBeenCalled();
    expect(api.charge).not.toHaveBeenCalled();
  });
  it.each([[true, true], [true, false], [false, true], [false, false]])(
    'badge preferences Pix=%s card=%s preserve enabled methods, real discounts and totals', (pix, card) => {
      show('payment', { payment: { show_pix_badge: pix, show_card_badge: card, initial_method: 'pix' }, summary: { expanded: true } });
      const pixOption = screen.getByRole('button', { name: /^Pix/ });
      const cardOption = screen.getByRole('button', { name: /Cartão de crédito/ });
      expect(pixOption.textContent?.includes('5% de desconto')).toBe(pix);
      expect(cardOption.textContent?.includes('6x sem juros')).toBe(card);
      expect(screen.getByText('Desconto no Pix:')).toBeInTheDocument();
      expect(screen.getAllByText('R$ 95,00').length).toBeGreaterThan(0);
      fireEvent.click(cardOption);
      expect(screen.getByLabelText('Número do cartão')).toBeInTheDocument();
      expect(screen.queryByText('Desconto no Pix:')).toBeNull();
      expect(screen.getAllByText('R$ 100,00').length).toBeGreaterThan(0);
      expect(api.order).not.toHaveBeenCalled();
      expect(api.charge).not.toHaveBeenCalled();
      expect(api.pay).not.toHaveBeenCalled();
    },
  );

  it('visible badge preferences do not invent discounts or installments', () => {
    const noBenefits = { ...store, checkout: { payment_methods: { pix: { enabled: true, discount_enabled: false }, card: { enabled: true, provider: 'wappi', max_installments: 1, free_installments: 1 } } } } as unknown as StoreSettings;
    show('payment', { payment: { show_pix_badge: true, show_card_badge: true } }, noBenefits);
    expect(screen.getByRole('button', { name: /^Pix/ })).toHaveTextContent(/^Pix$/);
    expect(screen.getByRole('button', { name: /Cartão de crédito/ })).toHaveTextContent(/^Cartão de crédito$/);
  });

  it("card first with Pix selected updates the real total and preserves a later card choice after address editing", () => {
    const { container } = show("payment", { payment: { order: "card_first", initial_method: "pix" } });
    const cards = container.querySelectorAll('.nc-pay-option > button');
    expect(cards[0]).toHaveTextContent('Cartão de crédito');
    expect(cards[1]).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Abrir resumo do pedido' }));
    const summary = container.querySelector('.nc-summary');
    expect(summary).toHaveTextContent('Desconto no Pix:');
    expect(summary).toHaveTextContent('95,00');
    fireEvent.click(screen.getByRole('button', { name: /Cartão de crédito/ }));
    expect(summary).not.toHaveTextContent('Desconto no Pix:');
    expect(summary).toHaveTextContent('100,00');
    const edit = screen.getAllByRole('button', { name: 'Editar' })[1];
    if (!edit) throw new Error('Address edit missing');
    fireEvent.click(edit);
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar endereço' }));
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(screen.getByRole('button', { name: /Cartão de crédito/ })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: /^Pix/ })).toHaveAttribute('aria-pressed', 'false');
    expect(api.order).not.toHaveBeenCalled();
    expect(api.charge).not.toHaveBeenCalled();
  });

  it('Pix first with card selected expands the inline card form', () => {
    const { container } = show('payment', { payment: { order: 'pix_first', initial_method: 'card' } });
    expect(container.querySelector('.nc-pay-option > button')).toHaveTextContent('Pix');
    expect(screen.getByRole('button', { name: /Cartão de crédito/ })).toHaveAttribute('aria-pressed', 'true');
    expect(container.querySelector('form#nc-card-payment')).not.toBeNull();
  });

  it('none keeps both cards closed and blocks finishing', () => {
    const { container } = show('payment', { payment: { initial_method: 'none' } });
    expect(container.querySelectorAll('.nc-pay-option > button[aria-pressed="false"]')).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Finalizar compra' })).toBeDisabled();
  });

  it('unavailable default selects the only real enabled method', () => {
    const onlyPix = { ...store, checkout: { payment_methods: { pix: { enabled: true }, card: { enabled: false } } } } as unknown as StoreSettings;
    show('payment', { payment: { initial_method: 'card' } }, onlyPix);
    expect(screen.queryByRole('button', { name: /Cartão de crédito/ })).toBeNull();
    expect(screen.getByRole('button', { name: /^Pix/ })).toHaveAttribute('aria-pressed', 'true');
  });

  it('no real enabled methods blocks finishing without calling a payment', () => {
    const disabled = { ...store, checkout: { payment_methods: { pix: { enabled: false }, card: { enabled: false } } } } as unknown as StoreSettings;
    const { container } = show('payment', { payment: { initial_method: 'pix' } }, disabled);
    expect(container.querySelectorAll('.nc-pay-option')).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Finalizar compra' })).toBeDisabled();
    expect(api.order).not.toHaveBeenCalled();
  });
  it("valida dados, abre entrega, permite editar e mantém os dados preenchidos", async () => {
    show();
    fireEvent.click(screen.getByRole("button", { name: "Continuar" }));
    expect(screen.getAllByRole("alert")).toHaveLength(4);
    expect(screen.queryByPlaceholderText("00000-000")).toBeNull();
    fireEvent.change(screen.getByPlaceholderText("Maria Mendes Silva"), { target: { value: "Cliente Exemplo" } });
    fireEvent.change(screen.getByPlaceholderText("seuemail@exemplo.com"), { target: { value: "cliente@example.com" } });
    fireEvent.change(screen.getByPlaceholderText("(99) 99999-9999"), { target: { value: "11999999999" } });
    fireEvent.change(screen.getByPlaceholderText("000.000.000-00"), { target: { value: "52998224725" } });
    fireEvent.click(screen.getByRole("button", { name: "Continuar" }));
    expect(screen.getByPlaceholderText("00000-000")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Rua das Flores")).toBeDisabled();
    fireEvent.change(screen.getByPlaceholderText("00000-000"), { target: { value: "71691130" } });
    await waitFor(() => expect(screen.getByPlaceholderText("Rua das Flores")).toHaveValue("Rua de teste"));
    fireEvent.change(screen.getByPlaceholderText("000"), { target: { value: "12" } });
    expect(screen.getByPlaceholderText("Nome completo")).toHaveValue("Cliente Exemplo");
    fireEvent.click(screen.getByRole("button", { name: "Confirmar endereço" }));
    expect(screen.getByText("Opções de frete")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Continuar" }));
    expect(screen.getByRole("button", { name: "Finalizar compra" })).toBeDisabled();
    const edit = screen.getAllByRole("button", { name: "Editar" })[0];
    if (!edit) throw new Error("Resumo editável ausente");
    fireEvent.click(edit);
    expect(screen.getByPlaceholderText("Maria Mendes Silva")).toHaveValue("Cliente Exemplo");
    expect(api.order).not.toHaveBeenCalled();
  });

  it("mantém cartão e Pix recolhidos até selecionar, e renderiza o cartão dentro da etapa", () => {
    const { container } = show("payment");
    const card = screen.getByRole("button", { name: /Cartão de crédito/ });
    const pix = screen.getByRole("button", { name: /^Pix/ });
    expect(card).toHaveAttribute("aria-pressed", "false");
    expect(pix).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(card);
    expect(container.querySelector("form#nc-card-payment")).not.toBeNull();
    expect(screen.getByLabelText("Número do cartão")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Finalizar compra" })).toHaveAttribute("form", "nc-card-payment");
    fireEvent.click(screen.getByRole("button", { name: "Finalizar compra" }));
    expect(screen.getByText("Número do cartão é obrigatório")).toBeInTheDocument();
    expect(api.order).not.toHaveBeenCalled();
    expect(api.pay).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Número do cartão"), { target: { value: "4111111111111111" } });
    fireEvent.change(screen.getByLabelText("Data de validade"), { target: { value: "1230" } });
    fireEvent.change(screen.getByLabelText("Código de segurança", { selector: "input" }), { target: { value: "123" } });
    fireEvent.change(screen.getByLabelText("Nome do titular do cartão"), { target: { value: "Cliente Exemplo" } });
    fireEvent.click(screen.getByRole("button", { name: "Finalizar compra" }));
    expect(api.order).not.toHaveBeenCalled();
    fireEvent.click(pix);
    expect(container.querySelector("form#nc-card-payment")).toBeNull();
    expect(screen.getByText("Valor no Pix:")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Finalizar compra" }));
    expect(api.charge).not.toHaveBeenCalled();
  });

  it("mantém o campo de cupom disponível depois de aplicar e permite remover", async () => {
    api.coupon.mockResolvedValue({ ok: true, code: "TESTE10", discount_cents: 1000 });
    show();
    const input = screen.getByPlaceholderText("Código do cupom");
    fireEvent.change(input, { target: { value: "TESTE10" } });
    fireEvent.click(screen.getByRole("button", { name: "Aplicar" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Remover cupom" })).toBeInTheDocument());
    expect(input).toHaveValue("");
    expect(screen.getByRole("button", { name: "Aplicar" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Remover cupom" }));
    expect(screen.queryByText("TESTE10")).toBeNull();
  });

  it("a prévia do Pix mostra código e instruções sem emitir uma cobrança", () => {
    show("pix");
    expect(screen.getByRole("heading", { name: "Pix gerado! Pague agora para confirmar seu pedido." })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Como pagar?" })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Copiar código Pix" }).length).toBeGreaterThan(0);
    expect(api.charge).not.toHaveBeenCalled();
  });

  it("a prévia da Praxis usa o aviso editado e o indicador aprovado sem criar pedido ou Pix", () => {
    const selectedStore = { ...store, id: "eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8" } as StoreSettings;
    show("pix", { pix_status_version: 1, pix: { show_pending: true, pending_text: "Aguardando pagamento...", show_notice: true, notice: "Texto editado pelo lojista", show_seals: false } }, selectedStore);
    expect(screen.getByRole("status", { name: "Status do pagamento Pix" })).toHaveTextContent("Aguardando pagamento...");
    expect(screen.getByRole("note", { name: "Aviso do pagamento Pix" })).toHaveTextContent("Texto editado pelo lojista");
    expect(screen.queryByRole("list", { name: "Selos do pagamento Pix" })).toBeNull();
    expect(api.order).not.toHaveBeenCalled();
    expect(api.charge).not.toHaveBeenCalled();
  });

  it("retém a espera se a consulta falhar e remove o indicador apenas quando o servidor confirmar o pagamento", async () => {
    const interval = vi.spyOn(window, "setInterval");
    const orderNumber = "PEDIDO-EXEMPLO";
    api.charge.mockResolvedValueOnce({ ok: true, configured: true, total: 95, copy_paste: "codigo-exemplo", expires_in: 900 });
    localStorage.setItem(NC_PIX_KEY, orderNumber);
    try {
      render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <NewCheckout store={store} product={product} mode="live" pedido={orderNumber} config={{ pix: { show_pending: true } }} />
      </QueryClientProvider>);
      expect(await screen.findByRole("status", { name: "Status do pagamento Pix" })).toHaveTextContent("Aguardando pagamento...");
      const poll = interval.mock.calls.find(([, ms]) => ms === 6000)?.[0] as () => Promise<void>;
      expect(poll).toBeTypeOf("function");
      api.status.mockRejectedValueOnce(new Error("Rede indisponível"));
      await act(async () => { await poll(); });
      expect(screen.getByRole("status", { name: "Status do pagamento Pix" })).toBeInTheDocument();
      expect(api.navigate).not.toHaveBeenCalled();
      api.status.mockResolvedValueOnce({ status: "pago" });
      await act(async () => { await poll(); });
      expect(api.status).toHaveBeenLastCalledWith({ data: { order_number: orderNumber } });
      expect(screen.queryByRole("status", { name: "Status do pagamento Pix" })).toBeNull();
      expect(screen.queryByRole("button", { name: "Copiar código Pix" })).toBeNull();
      expect(api.navigate).toHaveBeenCalledWith({ to: "/pedido-confirmado", search: { pedido: orderNumber } });
      expect(localStorage.getItem(NC_PIX_KEY)).toBeNull();
      expect(api.order).not.toHaveBeenCalled();
    } finally { interval.mockRestore(); }
  });
  it("Gerar novo Pix renova o pedido pelo token e mostra outro código com 30 minutos em um só clique", async () => {
    const oldOrder = "PEDIDO-ANTERIOR", nextOrder = "PEDIDO-NOVO", token = "a".repeat(48);
    localStorage.setItem(NC_PIX_KEY, oldOrder);
    localStorage.setItem("loja:pix-orders", JSON.stringify([{ token, store_id: store.id, at: Date.now() }]));
    api.charge.mockResolvedValueOnce({ ok: true, configured: true, total: 95, copy_paste: "000201antigo", expires_in: 0 });
    api.ownedPix.mockResolvedValue([{ token, order_number: oldOrder, state: "expirado", store: { id: store.id } }]);
    let complete!: (result: unknown) => void;
    api.renewPix.mockImplementation(() => new Promise(resolve => { complete = resolve; }));
    render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <NewCheckout store={store} product={null} mode="live" pedido={oldOrder} />
    </QueryClientProvider>);
    const button = await screen.findByRole("button", { name: "Gerar novo Pix" });
    fireEvent.click(button); fireEvent.click(button);
    await waitFor(() => expect(api.renewPix).toHaveBeenCalledExactlyOnceWith({ data: { token } }));
    expect(screen.getByRole("button", { name: "Gerando novo Pix…" })).toBeDisabled();
    await act(async () => complete({ ok: true, order_number: nextOrder, token: "b".repeat(48), store_id: store.id, charge: { ok: true, configured: true, total: 95, copy_paste: "000201novo", expires_in: 1800 } }));
    expect(await screen.findByText("30:00")).toBeInTheDocument();
    expect(screen.getByLabelText("Código Pix Copia e Cola")).toHaveTextContent("000201novo");
    expect(screen.getByText(nextOrder)).toBeInTheDocument();
    expect(localStorage.getItem(NC_PIX_KEY)).toBe(nextOrder);
    expect(api.charge).toHaveBeenCalledTimes(1);
    expect(api.order).not.toHaveBeenCalled();
    expect(api.ownedPix).toHaveBeenCalledWith({ data: { tokens: [token], direct: true } });
  });
  it("renovação incerta mantém o novo pedido recuperável e não envia outra cobrança", async () => {
    const oldOrder = "PIX-ANTIGO", newOrder = "PIX-NOVO", token = "a".repeat(48);
    localStorage.setItem(NC_PIX_KEY, oldOrder);
    localStorage.setItem("loja:pix-orders", JSON.stringify([{ token, store_id: store.id, at: Date.now() }]));
    api.charge.mockResolvedValueOnce({ ok: true, configured: true, total: 95, copy_paste: "000201antigo", expires_in: 0 });
    api.ownedPix.mockResolvedValue([{ token, order_number: oldOrder, state: "expirado", store: { id: store.id } }]);
    api.renewPix.mockResolvedValue({ ok: false, order_number: newOrder, token: "b".repeat(48), retry_blocked: true, error: "Aguarde a confirmação." });
    render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><NewCheckout store={store} product={product} mode="live" pedido={oldOrder} /></QueryClientProvider>);
    fireEvent.click(await screen.findByRole("button", { name: "Gerar novo Pix" }));
    await waitFor(() => expect(localStorage.getItem(NC_PIX_KEY)).toBe(newOrder));
    expect(api.navigate).toHaveBeenCalledWith({ to: "/checkout-v1", search: { pedido: newOrder }, replace: true });
    expect(api.renewPix).toHaveBeenCalledTimes(1);
    expect(api.charge).toHaveBeenCalledTimes(1);
    expect(api.order).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Finalizar compra" })).toBeDisabled();
  });
  it("não renova um pedido de outra loja mesmo que haja um token no navegador", async () => {
    const oldOrder = "PIX-ANTIGO", token = "a".repeat(48);
    localStorage.setItem(NC_PIX_KEY, oldOrder);
    localStorage.setItem("loja:pix-orders", JSON.stringify([{ token, store_id: "other-store", at: Date.now() }]));
    api.charge.mockResolvedValueOnce({ ok: true, configured: true, total: 95, copy_paste: "000201antigo", expires_in: 0 });
    render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><NewCheckout store={store} product={product} mode="live" pedido={oldOrder} /></QueryClientProvider>);
    fireEvent.click(await screen.findByRole("button", { name: "Gerar novo Pix" }));
    await waitFor(() => expect(localStorage.getItem(NC_PIX_KEY)).toBeNull());
    expect(api.ownedPix).not.toHaveBeenCalled();
    expect(api.renewPix).not.toHaveBeenCalled();
    expect(api.order).not.toHaveBeenCalled();
  });
});


describe('checkout com vários itens do carrinho real', () => {
  it('resolves option IDs into each product’s color and voltage labels without changing the saved selections', async () => {
    const groups = (color: string, voltage: string) => [
      { name: 'cor', label: 'Cor', options: [{ value: 'opcao', label: color, image: `/${color}.webp` }] },
      { name: 'voltagem', label: 'Voltagem', options: [{ value: 'opcao', label: voltage }] },
    ];
    const first = { ...product, variants: groups('Branco', '110V'), variant_combos: [] };
    const second = { ...product, id: '22222222-2222-4222-8222-222222222222', slug: 'segundo', title: 'Segundo produto', price: 50, variants: groups('Preto', '220V'), variant_combos: [] };
    const variant = { voltagem: 'opcao', cor: 'opcao' };
    const items = [{ slug: first.slug, quantity: 1, variant }, { slug: second.slug, quantity: 2, variant }];
    api.catalog.mockResolvedValue([first, second]);
    writeDraft({ ...emptyDraft, store_id: store.id, slug: first.slug, quantity: 1, variant, items });
    const { container } = render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <NewCheckout store={store} product={first} mode="live" config={{ summary: { expanded: true } }} />
    </QueryClientProvider>);
    expect(await screen.findByText('Cor: Branco · Voltagem: 110V')).toBeInTheDocument();
    expect(screen.getByText('Cor: Preto · Voltagem: 220V')).toBeInTheDocument();
    expect(container.querySelector('.nc-summary')).not.toHaveTextContent('opcao');
    expect(container.querySelectorAll('.nc-summary-image')[0]).toHaveAttribute('src', '/Branco.webp');
    expect(container.querySelectorAll('.nc-summary-image')[1]).toHaveAttribute('src', '/Preto.webp');
    expect(container.querySelector('.nc-summary')).toHaveTextContent('200,00');
    fireEvent.click(screen.getAllByRole('button', { name: 'Aumentar quantidade' })[1]!);
    expect(container.querySelector('.nc-summary')).toHaveTextContent('250,00');
    expect(readDraft()?.items).toEqual([{ ...items[0]!, quantity: 1 }, { ...items[1]!, quantity: 3 }]);
    expect(api.order).not.toHaveBeenCalled();
    expect(api.charge).not.toHaveBeenCalled();
  });

  it('uses the labels for an existing single-product checkout draft too', async () => {
    const selected = { ...product, variants: [
      { name: 'cor', label: 'Cor', options: [{ value: 'opcao-2', label: 'Preto' }] },
      { name: 'voltagem', label: 'Voltagem', options: [{ value: 'opcao-2', label: '220V' }] },
    ], variant_combos: [] };
    writeDraft({ ...emptyDraft, store_id: store.id, slug: selected.slug, quantity: 1, variant: { cor: 'opcao-2', voltagem: 'opcao-2' } });
    render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <NewCheckout store={store} product={selected} mode="live" config={{ summary: { expanded: true } }} />
    </QueryClientProvider>);
    expect(await screen.findByText('Cor: Preto · Voltagem: 220V')).toBeInTheDocument();
    expect(readDraft()?.variant).toEqual({ cor: 'opcao-2', voltagem: 'opcao-2' });
  });

  it('updates each quantity, keeps customer data and submits every line for Pix', async () => {
    const second = { ...product, id: '22222222-2222-4222-8222-222222222222', slug: 'segundo', title: 'Segundo produto', price: 50 };
    api.catalog.mockResolvedValue([product, second]);
    api.order.mockResolvedValue({ ok: false, error: 'Simulação concluída' });
    writeDraft({ ...emptyDraft, store_id: store.id, slug: product.slug, items: [{ slug: product.slug, quantity: 1, variant: {} }, { slug: second.slug, quantity: 2, variant: {} }], customer: { name: 'Cliente Exemplo', email: 'cliente@example.com', phone: '(11) 99999-9999', document: '529.982.247-25' }, address: { cep: '71691-130', street: 'Rua Teste', number: '10', complement: '', district: 'Centro', city: 'Brasília', state: 'DF' } });
    const { container } = render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><NewCheckout store={store} product={product} mode="live" config={{ summary: { expanded: true } }}/></QueryClientProvider>);
    await screen.findByText('Segundo produto');
    expect(container.querySelector('.nc-summary-total-price')).toHaveTextContent('200,00');
    fireEvent.click(screen.getAllByRole('button', { name: 'Aumentar quantidade' })[1]!);
    await waitFor(() => expect(container.querySelector('.nc-summary-total-price')).toHaveTextContent('250,00'));
    expect(readDraft()?.items?.map(i => i.quantity)).toEqual([1, 3]);
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar endereço' }));
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    fireEvent.click(screen.getByRole('button', { name: /^Pix/ }));
    fireEvent.click(screen.getByRole('button', { name: /Finalizar/ }));
    await waitFor(() => expect(api.order).toHaveBeenCalledTimes(1));
    expect(api.order.mock.calls[0]?.[0].data).toMatchObject({ store_id: store.id, items: [{ slug: product.slug, quantity: 1 }, { slug: second.slug, quantity: 3 }], customer: { name: 'Cliente Exemplo' } });
    expect(api.charge).not.toHaveBeenCalled();
  });
});

describe('aviso de cartão e escolha explícita do Pix', () => {
  const texts = { title: 'Pagamento não concluído', message: 'Minha mensagem de ajuda.\nEscolha como continuar.', pix_label: 'Escolher Pix', retry_label: 'Repetir tentativa' };
  beforeEach(() => {
    api.order.mockReset().mockResolvedValue({ ok: true, order_number: 'CARTAO-TESTE', total: 100 });
    api.pay.mockReset().mockResolvedValue({ status: 'unavailable' });
    api.cardConfig.mockReset().mockResolvedValue({ available: true, publicKey: 'pk_local_test' });
    api.toPix.mockReset().mockResolvedValue({ ok: true, order_number: 'CARTAO-TESTE', access_token: 'local-buyer-token' });
    api.charge.mockReset().mockResolvedValue({ ok: true, configured: true, total: 95, copy_paste: '000201pix-local', expires_in: 1800 });
  });

  async function failedCard(status: 'unavailable' | 'refused' = 'unavailable') {
    writeDraft({ ...emptyDraft, store_id: store.id, slug: product.slug, quantity: 1,
      customer: { name: 'Cliente Exemplo', email: 'cliente@example.com', phone: '11987654321', document: '52998224725' },
      address: { cep: '71691130', street: 'Rua de teste', number: '12', complement: '', district: 'Centro', city: 'Brasília', state: 'DF' },
    });
    api.pay.mockResolvedValue({ status });
    const view = render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <NewCheckout store={store} product={product} mode="live" config={{ card_decline: texts, summary: { expanded: true }, payment: { initial_method: 'card' } }} />
    </QueryClientProvider>);
    await waitFor(() => expect(screen.getByPlaceholderText('Maria Mendes Silva')).toHaveValue('Cliente Exemplo'));
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar endereço' }));
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(screen.queryByText(texts.message)).toBeNull();
    fireEvent.change(screen.getByLabelText('Número do cartão'), { target: { value: '4111111111111111' } });
    fireEvent.change(screen.getByLabelText('Data de validade'), { target: { value: '1230' } });
    fireEvent.change(screen.getByLabelText('Código de segurança', { selector: 'input' }), { target: { value: '123' } });
    fireEvent.change(screen.getByLabelText('Nome do titular do cartão'), { target: { value: 'Cliente Exemplo' } });
    fireEvent.click(screen.getByRole('button', { name: 'Finalizar compra' }));
    const choice = await screen.findByRole('button', { name: status === 'unavailable' ? texts.pix_label : 'Finalizar pagamento no PIX' });
    expect(api.order).toHaveBeenCalledTimes(1);
    expect(api.pay).toHaveBeenCalledTimes(1);
    return { ...view, choice };
  }

  it('previews the same editable warning without creating an order or contacting a payment provider', () => {
    show('card_decline', { card_decline: texts });
    expect(screen.getByRole('alert')).toHaveTextContent('Minha mensagem de ajuda.');
    expect(screen.getByRole('button', { name: texts.retry_label })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: texts.retry_label }));
    fireEvent.click(screen.getByRole('button', { name: texts.pix_label }));
    expect(screen.getByRole('button', { name: /^Pix/ })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Valor no Pix:').parentElement).toHaveTextContent('95,00');
    expect(api.order).not.toHaveBeenCalled(); expect(api.pay).not.toHaveBeenCalled();
    expect(api.toPix).not.toHaveBeenCalled(); expect(api.charge).not.toHaveBeenCalled();
  });

  it.each(['unavailable', 'refused'] as const)('opens the Pix option after %s and charges only after explicit confirmation', async status => {
    const { choice, container } = await failedCard(status);
    if (status === 'unavailable') {
      expect(screen.getByRole('alert')).toHaveTextContent(texts.title);
      expect(screen.getByRole('alert')).toHaveTextContent('Escolha como continuar.');
    } else expect(screen.queryByText(texts.title)).toBeNull();
    const before = readDraft();
    fireEvent.click(choice);
    expect(screen.getByRole('button', { name: /^Pix/ })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: /Cartão de crédito/ })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText('Valor no Pix:').parentElement).toHaveTextContent('95,00');
    expect(container.querySelector('[data-nc="summary"]')).toHaveTextContent('95,00');
    expect(readDraft()).toEqual(before);
    expect(api.order).toHaveBeenCalledTimes(1); expect(api.toPix).not.toHaveBeenCalled(); expect(api.charge).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Finalizar compra' }));
    await waitFor(() => expect(api.charge).toHaveBeenCalledExactlyOnceWith({ data: { order_number: 'CARTAO-TESTE' } }));
    expect(api.toPix).toHaveBeenCalledExactlyOnceWith({ data: { order_number: 'CARTAO-TESTE' } });
    expect(api.order).toHaveBeenCalledTimes(1);
    expect(await screen.findByLabelText('Código Pix Copia e Cola')).toHaveTextContent('000201pix-local');
  });

  it.each(['card_pending', 'paid', 'pix_disabled'] as const)('retains the existing %s safeguard at the later Pix confirmation', async reason => {
    api.toPix.mockResolvedValue({ ok: false, reason });
    const { choice } = await failedCard();
    fireEvent.click(choice);
    fireEvent.click(screen.getByRole('button', { name: 'Finalizar compra' }));
    await waitFor(() => expect(api.toPix).toHaveBeenCalledTimes(1));
    expect(api.charge).not.toHaveBeenCalled(); expect(api.order).toHaveBeenCalledTimes(1);
    if (reason === 'paid') await waitFor(() => expect(api.navigate).toHaveBeenCalledWith({ to: '/pedido-confirmado', search: { pedido: 'CARTAO-TESTE' } }));
  });

  it('revalidates an edited cart only after the old card attempt is safe, without charging its previous snapshot', async () => {
    const { choice } = await failedCard();
    fireEvent.click(choice);
    fireEvent.click(screen.getByRole('button', { name: 'Aumentar quantidade' }));
    expect(screen.getByText('Valor no Pix:').parentElement).toHaveTextContent('190,00');
    api.order.mockResolvedValueOnce({ ok: true, order_number: 'PIX-ATUALIZADO', total: 190 });
    fireEvent.click(screen.getByRole('button', { name: 'Finalizar compra' }));
    await waitFor(() => expect(api.charge).toHaveBeenCalledExactlyOnceWith({ data: { order_number: 'PIX-ATUALIZADO' } }));
    expect(api.toPix).toHaveBeenCalledExactlyOnceWith({ data: { order_number: 'CARTAO-TESTE' } });
    expect(api.order).toHaveBeenCalledTimes(2);
    expect(api.order.mock.lastCall?.[0].data).toMatchObject({ quantity: 2, customer: readDraft()?.customer });
  });
});
