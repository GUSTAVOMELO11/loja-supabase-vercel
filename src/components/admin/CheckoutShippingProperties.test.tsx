import { useState } from "react";
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import type { HomeSettings } from "@/lib/product-types";
import { applyHomeDraftPatch } from "@/lib/checkout-editor-draft";
import { shippingOptions, storeShippingSchema } from "@/lib/shipping";
import { CheckoutShippingProperties } from "./CheckoutShippingProperties";

describe("editable checkout shipping", () => {
  it("adds independent methods, selects a default, removes it and preserves explicit no-preselection", () => {
    let saved: HomeSettings = {};
    function Editor() {
      const [home, setHome] = useState<HomeSettings>({ shipping: { name: "Loggi Express", price_cents: 0, min_days: 6, max_days: 9 }, new_checkout: { pix: { title: "Texto preservado" } } });
      saved = home;
      return <CheckoutShippingProperties home={home} setHome={patch => setHome(current => applyHomeDraftPatch(current, patch))} />;
    }
    render(<Editor />);
    fireEvent.click(screen.getByRole("button", { name: "Adicionar frete" }));
    const id = saved.shipping!.options![1]!.id;
    fireEvent.change(screen.getByLabelText("Nome do frete"), { target: { value: "Entrega expressa" } });
    fireEvent.change(screen.getByLabelText("Descrição curta (opcional)"), { target: { value: "Envio rápido" } });
    fireEvent.change(screen.getByLabelText("Preço do frete (R$)"), { target: { value: "9,90" } });
    fireEvent.change(screen.getByLabelText("Contagem do prazo"), { target: { value: "business" } });
    fireEvent.change(screen.getByLabelText("Frete pré-selecionado"), { target: { value: id } });
    expect(saved.shipping?.options).toMatchObject([
      { id: "gratis", name: "Loggi Express", price_cents: 0, min_days: 6, max_days: 9 },
      { id, name: "Entrega expressa", description: "Envio rápido", price_cents: 990, days_type: "business" },
    ]);
    expect(saved.shipping?.default_id).toBe(id);
    fireEvent.click(screen.getByRole("button", { name: "Adicionar frete" }));
    fireEvent.click(screen.getByRole("button", { name: "Definir como grátis" }));
    expect(saved.shipping?.options?.[2]?.price_cents).toBe(0);
    fireEvent.click(screen.getByRole("button", { name: "Remover frete 2: Entrega expressa" }));
    expect(saved.shipping?.default_id).toBe("gratis");
    fireEvent.change(screen.getByLabelText("Frete pré-selecionado"), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Remover frete 2: Novo frete" }));
    expect(saved.shipping?.default_id).toBeNull();
    expect(saved.shipping?.options).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Remover frete 1: Loggi Express" })).toBeDisabled();
    expect(storeShippingSchema.safeParse(saved.shipping).success).toBe(true);
    expect(saved.new_checkout?.pix?.title).toBe("Texto preservado");
  });
  it("accepts decimal-comma typing, free shipping and a valid day range in the existing draft", () => {
    let saved: HomeSettings = {};
    function Editor() {
      const [home, setHome] = useState<HomeSettings>({
        new_checkout: { header: { bg: "#ffffff" } },
      });
      saved = home;
      return (
        <CheckoutShippingProperties
          home={home}
          setHome={(patch) => setHome((current) => applyHomeDraftPatch(current, patch))}
        />
      );
    }
    render(<Editor />);
    fireEvent.change(screen.getByLabelText("Nome do frete"), {
      target: { value: "Entrega da loja" },
    });
    const price = screen.getByLabelText("Preço do frete (R$)");
    fireEvent.focus(price);
    for (const value of ["", "1", "19", "19,", "19,9", "19,90"]) {
      fireEvent.change(price, { target: { value } });
      expect(price).toHaveValue(value);
    }
    fireEvent.blur(price);
    expect(saved.shipping?.price_cents).toBe(1990);
    fireEvent.change(screen.getByLabelText("Prazo mínimo (dias)"), { target: { value: "15" } });
    expect(screen.getByLabelText("Prazo máximo (dias)")).toHaveValue(15);
    const maximum = screen.getByLabelText("Prazo máximo (dias)");
    fireEvent.focus(maximum);
    fireEvent.change(maximum, { target: { value: "" } });
    expect(maximum).toHaveValue(null);
    expect(saved.shipping?.min_days).toBe(15);
    fireEvent.change(maximum, { target: { value: "4" } });
    fireEvent.blur(maximum);
    expect(screen.getByLabelText("Prazo mínimo (dias)")).toHaveValue(4);
    expect(storeShippingSchema.parse(saved.shipping)).toMatchObject({
      name: "Entrega da loja",
      price_cents: 1990,
      min_days: 4,
      max_days: 4,
    });
    expect(saved.new_checkout?.header?.bg).toBe("#ffffff");
    expect(shippingOptions(new Date(2026, 10, 19), saved.shipping)[0]?.price).toBe(19.9);
    fireEvent.change(price, { target: { value: "0" } });
    expect(saved.shipping?.price_cents).toBe(0);
  });
});
