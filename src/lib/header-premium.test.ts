import { describe, expect, it } from "vitest";
import { premiumHeaderConfig, premiumHeaderSchema } from "./header-premium";

describe("third header configuration", () => {
  it("upgrades only the approved store's desktop and preserves explicit choices", () => {
    const id = "eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8";
    expect(premiumHeaderConfig({}, id).desktop_layout).toBe("reference");
    expect(premiumHeaderConfig({}, id).surface).toBe("luminous");
    expect(premiumHeaderConfig({}, "another-store").surface).toBe("classic");
    expect(premiumHeaderConfig({ premium: { surface: "classic" } }, id).surface).toBe("classic");
    expect(premiumHeaderSchema.parse({ surface: "glass" }).surface).toBe("glass");
    expect(premiumHeaderSchema.parse({ surface: "luminous", luminous_tint_logo: false }).luminous_tint_logo).toBe(false);
    expect(premiumHeaderConfig({}, "another-store").desktop_layout).toBe("stacked");
    expect(premiumHeaderConfig({ premium: { desktop_layout: "stacked" } }, id).desktop_layout).toBe(
      "stacked",
    );
    expect(premiumHeaderSchema.parse({ desktop_layout: "reference" }).desktop_layout).toBe(
      "reference",
    );
  });
  it("does not inherit or mutate colors and controls from previous layouts", () => {
    const previous = {
      model: "ourplace" as const,
      header_bg: "#faf9f6",
      icon_color: "#34312e",
      show_search: false,
    };
    expect(premiumHeaderConfig(previous as unknown as Parameters<typeof premiumHeaderConfig>[0]).show_search).toBe(true);
    expect(premiumHeaderConfig(previous as unknown as Parameters<typeof premiumHeaderConfig>[0]).background).toBe("var(--header-premium-background)");
    expect(previous).toEqual({
      model: "ourplace",
      header_bg: "#faf9f6",
      icon_color: "#34312e",
      show_search: false,
    });
  });
  it("preserves independent visibility choices and the cart highlight", () => {
    const cfg = premiumHeaderConfig({
      premium: { show_account: false, show_cart: false, show_search: false, cart_highlight: false },
    });
    expect([cfg.show_account, cfg.show_cart, cfg.show_search, cfg.cart_highlight]).toEqual([
      false,
      false,
      false,
      false,
    ]);
  });
  it("shows tracking by default and hides tracking/profile independently", () => {
    expect(premiumHeaderConfig({ premium: {} }).show_tracking).toBe(true);
    const cfg = premiumHeaderConfig({ premium: { show_tracking: true, show_account: false } });
    expect([cfg.show_tracking, cfg.show_account, cfg.show_cart]).toEqual([true, false, true]);
  });
  it("cart icon color follows the header icon color unless set on its own", () => {
    expect(premiumHeaderConfig({ premium: { icon_color: "#eeeeee" } }).cart_color).toBe("#eeeeee");
    expect(
      premiumHeaderConfig({ premium: { icon_color: "#eeeeee", cart_color: "#ffac27" } }).cart_color,
    ).toBe("#ffac27");
  });
  it("accepts an existing library icon for any store and no icon", () => {
    expect(
      premiumHeaderSchema.parse({ search_leading_icon: "washing-machine" }).search_leading_icon,
    ).toBe("washing-machine");
    expect(
      premiumHeaderConfig({ premium: { search_leading_icon: "none" } }).search_leading_icon,
    ).toBe("none");
  });
});
