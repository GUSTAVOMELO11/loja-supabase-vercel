import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { PixTestAttempt, PixTestSettings } from "@/lib/payments/pix-test";

const mocks = vi.hoisted(() => ({
  load: vi.fn(),
  save: vi.fn(),
  create: vi.fn(),
  refresh: vi.fn(),
}));
vi.mock("@/lib/admin-pix-tests.functions", () => ({
  getAdminPixTestSettings: mocks.load,
  saveAdminPixTestProfile: mocks.save,
  createAdminPixTest: mocks.create,
  refreshAdminPixTest: mocks.refresh,
}));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
import { AdminPixTestDialog } from "./AdminPixTestDialog";
import { parsePixTestMoney } from "@/lib/payments/pix-test";

const storeId = "00000000-0000-4000-8000-000000000001";
const id = "00000000-0000-4000-8000-000000000002";
const savedAt = "2026-11-23T12:00:00.000Z";
const settings: PixTestSettings = {
  profile: {
    customer: {
      name: "Cliente Teste",
      email: "cliente@example.com",
      document: "52998224725",
      phone: "11999999999",
    },
    address: {
      street: "Rua de Teste",
      street_number: "10",
      complement: "",
      neighborhood: "Centro",
      city: "São Paulo",
      state: "SP",
      zip_code: "01001000",
      country: "BR",
    },
    amount_cents: 2000,
    shipping_cents: 500,
    updated_at: savedAt,
  },
  environment: "production",
  configuration_version: 1,
  attempts: [],
};
const generated = (): PixTestAttempt => ({
  id,
  provider: "invictuspay",
  environment: "production",
  configuration_version: 1,
  status: "generated",
  amount_cents: 2000,
  shipping_cents: 500,
  created_at: new Date().toISOString(),
  transaction_id: "tx-fixture",
  result: {
    copy_paste: "000201FIXTURE-NOT-A-REAL-PAYMENT",
    qr_code: "data:image/png;base64,AA==",
    expires_at: new Date(Date.now() + 1800000).toISOString(),
  },
});

function mount(store = storeId, provider: "invictuspay" | "freepay" = "invictuspay") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(
    <QueryClientProvider client={client}>
      <AdminPixTestDialog storeId={store} provider={provider} onClose={vi.fn()} />
    </QueryClientProvider>,
  );
}
beforeEach(() => {
  vi.clearAllMocks();
  mocks.load.mockResolvedValue(structuredClone(settings));
  mocks.save.mockResolvedValue({ updated_at: savedAt });
  mocks.create.mockImplementation(async () => generated());
  mocks.refresh.mockImplementation(async () => generated());
  vi.stubGlobal("crypto", { randomUUID: () => id });
});
afterEach(() => vi.unstubAllGlobals());

describe("Pix test dialog with simulated server functions", () => {
  it("opens the named gateway and saved profile without automatically generating a charge", async () => {
    mount();
    expect(await screen.findByLabelText("Nome completo")).toHaveValue("Cliente Teste");
    expect(screen.getByRole("heading", { name: "Testar Pix · InvictusPay" })).toBeInTheDocument();
    expect(mocks.load).toHaveBeenCalledExactlyOnceWith({
      data: { store_id: storeId, provider: "invictuspay" },
    });
    expect(mocks.create).not.toHaveBeenCalled();
    expect(mocks.save).not.toHaveBeenCalled();
    expect(screen.getByText(/Total do Pix de teste/)).toHaveTextContent(/20,00/);
    expect(screen.getByText("Produção · cobrança real de teste")).toBeInTheDocument();
  });
  it("starts without fictitious customer details and requires saved legitimate data", async () => {
    mocks.load.mockResolvedValue({ ...structuredClone(settings), profile: null });
    mount();
    expect(await screen.findByLabelText("Nome completo")).toHaveValue("");
    expect(screen.getByLabelText("CPF/CNPJ")).toHaveValue("");
    expect(screen.getByLabelText("Estado")).toHaveValue("");
    expect(screen.getByRole("button", { name: "Gerar Pix de teste" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Salvar dados do teste" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/nome completo/);
    expect(mocks.save).not.toHaveBeenCalled();
    expect(mocks.create).not.toHaveBeenCalled();
  });
  it("makes a single request on a double click and shows the returned QR and fixed deadline", async () => {
    let done: (value: PixTestAttempt) => void = () => {};
    mocks.create.mockImplementation(
      () =>
        new Promise((resolve) => {
          done = resolve;
        }),
    );
    mount();
    const button = await screen.findByRole("button", { name: "Gerar Pix de teste" });
    fireEvent.click(button);
    fireEvent.click(button);
    await waitFor(() => expect(mocks.create).toHaveBeenCalledTimes(1));
    expect(mocks.create).toHaveBeenCalledWith({
      data: {
        store_id: storeId,
        provider: "invictuspay",
        id,
        configuration_version: 1,
        profile_updated_at: savedAt,
      },
    });
    done(generated());
    expect(
      await screen.findByAltText("QR Code do Pix de teste da InvictusPay"),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Pix copia e cola do teste")).toHaveValue(
      "000201FIXTURE-NOT-A-REAL-PAYMENT",
    );
    expect(screen.getByText(/Tempo restante:/)).toHaveTextContent(/29:5\d|30:00/);
  });
  it("ignores the second click of a double click even when the first response is immediate", async () => {
    mount();
    fireEvent.click(await screen.findByRole("button", { name: "Gerar Pix de teste" }), {
      detail: 1,
    });
    await screen.findByAltText("QR Code do Pix de teste da InvictusPay");
    fireEvent.click(screen.getByRole("button", { name: "Gerar outro Pix de teste" }), {
      detail: 2,
    });
    expect(mocks.create).toHaveBeenCalledTimes(1);
  });
  it("a lost response keeps the same reference and offers a read instead of another generation", async () => {
    mocks.create.mockRejectedValue(new Error("Resposta interrompida"));
    mount();
    fireEvent.click(await screen.findByRole("button", { name: "Gerar Pix de teste" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Resposta interrompida");
    expect(screen.getByRole("button", { name: "Gerar outro Pix de teste" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Atualizar resultado" }));
    await waitFor(() =>
      expect(mocks.refresh).toHaveBeenCalledExactlyOnceWith({
        data: { store_id: storeId, provider: "invictuspay", id },
      }),
    );
    expect(mocks.create).toHaveBeenCalledTimes(1);
  });
  it("shows the gateway's specific rejection without inventing a CPF problem", async () => {
    mocks.create.mockResolvedValue({
      ...generated(),
      status: "refused",
      transaction_id: null,
      result: {
        diagnostic: { http_status: 400, fields: [], message: "Empresa sem adquirente habilitado" },
      },
    });
    mount();
    fireEvent.click(await screen.findByRole("button", { name: "Gerar Pix de teste" }));
    expect(await screen.findByText("Empresa sem adquirente habilitado")).toBeInTheDocument();
    expect(screen.getByText("Retorno do gateway · HTTP 400")).toBeInTheDocument();
    expect(screen.queryByText(/CPF.*inválido|problema no documento/)).not.toBeInTheDocument();
    expect(screen.queryByAltText(/QR Code do Pix/)).not.toBeInTheDocument();
  });
  it("saving edited values is required before another generation", async () => {
    mount();
    await screen.findByLabelText("Valor do produto (R$)");
    fireEvent.change(screen.getByLabelText("Valor do produto (R$)"), {
      target: { value: "30,50" },
    });
    expect(screen.getByRole("button", { name: "Gerar Pix de teste" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Salvar dados do teste" }));
    await waitFor(() => expect(mocks.save).toHaveBeenCalledTimes(1));
    expect(mocks.save.mock.calls[0]![0].data.profile).toMatchObject({
      amount_cents: 3550,
      shipping_cents: 500,
    });
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Gerar Pix de teste" })).toBeEnabled(),
    );
    expect(mocks.create).not.toHaveBeenCalled();
  });
  it("reopening a saved expired code never restarts the timer or creates a payment", async () => {
    const previous = generated();
    previous.result.expires_at = new Date(Date.now() - 1000).toISOString();
    mocks.load.mockResolvedValue({ ...structuredClone(settings), attempts: [previous] });
    mount();
    expect(await screen.findByText(/O prazo deste código terminou/)).toBeInTheDocument();
    expect(screen.queryByAltText(/QR Code do Pix/)).not.toBeInTheDocument();
    expect(mocks.create).not.toHaveBeenCalled();
  });
  it("keeps the explicit store/provider in every load", async () => {
    mount("00000000-0000-4000-8000-000000000099", "freepay");
    await screen.findByLabelText("Nome completo");
    expect(mocks.load).toHaveBeenCalledWith({
      data: { store_id: "00000000-0000-4000-8000-000000000099", provider: "freepay" },
    });
    expect(
      screen.getByRole("heading", { name: "Testar Pix · FreePay Brasil" }),
    ).toBeInTheDocument();
  });
  it.each([
    ["14,90", 1490],
    ["14.90", 1490],
    ["1.234,56", 123456],
    ["0,00", 0],
  ])("parses BRL input %s without changing the cents", (text, cents) => {
    expect(parsePixTestMoney(text as string)).toBe(cents);
  });
});
