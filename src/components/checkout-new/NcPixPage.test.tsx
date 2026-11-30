import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { toast } from "sonner";
import { resolveNewCheckout, type NewCheckoutConfig } from "@/lib/new-checkout";
import { PIX_BANK_NOTICE, prepareCheckoutPixStatus } from "@/lib/checkout-pix-status";
import { NcPixPage } from "./NcPixPage";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/components/checkout/PixQr", () => ({ PixQr: () => <div>QR da cobrança</div> }));
const code = "00020101021226820014br.gov.bcb.pix/CODIGO-INTEGRAL-DA-COBRANCA-REAL";
const writeText = vi.fn();
const base = {
  orderNumber: "PEDIDO-123",
  total: 131,
  code,
  qr: null,
  secondsLeft: 890,
  onNewPix: vi.fn(),
};
function show(config: NewCheckoutConfig = {}) {
  return render(<NcPixPage {...base} cfg={resolveNewCheckout(config)} />);
}
beforeEach(() => {
  vi.clearAllMocks();
  writeText.mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
});
afterEach(cleanup);

describe("Pix payment and optional details", () => {
  it("keeps every word, real amount, code and expiry while enabling the luminous finish", async () => {
    const cfg = resolveNewCheckout(prepareCheckoutPixStatus({ pix: { layout: "clean" } }, "eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8"));
    const { container, rerender } = render(<NcPixPage {...base} cfg={cfg} />);
    const text = container.textContent;
    const decorated = { ...cfg, pix: { ...cfg.pix, visual_finish: "luminous" as const } };
    rerender(<NcPixPage {...base} cfg={decorated} />);
    expect(container.querySelector('[data-nc="pix"]')).toHaveClass("nc-pix-luminous");
    expect(container.textContent).toBe(text);
    expect(screen.getAllByLabelText("Código Pix Copia e Cola")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Copiar código Pix" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledExactlyOnceWith(code));
    rerender(<NcPixPage {...base} secondsLeft={0} cfg={decorated} />);
    expect(screen.queryByLabelText("Código Pix Copia e Cola")).toBeNull();
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.getByRole("button", { name: "Gerar novo Pix" })).toBeInTheDocument();
  });
  it("places the rotating pending status between the single copy button and the editable notice without seals", async () => {
    const { container } = show(
      prepareCheckoutPixStatus({}, "eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8"),
    );
    const button = screen.getByRole("button", { name: "Copiar código Pix" });
    const status = screen.getByRole("status", { name: "Status do pagamento Pix" });
    const notice = screen.getByRole("note", { name: "Aviso do pagamento Pix" });
    expect(status).toHaveTextContent("Aguardando pagamento...");
    expect(status.querySelector(".nc-pix-pending-spinner")).toHaveAttribute("aria-hidden", "true");
    expect(notice).toHaveTextContent(PIX_BANK_NOTICE);
    expect(notice).toHaveClass("nc-pix-notice--icon");
    expect(button.compareDocumentPosition(status) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(status.compareDocumentPosition(notice) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(container.querySelector(".nc-pix-seals")).toBeNull();
    expect(screen.queryByText("Após pagar, aguarde a confirmação nesta página.")).toBeNull();
    fireEvent.click(button);
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(code));
    expect(status).toBeInTheDocument();
  });

  it("renders merchant wording literally and lets the merchant hide the pending indicator and notice independently", () => {
    const cfg = resolveNewCheckout({
      pix: {
        show_pending: true,
        pending_text: "Confirmando com o banco...",
        pending_color: "#112233",
        show_notice: true,
        notice: "Texto próprio <b>literal</b>",
        notice_icon: false,
      },
    });
    const { rerender } = render(<NcPixPage {...base} cfg={cfg} />);
    expect(screen.getByRole("status")).toHaveTextContent("Confirmando com o banco...");
    expect(screen.getByRole("status")).toHaveStyle({ color: "#112233" });
    expect(screen.getByRole("note")).toHaveTextContent("Texto próprio <b>literal</b>");
    expect(screen.getByRole("note").querySelector("b, svg")).toBeNull();
    rerender(<NcPixPage {...base} cfg={{ ...cfg, pix: { ...cfg.pix, show_pending: false } }} />);
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.getByRole("note")).toBeInTheDocument();
    rerender(<NcPixPage {...base} cfg={{ ...cfg, pix: { ...cfg.pix, show_notice: false } }} />);
    expect(screen.getByRole("status")).toBeInTheDocument();
    expect(screen.queryByRole("note")).toBeNull();
  });

  it.each(["pago", "aprovado", "cancelado", "expirado"])(
    "removes the pending status and copy action when the actual status is %s",
    (paymentStatus) => {
      render(
        <NcPixPage
          {...base}
          cfg={resolveNewCheckout({
            pix: { show_pending: true, show_notice: true, notice: "Aviso" },
          })}
          paymentStatus={paymentStatus}
        />,
      );
      expect(screen.queryByRole("status")).toBeNull();
      expect(screen.queryByRole("button", { name: "Copiar código Pix" })).toBeNull();
      expect(screen.queryByRole("note")).toBeNull();
      expect(screen.queryByText("14:50")).toBeNull();
      if (paymentStatus === "pago" || paymentStatus === "aprovado")
        expect(screen.getByRole("heading", { name: "Pagamento confirmado." })).toBeInTheDocument();
    },
  );

  it.each([0, -3])(
    "does not show a waiting status after the real Pix expiry (%s seconds)",
    (secondsLeft) => {
      render(
        <NcPixPage
          {...base}
          secondsLeft={secondsLeft}
          cfg={resolveNewCheckout({ pix: { show_pending: true } })}
        />,
      );
      expect(screen.queryByRole("status")).toBeNull();
      expect(screen.getByRole("button", { name: "Gerar novo Pix" })).toBeInTheDocument();
    },
  );

  it("does not show a waiting status or merchant notice without a copyable code", () => {
    render(
      <NcPixPage
        {...base}
        code={null}
        cfg={resolveNewCheckout({
          pix: { show_pending: true, show_notice: true, notice: "Aviso" },
        })}
      />,
    );
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.queryByRole("note")).toBeNull();
  });

  it("shows the real value, reference and time with one complete code and one copy action", async () => {
    show({
      pix: {
        layout: "clean",
        show_notice: true,
        notice: "Favorecido: **Empresa da cobrança**.",
        show_seals: true,
      },
    });
    expect(screen.getByText("PEDIDO-123")).toBeInTheDocument();
    expect(screen.getByText(/R\$\s*131,00/)).toBeInTheDocument();
    expect(screen.getByText("14:50")).toBeInTheDocument();
    expect(screen.getAllByText(code)).toHaveLength(1);
    const button = screen.getByRole("button", { name: "Copiar código Pix" });
    const notice = screen.getByRole("note", { name: "Aviso do pagamento Pix" });
    expect(notice.querySelector("strong")).toHaveTextContent("Empresa da cobrança");
    expect(button.compareDocumentPosition(notice) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const how = screen.getByRole("heading", { name: "Como pagar?" }).parentElement!;
    expect(within(how).queryByRole("button")).toBeNull();
    fireEvent.click(button);
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(code));
    expect(await screen.findByRole("button", { name: "Código copiado!" })).toBeInTheDocument();
    expect(toast.success).toHaveBeenCalledTimes(1);
  });

  it("keeps the complete code available for manual selection when clipboard permission fails", async () => {
    writeText.mockRejectedValue(new Error("denied"));
    show();
    fireEvent.click(screen.getByRole("button", { name: "Copiar código Pix" }));
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(screen.getByLabelText("Código Pix Copia e Cola")).toHaveTextContent(code);
    expect(screen.getByRole("button", { name: "Copiar código Pix" })).toBeInTheDocument();
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("lets the merchant enable or hide each part independently without empty bands or foreign branding", () => {
    const first = show({
      pix: {
        show_notice: false,
        notice: "Oculto",
        show_seals: true,
        payment_seal_visible: false,
        brand_seal_logo: "/marca.webp",
        brand_seal_title: "Marca da loja",
        connection_seal_visible: false,
      },
    });
    expect(screen.queryByRole("note")).toBeNull();
    const seals = screen.getByRole("list", { name: "Selos do pagamento Pix" });
    expect(within(seals).getAllByRole("listitem")).toHaveLength(1);
    expect(screen.getByRole("img", { name: "Marca da loja" })).toHaveAttribute(
      "src",
      "/marca.webp",
    );
    expect(screen.queryByText(/Yever|100%|blindado/i)).toBeNull();
    first.unmount();
    const second = show({
      pix: {
        show_notice: true,
        notice: "  ",
        show_seals: true,
        payment_seal_visible: false,
        brand_seal_visible: false,
        connection_seal_visible: false,
      },
    });
    expect(second.container.querySelector(".nc-pix-details")).toBeNull();
    second.unmount();
    show({ pix: { show_notice: true, notice: "Após pagar, aguarde aqui.", show_seals: false } });
    expect(screen.getByRole("note")).toHaveTextContent("Após pagar, aguarde aqui.");
    expect(screen.queryByRole("list", { name: "Selos do pagamento Pix" })).toBeNull();
  });

  it("expires the actual payment even when the independent promotional timer repeats", () => {
    const cfg = resolveNewCheckout({
      notice: { timer_enabled: true, timer_repeat: true },
      pix: { show_notice: true, notice: "Aviso", show_seals: true },
    });
    const { rerender } = render(<NcPixPage {...base} cfg={cfg} />);
    rerender(<NcPixPage {...base} secondsLeft={-3} cfg={cfg} />);
    expect(screen.getByText("00:00")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "O prazo deste Pix terminou." }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Copiar código Pix" })).toBeNull();
    expect(screen.queryByLabelText("Código Pix Copia e Cola")).toBeNull();
    expect(screen.queryByRole("note")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Gerar novo Pix" }));
    expect(base.onNewPix).toHaveBeenCalledTimes(1);
    expect(writeText).not.toHaveBeenCalled();
  });
});
