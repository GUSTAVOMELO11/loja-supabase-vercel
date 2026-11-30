import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { newCheckoutSchema, resolveNewCheckout } from "@/lib/new-checkout";
import { NcHeader } from "./NcHeader";
import { NcNotice } from "./NcNotice";
import { prepareCheckoutHeader } from "@/lib/checkout-header-finish";
afterEach(cleanup);
describe("checkout header seal and notice", () => {
  it("renders the optional payment lock with two separate lines and preserves the logo", () => {
    const raw = newCheckoutSchema.parse({ header: { security_visible: true, security_icon: "lock", security_text: "PAGAMENTO\n100% SEGURO", height: 76 } });
    const { container } = render(<NcHeader cfg={resolveNewCheckout(raw)} logo="/praxis.webp" name="Praxis" />);
    expect(screen.getByRole("img", { name: "Praxis" })).toHaveAttribute("src", "/praxis.webp");
    expect(screen.getByText("PAGAMENTO").tagName).toBe("STRONG");
    expect(screen.getByText("100% SEGURO")).toBeVisible();
    expect(container.querySelector(".nc-header-seal-lock svg")).toHaveClass("lucide-lock-keyhole");
    expect(resolveNewCheckout({}).header.security_icon).toBe("shield");
  });
  it("adds only the configured seal beside the existing logo and honours both visibility switches", () => {
    const cfg = resolveNewCheckout({
      header: {
        bg: "#ffffff",
        security_visible: true,
        security_text: "Compra segura",
        security_icon_color: "#62626b",
      },
    });
    const { container, rerender } = render(
      <NcHeader cfg={cfg} logo="/logo-preta.webp" name="Praxis" />,
    );
    expect(screen.getByRole("img", { name: "Praxis" })).toHaveAttribute("src", "/logo-preta.webp");
    expect(screen.getByText("Compra segura")).toBeVisible();
    expect(container.querySelector("header")).toHaveStyle({ background: "#ffffff" });
    cfg.header.security_visible = false;
    rerender(<NcHeader cfg={cfg} logo="/logo-preta.webp" name="Praxis" />);
    expect(screen.queryByText("Compra segura")).toBeNull();
    expect(screen.getByRole("img")).toBeVisible();
    cfg.header.visible = false;
    rerender(<NcHeader cfg={cfg} logo="/logo-preta.webp" name="Praxis" />);
    expect(container).toBeEmptyDOMElement();
  });
  it("uses the approved brown finish without replacing the logo, seal copy or header dimensions", () => {
    const raw = { header: { bg: "#b35309", security_visible: true, security_text: "PAGAMENTO\n100% SEGURO", security_text_color: "#ffffff", security_icon: "lock" as const, logo_width_mobile: 111 } };
    const prepared = newCheckoutSchema.parse(prepareCheckoutHeader(raw, "eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8"));
    const cfg = resolveNewCheckout(prepared);
    const { container, rerender } = render(<NcHeader cfg={cfg} logo="/vivellar.png" name="Vivellar" storeId="eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8" />);
    expect(container.querySelector("header")).toHaveAttribute("data-header-surface", "glass");
    expect(container.querySelector("header")).toHaveAttribute("data-store-id", "eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8");
    expect(container.querySelector(".premium-header-shine")).toBeNull();
    expect(container.querySelector(".nc-header-seal")).toHaveStyle({ color: "#ffffff" });
    expect(screen.getByRole("img")).toHaveAttribute("src", "/vivellar.png");
    expect(screen.getByText("100% SEGURO")).toBeVisible();
    expect(cfg.header.logo_width_mobile).toBe(111);
    expect(raw.header.security_text_color).toBe("#ffffff");
    const classic = resolveNewCheckout(prepareCheckoutHeader({ ...prepared, header: { ...prepared.header, visual_finish: "standard" } }, "eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8"));
    rerender(<NcHeader cfg={classic} logo="/vivellar.png" name="Vivellar" />);
    expect(container.querySelector(".premium-header-shine")).toBeNull();
    expect(container.querySelector(".nc-header-seal")).toHaveStyle({ color: "#ffffff" });
    expect(prepareCheckoutHeader(raw, "other-store")).toBe(raw);
  });
  it("shows the editable notice alone or with the optional clock", () => {
    const cfg = resolveNewCheckout({
      notice: { visible: true, text: "Mensagem personalizada", timer_enabled: false },
    });
    const { rerender } = render(<NcNotice cfg={cfg} storeId="store" preview />);
    expect(screen.getByText("Mensagem personalizada")).toBeVisible();
    expect(screen.queryByRole("timer")).toBeNull();
    cfg.notice.timer_enabled = true;
    cfg.notice.timer_minutes = 9;
    rerender(<NcNotice cfg={cfg} storeId="store" preview />);
    expect(screen.getByRole("timer")).toHaveAccessibleName(
      "Tempo restante: 9 minutos e 0 segundos",
    );
    cfg.notice.visible = false;
    rerender(<NcNotice cfg={cfg} storeId="store" preview />);
    expect(screen.queryByText("Mensagem personalizada")).toBeNull();
  });
});
