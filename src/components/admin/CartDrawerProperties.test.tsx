import { useState } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { applyHomeDraftPatch } from "@/lib/checkout-editor-draft";
import { cartDrawerSchema } from "@/lib/cart-drawer";
import type { HomeSettings } from "@/lib/product-types";
import { CartDrawerProperties } from "./CartDrawerProperties";
beforeEach(() => vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} }));
afterEach(() => vi.unstubAllGlobals());

describe("cart message and Pix presentation draft", () => {
  it("keeps each button's draft shape independent and restores the continue settings after hiding", () => {
    let saved: HomeSettings = {};
    function Editor() {
      const [home, setHome] = useState<HomeSettings>({ cart_drawer: { continue_style: "outline", card_radius: 14, border_width: 1, continue_border_width: 2 }, shipping: { price_cents: 990 } });
      saved = home;
      return <CartDrawerProperties home={home} setHome={patch => setHome(current => applyHomeDraftPatch(current, patch))}/>;
    }
    render(<Editor/>);
    fireEvent.click(within(screen.getByRole("radiogroup", { name: "Formato das bordas de Finalizar compra" })).getByRole("radio", { name: "Quadradas" }));
    const radius = screen.getByRole("slider", { name: "Arredondamento de Continuar comprando" });
    fireEvent.keyDown(radius, { key: "End" });
    const border = screen.getByRole("slider", { name: "Espessura da borda de Continuar comprando" });
    fireEvent.keyDown(border, { key: "Home" });
    expect(saved.cart_drawer).toMatchObject({ button_radius: 0, continue_radius: 32, continue_border_width: 0 });
    fireEvent.click(screen.getByRole("switch", { name: "Exibir botão Continuar comprando" }));
    expect(saved.cart_drawer?.continue_enabled).toBe(false);
    expect(screen.queryByRole("radiogroup", { name: "Formato das bordas de Continuar comprando" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("switch", { name: "Exibir botão Continuar comprando" }));
    expect(cartDrawerSchema.parse(saved.cart_drawer)).toMatchObject({ continue_enabled: true, continue_style: "outline", button_radius: 0, continue_radius: 32, continue_border_width: 0, card_radius: 14, border_width: 1 });
    expect(saved.shipping?.price_cents).toBe(990);
  });
  it("retains merchant text when hiding the notice and independently toggles the Pix band in the existing draft", () => {
    let saved: HomeSettings = {};
    function Editor() {
      const [home, setHome] = useState<HomeSettings>({ cart_drawer: { button_bg: "#e32636" }, new_checkout: { pix: { visual_finish: "luminous" } } });
      saved = home;
      return <CartDrawerProperties home={home} setHome={patch => setHome(current => applyHomeDraftPatch(current, patch))}/>;
    }
    render(<Editor/>);
    fireEvent.click(screen.getByRole("switch", { name: "Exibir mensagem no topo do carrinho" }));
    fireEvent.change(screen.getByLabelText("Texto da mensagem"), { target: { value: "Sua frase, do seu jeito!" } });
    fireEvent.click(screen.getByRole("switch", { name: "Exibir oferta de desconto no Pix" }));
    fireEvent.click(screen.getByRole("switch", { name: "Mostrar somente com frete grátis" }));
    fireEvent.click(screen.getByRole("switch", { name: "Exibir mensagem no topo do carrinho" }));
    expect(cartDrawerSchema.parse(saved.cart_drawer)).toMatchObject({ notice_enabled: false, notice_text: "Sua frase, do seu jeito!", show_pix_offer: false, notice_free_shipping_only: false, button_bg: "#e32636" });
    expect(screen.getByLabelText("Texto da mensagem")).toHaveValue("Sua frase, do seu jeito!");
    expect(saved.new_checkout?.pix?.visual_finish).toBe("luminous");
  });
});
