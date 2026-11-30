import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import { noticeCountdownKey } from "@/lib/checkout-notice";
import { resolveNewCheckout } from "@/lib/new-checkout";
import { NcNotice } from "./NcNotice";

const cfg = resolveNewCheckout({
  notice: {
    visible: true,
    timer_enabled: true,
    timer_repeat: true,
    timer_minutes: 19,
    text: "OFERTA POR TEMPO LIMITADO!",
    expired_text: "Mensagem antiga",
  },
});
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-11-18T18:00:00Z"));
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("contador contínuo da barra do checkout", () => {
  it("keeps both the clock and original copy visible through repeated cycles", () => {
    render(<NcNotice cfg={cfg} storeId="store" />);
    expect(screen.getByRole("timer")).toHaveTextContent("19:00");
    act(() => vi.advanceTimersByTime(19 * 60_000));
    expect(screen.getByRole("timer")).toHaveTextContent("19:00");
    expect(screen.getByText("OFERTA POR TEMPO LIMITADO!")).toBeVisible();
    expect(screen.queryByText("Mensagem antiga")).toBeNull();
    act(() => vi.advanceTimersByTime(2000));
    expect(screen.getByRole("timer")).toHaveTextContent("18:58");
  });
  it("displays the countdown even when the browser has an old expired deadline", () => {
    localStorage.setItem(
      noticeCountdownKey("store", 19, cfg.notice.timer_id),
      String(Date.now() - 45_000),
    );
    render(<NcNotice cfg={cfg} storeId="store" />);
    expect(screen.getByRole("timer")).toHaveTextContent("18:15");
    expect(screen.getByText("OFERTA POR TEMPO LIMITADO!")).toBeVisible();
  });
  it("preserves one-shot behavior when repeat is explicitly disabled", () => {
    localStorage.setItem(
      noticeCountdownKey("store", 19, cfg.notice.timer_id),
      String(Date.now() - 1000),
    );
    render(
      <NcNotice cfg={{ ...cfg, notice: { ...cfg.notice, timer_repeat: false } }} storeId="store" />,
    );
    expect(screen.queryByRole("timer")).toBeNull();
    expect(screen.getByText("Mensagem antiga")).toBeVisible();
  });
});
