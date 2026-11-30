import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import type { HomeSettings } from "@/lib/product-types";
import { newCheckoutSchema, resolveNewCheckout } from "@/lib/new-checkout";
import { PIX_BANK_NOTICE } from "@/lib/checkout-pix-status";
import {
  applyHomeDraftPatch,
  prepareCheckoutEditorDraft,
  type HomeDraftPatch,
} from "@/lib/checkout-editor-draft";
import { NewCheckoutProperties } from "./NewCheckoutProperties";

vi.mock("./StoreCouponsManager", () => ({ StoreCouponsManager: () => null }));
beforeEach(() =>
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  ),
);
afterEach(() => vi.unstubAllGlobals());
const PRAXIS = "eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8";
const prepareHome = (home: HomeSettings) => prepareCheckoutEditorDraft({ id: PRAXIS, home }).home!;

describe("Pix details in the visual editor", () => {
  it("loads the approved notice into the actual legacy draft before editing instead of leaving preview-only defaults", () => {
    let saved: HomeSettings = {};
    function Editor() {
      const [home, setHome] = useState<HomeSettings>(
        prepareHome({
          new_checkout: {
            pix_presentation_version: 1,
            pix: { show_notice: true, notice: "", show_seals: true },
          },
        }),
      );
      saved = home;
      return (
        <NewCheckoutProperties
          sectionId="nc-pix"
          home={home}
          storeId="eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8"
          products={[]}
          uploadImage={async () => undefined}
          setHome={(patch) => setHome((old) => (saved = applyHomeDraftPatch(old, patch)))}
        />
      );
    }
    render(<Editor />);
    const input = screen.getByLabelText("Texto do aviso (use **texto** para negrito)");
    expect(input).toBeEnabled();
    expect(input).not.toHaveAttribute("readonly");
    expect(input).toHaveValue(PIX_BANK_NOTICE);
    expect(saved.new_checkout?.pix_status_version).toBe(1);
    expect(saved.new_checkout?.pix?.notice).toBe(PIX_BANK_NOTICE);
    expect(saved.new_checkout?.pix?.show_seals).toBe(false);
    expect(input).toHaveAttribute("maxlength", "300");

    fireEvent.change(input, { target: { value: "" } });
    expect(input).toHaveValue("");
    expect(screen.getByText("0/300 caracteres")).toBeInTheDocument();
    for (const text of ["M", "Minha", "Minha mensagem\n**personalizada**"]) {
      fireEvent.change(input, { target: { value: text } });
      expect(input).toHaveValue(text);
      expect(saved.new_checkout?.pix?.notice).toBe(text);
    }
    const published = newCheckoutSchema.parse(JSON.parse(JSON.stringify(saved.new_checkout)));
    expect(published.pix?.notice).toBe("Minha mensagem\n**personalizada**");
    expect(published.pix_status_version).toBe(1);
  });

  it("persists notice text, independent seals and colors in the existing visual draft", () => {
    let saved: HomeSettings = {};
    function Editor() {
      const [home, setHome] = useState<HomeSettings>(
        prepareHome({
          new_checkout: {
            header: { logo_url: "/existing.webp" },
            payment: { initial_method: "card" },
          },
        }),
      );
      return (
        <NewCheckoutProperties
          sectionId="nc-pix"
          home={home}
          storeId="eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8"
          products={[]}
          uploadImage={async () => undefined}
          setHome={(patch) => setHome((old) => (saved = applyHomeDraftPatch(old, patch)))}
        />
      );
    }
    render(<Editor />);
    expect(screen.getByRole("switch", { name: "Mostrar faixa de selos" })).not.toBeChecked();
    expect(screen.getByRole("switch", { name: "Mostrar faixa de selos" }).tagName).toBe("INPUT");
    expect(screen.getByRole("switch", { name: "Mostrar ícone de informação no aviso" }).tagName).toBe("INPUT");
    expect(screen.getByRole("switch", { name: "Mostrar aguardando pagamento" })).toBeChecked();
    expect(screen.getByLabelText("Texto de aguardando pagamento")).toHaveValue(
      "Aguardando pagamento...",
    );
    fireEvent.change(screen.getByLabelText("Texto de aguardando pagamento"), {
      target: { value: "Confirmando com o banco..." },
    });
    fireEvent.click(screen.getByRole("switch", { name: "Mostrar ícone de informação no aviso" }));
    fireEvent.click(screen.getByRole("switch", { name: "Mostrar faixa de selos" }));
    fireEvent.change(screen.getByLabelText("Texto do aviso (use **texto** para negrito)"), {
      target: { value: "Favorecido: **Minha empresa**." },
    });
    fireEvent.click(screen.getByRole("switch", { name: "Selo de pagamento" }));
    fireEvent.change(screen.getByLabelText("Nome do selo central"), {
      target: { value: "Minha marca" },
    });
    fireEvent.click(screen.getByRole("switch", { name: "Mostrar aviso abaixo do botão" }));
    expect(screen.queryByLabelText("Texto do aviso (use **texto** para negrito)")).toBeNull();
    fireEvent.click(screen.getByRole("switch", { name: "Mostrar aviso abaixo do botão" }));
    expect(screen.getByLabelText("Texto do aviso (use **texto** para negrito)")).toHaveValue(
      "Favorecido: **Minha empresa**.",
    );
    fireEvent.click(screen.getByRole("tab", { name: "Estilo" }));
    fireEvent.change(screen.getAllByLabelText("Texto do aviso")[0]!, {
      target: { value: "#123456" },
    });
    fireEvent.change(screen.getAllByLabelText("Círculo de aguardando pagamento")[0]!, {
      target: { value: "#e32636" },
    });
    const raw = newCheckoutSchema.parse(JSON.parse(JSON.stringify(saved.new_checkout)));
    expect(raw.pix_presentation_version).toBe(1);
    expect(raw.pix_status_version).toBe(1);
    expect(resolveNewCheckout(raw).pix).toMatchObject({
      show_notice: true,
      notice: "Favorecido: **Minha empresa**.",
      payment_seal_visible: false,
      brand_seal_title: "Minha marca",
      notice_color: "#123456",
      show_pending: true,
      pending_text: "Confirmando com o banco...",
      pending_spinner_color: "#e32636",
      notice_icon: false,
    });
    expect(raw.header?.logo_url).toBe("/existing.webp");
    expect(raw.payment?.initial_method).toBe("card");
  });

  it("keeps queued edits to the text and both switches instead of restoring the previous render's values", () => {
    let home = prepareHome({
      new_checkout: {
        pix_status_version: 1,
        pix: { notice: PIX_BANK_NOTICE, show_notice: true, show_seals: false, notice_icon: false },
      },
    });
    const queued: HomeDraftPatch[] = [];
    const props = {
      sectionId: "nc-pix",
      storeId: PRAXIS,
      products: [],
      uploadImage: async () => undefined,
      setHome: (patch: HomeDraftPatch) => {
        queued.push(patch);
      },
    };
    const { rerender } = render(<NewCheckoutProperties {...props} home={home} />);
    fireEvent.change(screen.getByLabelText("Texto do aviso (use **texto** para negrito)"), {
      target: { value: "Minha mensagem personalizada" },
    });
    fireEvent.click(screen.getByRole("switch", { name: "Mostrar faixa de selos" }));
    fireEvent.click(screen.getByRole("switch", { name: "Mostrar ícone de informação no aviso" }));
    for (const patch of queued.splice(0)) home = applyHomeDraftPatch(home, patch);
    expect(home.new_checkout?.pix).toMatchObject({
      notice: "Minha mensagem personalizada",
      show_seals: true,
      notice_icon: true,
    });
    rerender(<NewCheckoutProperties {...props} home={home} />);
    expect(screen.getByRole("switch", { name: "Mostrar faixa de selos" })).toBeChecked();
    expect(
      screen.getByRole("switch", { name: "Mostrar ícone de informação no aviso" }),
    ).toBeChecked();

    fireEvent.change(screen.getByLabelText("Texto do aviso (use **texto** para negrito)"), {
      target: { value: "" },
    });
    fireEvent.click(screen.getByRole("switch", { name: "Mostrar faixa de selos" }));
    fireEvent.click(screen.getByRole("switch", { name: "Mostrar ícone de informação no aviso" }));
    for (const patch of queued.splice(0)) home = applyHomeDraftPatch(home, patch);
    expect(home.new_checkout?.pix).toMatchObject({
      notice: "",
      show_seals: false,
      notice_icon: false,
    });
    const reloaded = newCheckoutSchema.parse(JSON.parse(JSON.stringify(home.new_checkout)));
    expect(prepareHome({ new_checkout: reloaded }).new_checkout?.pix).toMatchObject({
      notice: "",
      show_seals: false,
      notice_icon: false,
    });
  });

  it("keeps the new details disabled in untouched stores", () => {
    render(
      <NewCheckoutProperties
        sectionId="nc-pix"
        home={{}}
        storeId="other-store"
        products={[]}
        uploadImage={async () => undefined}
        setHome={vi.fn()}
      />,
    );
    expect(screen.getByRole("switch", { name: "Mostrar faixa de selos" })).not.toBeChecked();
    expect(screen.getByRole("switch", { name: "Mostrar aviso abaixo do botão" })).not.toBeChecked();
    expect(screen.getByRole("switch", { name: "Mostrar aguardando pagamento" })).not.toBeChecked();
  });
});
