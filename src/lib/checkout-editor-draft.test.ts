import { describe, expect, it } from "vitest";
import { applyHomeDraftPatch, prepareCheckoutEditorDraft } from "./checkout-editor-draft";
import { PIX_BANK_NOTICE } from "./checkout-pix-status";
import { newCheckoutSchema } from "./new-checkout";

const id = "eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8";
describe("checkout editor draft state", () => {
  it("applies approved defaults on loading and preserves editable values on reload", () => {
    const original = {
      id,
      home: {
        new_checkout: {
          pix: { notice: "Após pagar, aguarde a confirmação nesta página.", show_seals: true },
        },
      },
      checkout: { payment_methods: { pix: { enabled: true } } },
    };
    const draft = prepareCheckoutEditorDraft(original);
    const prepared = newCheckoutSchema.parse(draft.home.new_checkout);
    expect(draft.home.new_checkout.pix).toMatchObject({
      notice: PIX_BANK_NOTICE,
      show_seals: false,
    });
    expect(draft.checkout).toBe(original.checkout);
    expect(prepared.header?.visual_finish).toBe("glass");
    expect(prepared.header?.bronze_version).toBe('vivellar-header-bronze-v1');
    expect(prepared.header?.gradient_line).toMatchObject({ preset_version: 1, enabled: true, animated: true, speed: 4, thickness: 3 });
    expect(original.home.new_checkout.pix.show_seals).toBe(true);
    const saved = newCheckoutSchema.parse(
      JSON.parse(
        JSON.stringify({
          ...draft.home.new_checkout,
          header: { ...prepared.header, visual_finish: "standard", luminous_tint_logo: false, luminous_security_text_color: "#123456", gradient_line: { ...prepared.header?.gradient_line, enabled: false, animated: false, speed: 9 } },
          pix: {
            ...draft.home.new_checkout.pix,
            notice: "Minha mensagem",
            show_seals: true,
            notice_icon: false,
          },
        }),
      ),
    );
    const reloaded = prepareCheckoutEditorDraft({ id, home: { new_checkout: saved } });
    expect(reloaded.home.new_checkout.pix).toMatchObject({
      notice: "Minha mensagem",
      show_seals: true,
      notice_icon: false,
    });
    expect(prepareCheckoutEditorDraft(reloaded)).toBe(reloaded);
    expect(reloaded.home.new_checkout.header).toMatchObject({ visual_finish: "standard", luminous_tint_logo: false, luminous_security_text_color: "#123456" });
    expect(reloaded.home.new_checkout.header?.gradient_line).toMatchObject({ enabled: false, animated: false, speed: 9 });
  });

  it("never seeds Praxis presentation into another store", () => {
    const other = { id: "other", home: {} };
    expect(prepareCheckoutEditorDraft(other)).toBe(other);
  });

  it("supports existing object patches and composes functional edits against the latest state", () => {
    let home = { new_checkout: { pix: { notice: "Original", show_seals: false } } };
    home = applyHomeDraftPatch(home, {
      new_checkout: { pix: { notice: "Novo", show_seals: false } },
    }) as typeof home;
    home = applyHomeDraftPatch(home, (current) => ({
      new_checkout: {
        ...current.new_checkout,
        pix: { ...current.new_checkout?.pix, show_seals: true },
      },
    })) as typeof home;
    expect(home.new_checkout.pix).toEqual({ notice: "Novo", show_seals: true });
  });
});
