import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import { newCheckoutSchema, resolveNewCheckout } from "./new-checkout";
import {
  noticeCountdownKey,
  noticeDeadline,
  prepareCheckoutNotice,
  useNoticeCountdown,
} from "./checkout-notice";
const PRAXIS = "eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8";
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
describe("checkout header/notice configuration", () => {
  it("upgrades only the approved store without overwriting the existing logo, header, banner or payment preferences", () => {
    const raw = {
      header: {
        bg: "#ffffff",
        logo_url: "/original.webp",
        logo_width_mobile: 180,
        align: "left" as const,
      },
      banner: { visible: true, image_mobile: "/banner.webp" },
      payment: { initial_method: "card" as const },
    };
    const original = structuredClone(raw);
    const cfg = prepareCheckoutNotice(raw, PRAXIS);
    expect(cfg.header).toMatchObject({ ...raw.header, security_visible: true });
    expect(cfg.banner).toEqual(raw.banner);
    expect(cfg.payment).toEqual(raw.payment);
    expect(raw).toEqual(original);
    expect(prepareCheckoutNotice(raw, "other")).toBe(raw);
    cfg.header!.security_visible = false;
    cfg.notice = { visible: false, text: "" };
    expect(prepareCheckoutNotice(cfg, PRAXIS)).toBe(cfg);
  });
  it("validates, saves and restores the independent seal/notice preferences", () => {
    const raw = newCheckoutSchema.parse({
      header_notice_version: 1,
      header: {
        security_visible: true,
        security_text: "Ambiente seguro",
        security_icon_color: "#123456",
      },
      notice: {
        visible: true,
        timer_enabled: true,
        timer_minutes: 7,
        timer_color: "#010203",
        timer_border_color: "#abcdef",
        text: "Mensagem própria",
      },
      advanced: { notice: { hide_desktop: true } },
    });
    const cfg = resolveNewCheckout(JSON.parse(JSON.stringify(raw)));
    expect(cfg.header.security_text).toBe("Ambiente seguro");
    expect(cfg.notice).toMatchObject(raw.notice!);
    expect(cfg.advanced?.["notice"]?.hide_desktop).toBe(true);
    expect(newCheckoutSchema.safeParse({ notice: { timer_minutes: 0 } }).success).toBe(false);
    expect(resolveNewCheckout({}).notice.visible).toBe(false);
  });
  it("uses a readable default seal on light/dark headers and preserves explicit colours", () => {
    expect(resolveNewCheckout({ header: { bg: "#ffffff" } }).header.security_text_color).toBe(
      "#62626b",
    );
    expect(resolveNewCheckout({ header: { bg: "#000000" } }).header.security_text_color).toBe(
      "#ffffff",
    );
    expect(
      resolveNewCheckout({ header: { bg: "#ffffff", security_text_color: "#ff0000" } }).header
        .security_text_color,
    ).toBe("#ff0000");
  });
});
describe("optional checkout notice countdown", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-18T18:00:00Z"));
    localStorage.clear();
  });
  it("persists a store-scoped deadline across remounts and does not restart at expiry", () => {
    const a = renderHook(() => useNoticeCountdown("store-a", 1, "campaign", true, false));
    expect(a.result.current).toBe(60);
    act(() => vi.advanceTimersByTime(11000));
    expect(a.result.current).toBe(49);
    a.unmount();
    const b = renderHook(() => useNoticeCountdown("store-a", 1, "campaign", true, false));
    expect(b.result.current).toBe(49);
    act(() => vi.advanceTimersByTime(50000));
    expect(b.result.current).toBe(0);
    b.unmount();
    const c = renderHook(() => useNoticeCountdown("store-a", 1, "campaign", true, false));
    expect(c.result.current).toBe(0);
    const other = renderHook(() => useNoticeCountdown("store-b", 1, "campaign", true, false));
    expect(other.result.current).toBe(60);
    expect(noticeDeadline(String(Date.now() - 10000), Date.now(), 60)).toBeLessThan(Date.now());
  });
  it("does not create or consume a deadline while disabled or in preview", () => {
    const off = renderHook(() => useNoticeCountdown("store", 1, "1", false, false));
    const preview = renderHook(() => useNoticeCountdown("store", 2, "1", true, true));
    act(() => vi.advanceTimersByTime(20000));
    expect(off.result.current).toBe(60);
    expect(preview.result.current).toBe(120);
    expect(localStorage.length).toBe(0);
  });
  it("starts a new deadline only for a newly published campaign and leaves other countdown keys alone", () => {
    localStorage.setItem("countdown:store:store:60", "existing");
    localStorage.setItem(noticeCountdownKey("store", 1, "old"), String(Date.now() - 1));
    const current = renderHook(() => useNoticeCountdown("store", 1, "new", true, false));
    expect(current.result.current).toBe(60);
    expect(localStorage.getItem("countdown:store:store:60")).toBe("existing");
  });
  it("restarts from 19 minutes at zero, stays running and preserves the cycle across remounts", () => {
    const a = renderHook(() => useNoticeCountdown("store", 19, "repeat", true, false, true));
    expect(a.result.current).toBe(1140);
    act(() => vi.advanceTimersByTime(19 * 60_000));
    expect(a.result.current).toBe(1140);
    act(() => vi.advanceTimersByTime(2000));
    expect(a.result.current).toBe(1138);
    a.unmount();
    const b = renderHook(() => useNoticeCountdown("store", 19, "repeat", true, false, true));
    expect(b.result.current).toBe(1138);
    act(() => vi.advanceTimersByTime(19 * 60_000));
    expect(b.result.current).toBe(1138);
  });
  it("recovers an old expired mobile deadline and catches up after suspended tabs", () => {
    const now = Date.now();
    expect(noticeDeadline(String(now - 3 * 1140_000 - 5000), now, 1140, true)).toBe(now + 1135_000);
    const key = noticeCountdownKey("store", 19, "old");
    localStorage.setItem(key, String(now - 45_000));
    const a = renderHook(() => useNoticeCountdown("store", 19, "old", true, false, true));
    expect(a.result.current).toBe(1095);
    expect(Number(localStorage.getItem(key))).toBeGreaterThan(now);
  });
  it("keeps the repeating preview and disabled timer inert", () => {
    const a = renderHook(() => useNoticeCountdown("store", 19, "repeat", true, true, true));
    const b = renderHook(() => useNoticeCountdown("store", 19, "off", false, false, true));
    act(() => vi.advanceTimersByTime(20 * 60_000));
    expect(a.result.current).toBe(1140);
    expect(b.result.current).toBe(1140);
    expect(localStorage.length).toBe(0);
  });
});

it("enables continuous counting only for the approved store and preserves an explicit off choice", () => {
  const raw = {
    header_notice_version: 1 as const,
    notice: { visible: true, timer_enabled: true, timer_minutes: 19 },
  };
  const prepared = prepareCheckoutNotice(raw, PRAXIS);
  expect(prepared.notice?.timer_repeat).toBe(true);
  expect(prepared.notice?.timer_minutes).toBe(19);
  expect(prepareCheckoutNotice(raw, "another-store")).toBe(raw);
  const off = { ...raw, notice: { ...raw.notice, timer_repeat: false } };
  expect(prepareCheckoutNotice(off, PRAXIS)).toBe(off);
  expect(resolveNewCheckout(newCheckoutSchema.parse(prepared)).notice.timer_repeat).toBe(true);
});
