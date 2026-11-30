import { describe, expect, it } from "vitest";
import { prepareCheckoutPix } from "./checkout-pix-presentation";
import { PIX_BANK_NOTICE, prepareCheckoutPixStatus } from "./checkout-pix-status";
import { newCheckoutSchema, resolveNewCheckout, type NewCheckoutConfig } from "./new-checkout";

const PRAXIS = "eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8";

describe("approved Pix pending status and editable notice", () => {
  it("replaces the old paragraph and removes the seal strip only for the approved store", () => {
    const raw: NewCheckoutConfig = {
      pix: {
        notice: "Após pagar, aguarde a confirmação nesta página.",
        show_seals: true,
        notice_bg: "#fffbea",
        button_bg: "#12ab34",
      },
      notice: { timer_minutes: 19, timer_repeat: true },
      payment: { initial_method: "card" },
      header: { bg: "#ffffff", logo_url: "/logo.webp" },
    };
    const before = structuredClone(raw);
    const prepared = prepareCheckoutPixStatus(prepareCheckoutPix(raw, PRAXIS), PRAXIS);
    expect(resolveNewCheckout(prepared).pix).toMatchObject({
      layout: "clean",
      show_pending: true,
      pending_text: "Aguardando pagamento...",
      show_notice: true,
      notice: PIX_BANK_NOTICE,
      notice_icon: true,
      show_seals: false,
      notice_bg: "#fffbea",
      button_bg: "#12ab34",
    });
    expect(prepared.notice).toEqual(raw.notice);
    expect(prepared.payment).toEqual(raw.payment);
    expect(prepared.header).toEqual(raw.header);
    expect(raw).toEqual(before);
    expect(prepareCheckoutPixStatus(raw, "other-store")).toBe(raw);
    expect(
      resolveNewCheckout(prepareCheckoutPixStatus(undefined, "other-store")).pix.show_pending,
    ).toBe(false);
  });

  it("keeps merchant text, colors and off choices through validated publication and reload", () => {
    const prepared = prepareCheckoutPixStatus(prepareCheckoutPix({}, PRAXIS), PRAXIS);
    const edited: NewCheckoutConfig = {
      ...prepared,
      pix: {
        ...prepared.pix,
        notice: "Confira o favorecido: **Empresa da cobrança**.",
        notice_bg: "#ffffdd",
        notice_icon: false,
        show_pending: false,
        show_notice: false,
        pending_text: "Confirmando com o banco...",
        pending_color: "#112233",
        pending_spinner_color: "#e32636",
      },
    };
    const saved = newCheckoutSchema.parse(JSON.parse(JSON.stringify(edited)));
    expect(saved.pix_status_version).toBe(1);
    expect(prepareCheckoutPixStatus(prepareCheckoutPix(saved, PRAXIS), PRAXIS)).toBe(saved);
    expect(resolveNewCheckout(saved).pix).toMatchObject(edited.pix!);
  });

  it("validates editable fields without allowing invalid colors, versions or unbounded text", () => {
    expect(newCheckoutSchema.safeParse({ pix: { pending_text: "x".repeat(81) } }).success).toBe(
      false,
    );
    expect(newCheckoutSchema.safeParse({ pix: { pending_spinner_color: "red" } }).success).toBe(
      false,
    );
    expect(newCheckoutSchema.safeParse({ pix_status_version: 2 }).success).toBe(false);
  });
});
