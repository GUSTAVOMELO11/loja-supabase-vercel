import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SideCart } from "./SideCart";
import { addToCartDirect } from "@/lib/side-cart";
import { emptyDraft, readDraft, writeDraft } from "@/lib/checkout-store";
import { prepareCleanCart, type CartDrawerConfig } from "@/lib/cart-drawer";
import type { Product, StoreSettings } from "@/lib/product-types";

const api = vi.hoisted(() => ({
  catalog: vi.fn(),
  navigate: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => api.navigate }));
vi.mock("@/lib/store.functions", () => ({ getCartProducts: api.catalog }));
vi.mock("@/lib/meta-pixel", () => ({ trackAddToCart: vi.fn(), trackInitiateCheckout: vi.fn() }));
const store = {
  id: "eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8",
  checkout: {
    payment_methods: { pix: { enabled: true, discount_enabled: true, discount_value: 5 } },
  },
  home: {},
} as StoreSettings;
const makeProduct = (slug: string, name: string, price: number) =>
  ({
    id: slug,
    slug,
    name,
    title: name,
    price,
    previous_price: price,
    stock: 10,
    variants: [],
    variant_combos: [],
    sections: {},
    media: [],
  }) as unknown as Product;
const mini = makeProduct("mini", "Mini Lavadora Petit", 137.9);
const loucas = makeProduct("loucas", "Lava-louças Portátil", 157);
function show(preview = false) {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <SideCart
        store={store}
        config={prepareCleanCart(undefined, store.id)}
        open
        onClose={() => undefined}
        {...(preview ? { preview: { product: mini, variant: {}, quantity: 1 } } : {})}
      />
    </QueryClientProvider>,
  );
}
beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  api.catalog.mockResolvedValue([mini, loucas]);
});
describe("Carrinho Clean com vários produtos", () => {
  it("applies independent square/rounded buttons and zero border without changing the basket or total", () => {
    addToCartDirect(loucas, store, 2, {});
    const saved = localStorage.getItem("loja:checkout");
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const preview = (config: CartDrawerConfig) => <QueryClientProvider client={client}><SideCart store={store} config={config} open onClose={() => undefined} preview={{ product: mini, variant: {}, quantity: 1 }}/></QueryClientProvider>;
    const config: CartDrawerConfig = { button_radius: 0, continue_radius: 28, continue_border_width: 4, continue_style: "outline", continue_enabled: true };
    const { container, rerender } = render(preview(config));
    const total = container.querySelector("[data-cart-total]")!.textContent;
    expect(screen.getByRole("button", { name: "Finalizar compra" })).toHaveStyle({ "border-radius": "0" });
    expect(screen.getByRole("button", { name: "Continuar comprando" })).toHaveStyle({ "border-radius": "28px", "border-width": "4px" });
    rerender(preview({ ...config, button_radius: 24, continue_radius: 0, continue_border_width: 0 }));
    expect(screen.getByRole("button", { name: "Finalizar compra" })).toHaveStyle({ "border-radius": "24px" });
    expect(screen.getByRole("button", { name: "Continuar comprando" })).toHaveStyle({ "border-radius": "0", "border-width": "0" });
    rerender(preview({ ...config, continue_enabled: false }));
    expect(screen.queryByRole("button", { name: "Continuar comprando" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Finalizar compra" })).toBeEnabled();
    expect(container.querySelector("[data-cart-total]")!.textContent).toBe(total);
    expect(localStorage.getItem("loja:checkout")).toBe(saved);
    expect(api.navigate).not.toHaveBeenCalled(); expect(api.catalog).not.toHaveBeenCalled();
  });
  it("can hide Continue when the basket is empty while preserving the close action", async () => {
    api.catalog.mockResolvedValue([]);
    const close = vi.fn();
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const view = (enabled: boolean) => <QueryClientProvider client={client}><SideCart store={store} config={{ continue_enabled: enabled, continue_radius: 0, continue_border_width: 3 }} open onClose={close}/></QueryClientProvider>;
    const { rerender } = render(view(true));
    await screen.findByText("Seu carrinho está vazio.");
    expect(screen.getByRole("button", { name: "Continuar comprando" })).toHaveStyle({ "border-radius": "0", "border-width": "3px" });
    rerender(view(false));
    expect(screen.queryByRole("button", { name: "Continuar comprando" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
    expect(close).toHaveBeenCalledOnce();
  });
  it("edits or hides the top message and Pix band without changing prices, discounts or the saved cart", () => {
    addToCartDirect(loucas, store, 2, {});
    const saved = localStorage.getItem("loja:checkout");
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const preview = (config: CartDrawerConfig, selectedStore = store) => <QueryClientProvider client={client}><SideCart store={selectedStore} config={config} open onClose={() => undefined} preview={{ product: mini, variant: {}, quantity: 1 }}/></QueryClientProvider>;
    const config = { notice_enabled: true, notice_text: "Sucesso! Você ganhou frete grátis!", show_pix_offer: true };
    const { container, rerender } = render(preview(config));
    expect(screen.getByRole("note", { name: "Mensagem do carrinho" })).toHaveTextContent(config.notice_text);
    const total = container.querySelector("[data-cart-total]")!.textContent;
    const pix = screen.getByText(/NO PIX/).textContent;
    rerender(preview({ ...config, notice_text: "Seu pedido merece cuidado.", show_pix_offer: false }));
    expect(screen.getByRole("note")).toHaveTextContent("Seu pedido merece cuidado.");
    expect(screen.queryByText(/NO PIX/)).toBeNull();
    expect(container.querySelector("[data-cart-total]")!.textContent).toBe(total);
    rerender(preview({ ...config, notice_enabled: false }));
    expect(screen.queryByRole("note")).toBeNull();
    expect(screen.getByText(/NO PIX/).textContent).toBe(pix);
    expect(localStorage.getItem("loja:checkout")).toBe(saved);
    expect(api.catalog).not.toHaveBeenCalled(); expect(api.navigate).not.toHaveBeenCalled();
  });
  it("shows the free-shipping notice only for a real free quote and permits a generic message with paid shipping", () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const paid = { ...store, home: { shipping: { price_cents: 990 } } };
    const preview = (selectedStore: StoreSettings, onlyFree = true) => <QueryClientProvider client={client}><SideCart store={selectedStore} config={{ notice_enabled: true, notice_text: "Mensagem da loja", notice_free_shipping_only: onlyFree }} open onClose={() => undefined} preview={{ product: mini, variant: {}, quantity: 1 }}/></QueryClientProvider>;
    const { rerender } = render(preview(paid));
    expect(screen.queryByRole("note")).toBeNull();
    rerender(preview(paid, false));
    expect(screen.getByRole("note")).toHaveTextContent("Mensagem da loja");
    rerender(preview({ ...store, home: { shipping: { default_id: null } } }));
    expect(screen.queryByRole("note")).toBeNull();
    rerender(preview(store));
    expect(screen.getByRole("note")).toHaveTextContent("Mensagem da loja");
  });
  it("adds two products without replacement and updates totals, quantity and removal independently", async () => {
    writeDraft({ ...emptyDraft, customer: { ...emptyDraft.customer, name: "Cliente preservado" } });
    addToCartDirect(mini, store, 1, {});
    addToCartDirect(loucas, store, 1, {});
    const { container } = show();
    await screen.findByText("Lava-louças Portátil");
    expect(container.querySelector("[data-cart-total]")).toHaveTextContent("294,90");
    expect(screen.getByText(/280,15/)).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: "Aumentar quantidade de Mini Lavadora Petit" }),
    );
    await waitFor(() =>
      expect(container.querySelector("[data-cart-total]")).toHaveTextContent("432,80"),
    );
    expect(readDraft()?.items?.map((i) => i.quantity)).toEqual([2, 1]);
    fireEvent.click(screen.getByRole("button", { name: "Remover Mini Lavadora Petit" }));
    await waitFor(() =>
      expect(container.querySelector("[data-cart-total]")).toHaveTextContent("157,00"),
    );
    expect(readDraft()).toMatchObject({
      slug: "loucas",
      quantity: 1,
      customer: { name: "Cliente preservado" },
    });
    expect(localStorage.getItem("loja:cart-count")).toBe("1");
    fireEvent.click(screen.getByRole("button", { name: "Remover Lava-louças Portátil" }));
    expect(screen.getByText("Seu carrinho está vazio.")).toBeInTheDocument();
    expect(localStorage.getItem("loja:cart-count")).toBe("0");
  });
  it("merges identical variants, keeps other variants separate and survives a reload", () => {
    const p = {
      ...mini,
      variants: [
        {
          name: "voltage",
          label: "Voltagem",
          options: [
            { value: "127", label: "127V" },
            { value: "220", label: "220V" },
          ],
        },
      ],
    };
    addToCartDirect(p, store, 1, { voltage: "127" });
    addToCartDirect(p, store, 2, { voltage: "127" });
    addToCartDirect(p, store, 1, { voltage: "220" });
    expect(readDraft()?.items?.map((i) => [i.variant['voltage'], i.quantity])).toEqual([
      ["127", 3],
      ["220", 1],
    ]);
    expect(localStorage.getItem("loja:cart-count")).toBe("4");
  });
  it("blocks finishing instead of charging a partial basket when a secondary product disappears", async () => {
    addToCartDirect(mini, store, 1, {});
    addToCartDirect(loucas, store, 1, {});
    api.catalog.mockResolvedValue([mini]);
    show();
    await screen.findByText(/Revise a quantidade/);
    expect(screen.getByRole("button", { name: "Finalizar compra" })).toBeDisabled();
    expect(api.navigate).not.toHaveBeenCalled();
  });
  it("does not display another store’s basket", () => {
    addToCartDirect(mini, { ...store, id: "other-store" }, 1, {});
    show();
    expect(screen.getByText("Seu carrinho está vazio.")).toBeInTheDocument();
    expect(api.catalog).not.toHaveBeenCalled();
  });
  it("keeps the editor preview inert, without reading or changing the real basket", () => {
    addToCartDirect(loucas, store, 3, {});
    const saved = localStorage.getItem("loja:checkout");
    show(true);
    fireEvent.click(
      screen.getByRole("button", { name: "Aumentar quantidade de Mini Lavadora Petit" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Remover Mini Lavadora Petit" }));
    fireEvent.click(screen.getByRole("button", { name: "Finalizar compra" }));
    expect(localStorage.getItem("loja:checkout")).toBe(saved);
    expect(api.catalog).not.toHaveBeenCalled();
    expect(api.navigate).not.toHaveBeenCalled();
  });
});
