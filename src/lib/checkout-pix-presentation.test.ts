import { describe, expect, it } from "vitest";
import { prepareCheckoutPix } from "./checkout-pix-presentation";
import { newCheckoutSchema, resolveNewCheckout, type NewCheckoutConfig } from "./new-checkout";

const PRAXIS = "eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8";

describe("Pix presentation preferences", () => {
  it("enables the approved look and details only in Praxis without changing existing checkout sections", () => {
    const raw: NewCheckoutConfig = {
      header: { logo_url: "/logo.webp", bg: "#ffffff" },
      banner: { image_mobile: "/banner.webp" },
      payment: { initial_method: "card" },
      notice: { timer_repeat: true, timer_minutes: 19 },
    };
    const before = structuredClone(raw);
    const prepared = prepareCheckoutPix(raw, PRAXIS);
    expect(resolveNewCheckout(prepared).pix).toMatchObject({
      layout: "clean",
      show_notice: true,
      show_seals: true,
    });
    expect(prepared.header).toEqual(raw.header);
    expect(prepared.banner).toEqual(raw.banner);
    expect(prepared.payment).toEqual(raw.payment);
    expect(prepared.notice).toEqual(raw.notice);
    expect(raw).toEqual(before);
    expect(prepareCheckoutPix(raw, "other-store")).toBe(raw);
    expect(resolveNewCheckout(prepareCheckoutPix(undefined, "other-store")).pix.show_seals).toBe(
      false,
    );
  });

  it("retains explicit off choices, custom text, colors and the version through validated publication", () => {
    const prepared = prepareCheckoutPix(
      {
        pix: {
          show_notice: false,
          notice: "",
          show_seals: false,
          layout: "default",
          button_bg: "#123456",
        },
      },
      PRAXIS,
    );
    expect(prepared.pix).toMatchObject({
      show_notice: false,
      notice: "",
      show_seals: false,
      layout: "default",
      button_bg: "#123456",
    });
    const saved = newCheckoutSchema.parse(
      JSON.parse(
        JSON.stringify({
          ...prepared,
          pix: {
            ...prepared.pix,
            notice: "Favorecido: **Empresa da cobrança**",
            notice_color: "#112233",
            brand_seal_logo: "/intermediador.webp",
            brand_seal_title: "Marca própria",
            payment_seal_visible: false,
          },
        }),
      ),
    );
    expect(saved.pix_presentation_version).toBe(1);
    expect(prepareCheckoutPix(saved, PRAXIS)).toBe(saved);
    expect(resolveNewCheckout(saved).pix).toMatchObject(saved.pix!);
  });

  it("rejects invalid presentation values and does not seed an intermediary or certification", () => {
    expect(newCheckoutSchema.safeParse({ pix: { notice_color: "red" } }).success).toBe(false);
    expect(newCheckoutSchema.safeParse({ pix: { brand_seal_title: "x".repeat(36) } }).success).toBe(
      false,
    );
    expect(newCheckoutSchema.safeParse({ pix: { notice: "x".repeat(301) } }).success).toBe(false);
    const pix = resolveNewCheckout(prepareCheckoutPix({}, PRAXIS)).pix;
    expect(pix.brand_seal_logo).toBe("");
    expect(pix.brand_seal_title).toBe("Pix");
    expect(JSON.stringify(pix)).not.toMatch(/Yever|100%|certificado|blindado/i);
  });
});
