import { act, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useUtmifyScripts } from "./utm-tracking";

const config = vi.hoisted(() => vi.fn());
vi.mock("./public-tracking.functions", () => ({ getStoreUtmifyScripts: config }));
vi.mock("@tanstack/react-router", () => ({ useLocation: ({ select }: any) => select({ href: window.location.href }) }));

function Hooks({ storeId }: { storeId: string }) { useUtmifyScripts(storeId); useUtmifyScripts(storeId); return null; }

describe("dois pixels no mesmo documento e na navegação interna", () => {
  it("notifica as duas cópias no checkout sem reinjetar scripts nem duplicar a leitura", async () => {
    vi.useFakeTimers();
    const primary = "primary-test", extra = "extra-test";
    config.mockResolvedValue({ pixel_id: primary, pixel_script_src: "https://cdn.utmify.com.br/scripts/pixel/pixel.js", extra_pixels: [{ pixel_id: extra, script_src: "https://cdn.utmify.com.br/scripts/pixel/pixel.js" }] });
    const events: string[] = [];
    const tracker = (id: string) => {
      let page = window.location.href;
      return { onDuplicateLoad: () => { if (page !== window.location.href) { page = window.location.href; events.push(id); } } };
    };
    const w = window as any;
    const descriptor = Object.getOwnPropertyDescriptor(window, "pixelId");
    const storage = { get: Storage.prototype.getItem, set: Storage.prototype.setItem, remove: Storage.prototype.removeItem };
    let view: ReturnType<typeof render> | undefined;
    try {
      window.history.replaceState({}, "", "/produto/teste");
      await act(async () => { view = render(<Hooks storeId="store-navigation-test" />); });
      const first = document.querySelector(`script[data-utmify-pixel="${primary}"]`)!;
      expect(first).toBeTruthy();
      w.__utmifyTrackers = { Meta: tracker(primary) };
      await act(async () => { first.dispatchEvent(new Event("load")); vi.advanceTimersByTime(1500); });
      const second = document.querySelector(`script[data-utmify-pixel="${extra}"]`)!;
      expect(second).toBeTruthy();
      w.__utmifyTrackers.Meta = tracker(extra);
      await act(async () => { second.dispatchEvent(new Event("load")); vi.advanceTimersByTime(0); });
      window.history.pushState({}, "", "/checkout-v1");
      await act(async () => { view!.rerender(<Hooks storeId="store-navigation-test" />); });
      expect(events).toEqual([primary, extra]);
      expect(config).toHaveBeenCalledTimes(1);
      expect(document.querySelectorAll("script[data-utmify-pixel]")).toHaveLength(2);
      await act(async () => { view!.rerender(<Hooks storeId="store-navigation-test" />); });
      expect(events).toEqual([primary, extra]);
    } finally {
      view?.unmount();
      document.querySelectorAll("script[data-utmify-pixel]").forEach(s => s.remove());
      Object.assign(Storage.prototype, { getItem: storage.get, setItem: storage.set, removeItem: storage.remove });
      if (descriptor) Object.defineProperty(window, "pixelId", descriptor); else delete w.pixelId;
      delete w.__utmifyTrackers;
      vi.useRealTimers();
    }
  });
  it("repete uma leitura de configuração que falhou na próxima página", async () => {
    config.mockClear(); config.mockRejectedValueOnce(new Error("Falha de rede")).mockResolvedValueOnce(null);
    let view: ReturnType<typeof render>;
    await act(async () => { view = render(<Hooks storeId="store-network-test" />); });
    window.history.pushState({}, "", "/produto/outra-pagina");
    await act(async () => { view!.rerender(<Hooks storeId="store-network-test" />); });
    expect(config).toHaveBeenCalledTimes(2);
    view!.unmount();
  });
});
