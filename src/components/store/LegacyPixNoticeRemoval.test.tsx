import type { ComponentType, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient } from "@tanstack/react-query";
import { NcPixPage } from "@/components/checkout-new/NcPixPage";
import { resolveNewCheckout } from "@/lib/new-checkout";

const api = vi.hoisted(() => ({
  view: null as ReactNode,
  client: null as unknown,
  readOrders: vi.fn(),
  track: vi.fn(),
  copy: vi.fn(),
}));
vi.mock("@tanstack/react-router", () => ({
  createRootRouteWithContext: () => (options: unknown) => ({
    options,
    useRouteContext: () => ({ queryClient: api.client }),
  }),
  Outlet: () => api.view,
  Link: ({ children }: { children: ReactNode }) => <a>{children}</a>,
  useRouter: () => ({ invalidate: vi.fn() }),
  HeadContent: () => null,
  Scripts: () => null,
}));
vi.mock("@/lib/utm-tracking", () => ({ useCaptureTracking: () => undefined }));
vi.mock("@/components/ui/sonner", () => ({ Toaster: () => null }));
vi.mock("@/lib/pix-recovery.functions", () => ({
  getPixOrders: api.readOrders,
  trackPixRecoveryEvent: api.track,
}));
vi.mock("@/components/checkout/PixQr", () => ({ PixQr: () => null }));

import { Route } from "@/routes/__root";
const Root = Route.options.component as ComponentType;

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  api.client = new QueryClient();
  localStorage.setItem(
    "loja:pix-orders",
    JSON.stringify([
      {
        token: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
        store_id: "store",
        at: Date.now(),
      },
    ]),
  );
  sessionStorage.setItem("loja:active-store", "store");
  api.copy.mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText: api.copy },
  });
});

describe("site sem o aviso antigo de Pix pendente", () => {
  it("shows the Pix page, its real amount, expiry and copy action without a floating notice or recovery polling", async () => {
    api.view = (
      <NcPixPage
        cfg={resolveNewCheckout({ pix: { show_how: false } })}
        orderNumber="PEDIDO-TESTE"
        total={131}
        code="PIX-DE-TESTE"
        qr={null}
        secondsLeft={890}
        onNewPix={vi.fn()}
      />
    );
    render(<Root />);
    expect(screen.queryByText("Você possui um pagamento PIX pendente")).toBeNull();
    expect(screen.queryByRole("button", { name: "Abrir chat" })).toBeNull();
    expect(screen.getByText("14:50")).toBeVisible();
    expect(screen.getByText(/131,00/)).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: /COPIAR CÓDIGO PIX/i }));
    await waitFor(() => expect(api.copy).toHaveBeenCalledWith("PIX-DE-TESTE"));
    expect(api.readOrders).not.toHaveBeenCalled();
    expect(api.track).not.toHaveBeenCalled();
  });
  it("does not reintroduce the notice on the storefront or after a remembered order changes", () => {
    api.view = <h1>Vitrine da loja</h1>;
    const view = render(<Root />);
    window.dispatchEvent(new Event("loja:pix-orders-change"));
    view.rerender(<Root />);
    expect(screen.getByText("Vitrine da loja")).toBeVisible();
    expect(screen.queryByText("Você possui um pagamento PIX pendente")).toBeNull();
    expect(api.readOrders).not.toHaveBeenCalled();
    expect(api.track).not.toHaveBeenCalled();
    expect(JSON.parse(localStorage.getItem("loja:pix-orders")!)).toHaveLength(1);
  });
});
