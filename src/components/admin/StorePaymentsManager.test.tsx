import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
const mocks = vi.hoisted(() => ({ load: vi.fn(), save: vi.fn(), test: vi.fn(), activate: vi.fn(), toggle: vi.fn(), refetch: vi.fn() }));
vi.mock("@/lib/store-payments.functions", () => ({ getStorePaymentSettings: mocks.load, saveStorePaymentSettings: mocks.save, testStoreGateway: mocks.test, activateStoreGateway: mocks.activate, setStorePaymentsEnabled: mocks.toggle }));
vi.mock("./AdminPixTestDialog", () => ({ AdminPixTestDialog: () => null }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@tanstack/react-query", () => ({ useQuery: () => ({ data: { provider: "freepay", enabled: true, card_provider: "wappi", card_enabled: true, history: [], gateways: [] }, isLoading: false, error: null, refetch: mocks.refetch }) }));
import { StorePaymentsManager } from "./StorePaymentsManager";
beforeEach(() => { vi.clearAllMocks(); mocks.save.mockResolvedValue({ ok: true }); });
describe("CrazyPay no gerenciador central (configurações simuladas)", () => {
  it("LunarPay conecta somente por ação manual e não salva ao abrir", () => {
    render(<StorePaymentsManager storeId="store-fixture" central />);
    fireEvent.click(within(screen.getByRole("article", { name: "LunarPay pix" })).getByRole("button", { name: "Conectar" }));
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(mocks.save).not.toHaveBeenCalled(); expect(mocks.test).not.toHaveBeenCalled(); expect(mocks.activate).not.toHaveBeenCalled(); expect(mocks.toggle).not.toHaveBeenCalled();
  });
  it("Salvar LunarPay envia só api_key à loja indicada sem ativar", async () => {
    render(<StorePaymentsManager storeId="store-fixture" central />);
    fireEvent.click(within(screen.getByRole("article", { name: "LunarPay pix" })).getByRole("button", { name: "Conectar" }));
    fireEvent.change(screen.getByLabelText("Chave de API *"), { target: { value: "private-fixture" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar credenciais" }));
    await waitFor(() => expect(mocks.save).toHaveBeenCalledExactlyOnceWith({ data: { store_id: "store-fixture", provider: "lunarpay", environment: "sandbox", public_data: {}, secret_data: { api_key: "private-fixture" } } }));
    expect(mocks.activate).not.toHaveBeenCalled(); expect(mocks.test).not.toHaveBeenCalled(); expect(mocks.toggle).not.toHaveBeenCalled();
  });
  it("Celestefy abre sem salvar, testar ou ativar, separada de VenusPay", () => {
    render(<StorePaymentsManager storeId="store-fixture" central />);
    fireEvent.click(within(screen.getByRole("article", { name: "Celestefy pix" })).getByRole("button", { name: "Conectar" }));
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(mocks.save).not.toHaveBeenCalled(); expect(mocks.test).not.toHaveBeenCalled(); expect(mocks.activate).not.toHaveBeenCalled(); expect(mocks.toggle).not.toHaveBeenCalled();
  });
  it("Salvar Celestefy envia apenas sua chave para a loja sem ativação automática", async () => {
    render(<StorePaymentsManager storeId="store-fixture" central />);
    fireEvent.click(within(screen.getByRole("article", { name: "Celestefy pix" })).getByRole("button", { name: "Conectar" }));
    fireEvent.change(screen.getByLabelText(/Chave secreta da API/), { target: { value: "sk_live_fixture" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar credenciais" }));
    await waitFor(() => expect(mocks.save).toHaveBeenCalledExactlyOnceWith({ data: { store_id: "store-fixture", provider: "celestefy", environment: "sandbox", public_data: {}, secret_data: { api_key: "sk_live_fixture" } } }));
    expect(mocks.activate).not.toHaveBeenCalled(); expect(mocks.test).not.toHaveBeenCalled(); expect(mocks.toggle).not.toHaveBeenCalled();
  });
  it("abrir e fechar Conectar não salva, testa, seleciona ou ativa", () => {
    render(<StorePaymentsManager storeId="store-fixture" central />);
    const card = screen.getByRole("article", { name: "CrazyPay pix" });
    fireEvent.click(within(card).getByRole("button", { name: "Conectar" }));
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(mocks.save).not.toHaveBeenCalled(); expect(mocks.test).not.toHaveBeenCalled(); expect(mocks.activate).not.toHaveBeenCalled(); expect(mocks.toggle).not.toHaveBeenCalled();
  });
  it("somente Salvar envia duas chaves privadas para a loja indicada sem ativação automática", async () => {
    render(<StorePaymentsManager storeId="store-fixture" central />);
    fireEvent.click(within(screen.getByRole("article", { name: "CrazyPay pix" })).getByRole("button", { name: "Conectar" }));
    fireEvent.change(screen.getByLabelText("public_key *"), { target: { value: "fixture-public" } });
    fireEvent.change(screen.getByLabelText("secret_key *"), { target: { value: "fixture-secret" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar credenciais" }));
    await waitFor(() => expect(mocks.save).toHaveBeenCalledExactlyOnceWith({ data: { store_id: "store-fixture", provider: "crazypay", environment: "sandbox", public_data: {}, secret_data: { public_key: "fixture-public", secret_key: "fixture-secret" } } }));
    expect(mocks.activate).not.toHaveBeenCalled(); expect(mocks.test).not.toHaveBeenCalled(); expect(mocks.toggle).not.toHaveBeenCalled();
  });
});
