import { describe, expect, it } from "vitest";
import { CARD_NOTICE_TEXT, prepareCheckoutCard } from "./checkout-card-presentation";
import { newCheckoutSchema, resolveNewCheckout } from "./new-checkout";

const store = "eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8";
describe("modelo de cartão aprovado", () => {
  it("aplica o modelo e aviso somente à loja aprovada, sem alterar os dados de entrada", () => {
    const raw = {
      payment: { card_label: "Meu cartão", initial_method: "none" as const },
      header: { logo_url: "/logo-existente.webp" },
    };
    const before = JSON.stringify(raw);
    const cfg = resolveNewCheckout(newCheckoutSchema.parse(prepareCheckoutCard(raw, store)));
    expect(cfg.payment.card_model).toBe("clean");
    expect(cfg.payment.card_notice_text).toBe(CARD_NOTICE_TEXT);
    expect(cfg.payment.card_notice_visible).toBe(true);
    expect(cfg.payment.card_label).toBe("Meu cartão");
    expect(cfg.payment.initial_method).toBe("none");
    expect(cfg.header.logo_url).toBe("/logo-existente.webp");
    expect(JSON.stringify(raw)).toBe(before);
    expect(prepareCheckoutCard(raw, "other-store")).toBe(raw);
    expect(
      resolveNewCheckout(prepareCheckoutCard(undefined, "other-store")).payment.card_model,
    ).toBe("classic");
  });
  it("edição do texto, desativação e modelo clássico persistem após validar e recarregar", () => {
    const initial = prepareCheckoutCard({}, store);
    const edited = newCheckoutSchema.parse({
      ...initial,
      payment: {
        ...initial.payment,
        card_model: "classic",
        card_notice_visible: false,
        card_notice_text: "Juros conforme as parcelas selecionadas",
        card_notice_color: "#123456",
      },
    });
    expect(prepareCheckoutCard(edited, store)).toBe(edited);
    const cfg = resolveNewCheckout(edited);
    expect(cfg.payment).toMatchObject({
      card_model: "classic",
      card_notice_visible: false,
      card_notice_text: "Juros conforme as parcelas selecionadas",
      card_notice_color: "#123456",
    });
    expect(
      newCheckoutSchema.parse(JSON.parse(JSON.stringify(edited))).card_presentation_version,
    ).toBe(1);
  });
  it("mantém o aviso vazio e textos personalizados sem regenerar", () => {
    const raw = {
      payment: { card_notice_text: "", card_text: "Meu texto personalizado" },
      finish: { security_text: "Meu aviso existente" },
    };
    const cfg = resolveNewCheckout(prepareCheckoutCard(raw, store));
    expect(cfg.payment.card_notice_text).toBe("");
    expect(cfg.payment.card_text).toBe("Meu texto personalizado");
    expect(cfg.finish.security_text).toBe("Meu aviso existente");
  });
});
