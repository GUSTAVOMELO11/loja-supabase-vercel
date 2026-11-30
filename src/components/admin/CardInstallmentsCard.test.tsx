import { beforeAll, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import type { StoreDraft } from "./StorePageManager";
import { CardInstallmentsCard } from "./CardInstallmentsCard";
import { installmentPlan, resolvePaymentMethods } from "@/lib/payment-methods";
import { withPaymentConditions } from "@/lib/store-discounts";

vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/store.functions", () => ({ getProductBySlug: vi.fn() }));
vi.mock("@tanstack/react-query", () => ({ useQuery: () => ({ data: { price: 146 }, isLoading: false }) }));
beforeAll(() => { HTMLElement.prototype.scrollIntoView = vi.fn(); });

describe("Condições de pagamento desde 1x", () => {
  it("exige uma taxa, salva apenas o rascunho e usa o mesmo valor cobrado pelo plano", () => {
    const onSave = vi.fn();
    const card = { enabled: true, max: 2, free: 1, rate_mode: "monthly" as const, rates: [null, 7.7, ...Array(10).fill(null)] };
    const draft = { home: { discounts: { card_installments: card } }, checkout: { payment_methods: { card: { enabled: true, provider: "wappi" } } } } as unknown as StoreDraft;
    render(<CardInstallmentsCard draft={draft} published={draft} products={[]} onSave={onSave} />);
    expect(screen.queryByLabelText("Taxa de juros em 1x")).not.toBeInTheDocument();
    const choose = () => { fireEvent.keyDown(screen.getByRole("combobox", { name: "Parcelamento sem juros até" }), { key: "ArrowDown" }); };
    choose();
    fireEvent.click(screen.getByRole("option", { name: "Nenhuma" }));
    expect(screen.getByRole("button", { name: "Salvar parcelamento" })).toBeDisabled();
    expect(screen.getByText("Informe a taxa de 1x para ativar.")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Taxa de juros em 1x"), { target: { value: "5,00" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar parcelamento" }));
    expect(onSave).toHaveBeenCalledOnce();
    const saved = onSave.mock.calls[0]![0];
    expect(saved.card_installments).toMatchObject({ free: 0, rates: [5, 7.7, ...Array(10).fill(null)] });
    expect(installmentPlan(14600, withPaymentConditions(resolvePaymentMethods(draft.checkout?.payment_methods), { discounts: saved }, {}))[0]?.totalCents).toBe(15330);
    expect(draft.home?.discounts?.card_installments?.free).toBe(1);
  });
});
