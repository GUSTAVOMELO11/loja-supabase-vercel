import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { NewCheckoutProperties } from "./NewCheckoutProperties";
import type { HomeSettings } from "@/lib/product-types";
import { applyHomeDraftPatch, prepareCheckoutEditorDraft } from "@/lib/checkout-editor-draft";
import { newCheckoutSchema } from "@/lib/new-checkout";

vi.mock("./StoreCouponsManager", () => ({ StoreCouponsManager: () => null }));
beforeEach(() =>
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  ),
);
afterEach(() => vi.unstubAllGlobals());
const home: HomeSettings = {
  new_checkout: {
    header_notice_version: 1,
    notice: {
      visible: true,
      timer_enabled: true,
      timer_minutes: 19,
      expired_text: "Continue sua compra com segurança.",
    },
  },
};

describe("edição da contagem contínua do checkout", () => {
  it("disables the clock, uses the whole bar and keeps text, duration and other checkout settings", () => {
    const setHome = vi.fn();
    const original: HomeSettings = { ...home, new_checkout: { ...home.new_checkout, header: { logo_url: '/praxis.webp' }, notice: { ...home.new_checkout?.notice, text: 'Minha mensagem\nEm duas linhas', font_size: 13, timer_id: 'campanha-original' } } };
    const props = { sectionId: 'nc-notice', home: original, setHome, storeId: 'store', products: [], uploadImage: async () => undefined };
    const { rerender } = render(<NewCheckoutProperties {...props} />);
    fireEvent.click(screen.getByRole('switch', { name: 'Ativar contador regressivo' }));
    let edited = applyHomeDraftPatch(original, setHome.mock.calls[0]![0]);
    rerender(<NewCheckoutProperties {...props} home={edited} />);
    fireEvent.click(screen.getByRole('switch', { name: 'Usar toda a largura da barra' }));
    edited = applyHomeDraftPatch(edited, setHome.mock.calls[1]![0]);
    const saved = newCheckoutSchema.parse(edited.new_checkout);
    expect(saved.notice).toMatchObject({ timer_enabled: false, full_width: true, text: 'Minha mensagem\nEm duas linhas', timer_minutes: 19, timer_id: 'campanha-original', font_size: 13 });
    expect(saved.header?.logo_url).toBe('/praxis.webp');
    expect(original.new_checkout?.notice?.timer_enabled).toBe(true);
    expect(screen.queryByText('Criar nova contagem')).toBeNull();
  });
  it("saves the lock icon and multiline seal in the existing draft/publication configuration", () => {
    const setHome = vi.fn();
    const props = { sectionId: 'nc-header', home, setHome, storeId: 'store', products: [], uploadImage: async () => undefined };
    const { rerender } = render(<NewCheckoutProperties {...props} />);
    fireEvent.change(screen.getByLabelText('Ícone do selo'), { target: { value: 'lock' } });
    let edited = applyHomeDraftPatch(home, setHome.mock.calls[0]![0]);
    rerender(<NewCheckoutProperties {...props} home={edited} />);
    fireEvent.change(screen.getByLabelText('Texto do selo'), { target: { value: 'PAGAMENTO\n100% SEGURO' } });
    edited = applyHomeDraftPatch(edited, setHome.mock.calls[1]![0]);
    expect(newCheckoutSchema.parse(edited.new_checkout).header).toMatchObject({ security_icon: 'lock', security_text: 'PAGAMENTO\n100% SEGURO' });
    expect(edited.new_checkout?.notice).toEqual(home.new_checkout?.notice);
  });
  it("hides the old closing message and persists an explicit opt-out in the normal theme draft", () => {
    const setHome = vi.fn();
    const props = {
      sectionId: "nc-notice",
      home: prepareCheckoutEditorDraft({ id: "eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8", home }).home!,
      setHome,
      storeId: "eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8",
      products: [],
      uploadImage: async () => undefined,
    };
    const { rerender } = render(<NewCheckoutProperties {...props} />);
    expect(screen.getByRole("switch", { name: "Reiniciar contador ao terminar" })).toBeChecked();
    expect(screen.queryByLabelText("Mensagem ao terminar o tempo")).toBeNull();
    fireEvent.click(screen.getByRole("switch", { name: "Reiniciar contador ao terminar" }));
    const updated = applyHomeDraftPatch(props.home, setHome.mock.calls[0]![0]);
    expect(updated.new_checkout?.notice).toMatchObject({
      timer_repeat: false,
      timer_minutes: 19,
      expired_text: "Continue sua compra com segurança.",
    });
    rerender(<NewCheckoutProperties {...props} home={updated} />);
    expect(screen.getByLabelText("Mensagem ao terminar o tempo")).toHaveValue(
      "Continue sua compra com segurança.",
    );
  });
  it("keeps other stores’ existing expiry message until repeat is chosen", () => {
    render(
      <NewCheckoutProperties
        sectionId="nc-notice"
        home={home}
        setHome={vi.fn()}
        storeId="another-store"
        products={[]}
        uploadImage={async () => undefined}
      />,
    );
    expect(
      screen.getByRole("switch", { name: "Reiniciar contador ao terminar" }),
    ).not.toBeChecked();
    expect(screen.getByLabelText("Mensagem ao terminar o tempo")).toBeInTheDocument();
  });
});
