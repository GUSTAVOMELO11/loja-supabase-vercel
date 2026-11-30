import { useEffect, useState } from "react";
import type { NewCheckoutConfig } from "./new-checkout";

/** Only the approved store receives the new presentation by default. The
 * marker persists with editor writes, including explicit off/cleared choices. */
export function prepareCheckoutNotice(
  raw: NewCheckoutConfig | undefined,
  storeId: string,
): NewCheckoutConfig {
  if (storeId !== "eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8") return raw ?? {};
  // The merchant requested a continuous notice timer. Preserve later explicit off choices.
  const notice =
    raw?.notice?.timer_enabled && raw.notice.timer_repeat === undefined
      ? { ...raw.notice, timer_repeat: true }
      : raw?.notice;
  if (raw?.header_notice_version === 1) return notice === raw.notice ? raw : { ...raw, notice };
  return {
    ...raw,
    header_notice_version: 1,
    header: { security_visible: true, ...raw?.header },
    notice: { visible: true, ...notice },
  };
}
export function noticeCountdownKey(storeId: string, minutes: number, campaign: string) {
  return `checkout-notice:v1:${encodeURIComponent(storeId)}:${minutes}:${encodeURIComponent(campaign)}`;
}
/** Repeating notices advance to the next cycle; one-shot timers stay expired.
 * This visual notice is independent of orders, prices, stock and Pix expiry. */
export function noticeDeadline(saved: string | null, now: number, seconds: number, repeat = false) {
  const value = Number(saved);
  const duration = Math.max(1, seconds) * 1000;
  const end =
    Number.isFinite(value) && value > 0
      ? Math.min(value, now + seconds * 1000)
      : now + seconds * 1000;
  return repeat && end <= now ? end + (Math.floor((now - end) / duration) + 1) * duration : end;
}
export function useNoticeCountdown(
  storeId: string,
  minutes: number,
  campaign: string,
  active: boolean,
  preview: boolean,
  repeat = false,
) {
  const duration = minutes * 60;
  const [left, setLeft] = useState(duration);
  useEffect(() => {
    if (!active || preview) {
      setLeft(duration);
      return;
    }
    const key = noticeCountdownKey(storeId, minutes, campaign);
    let fallback = 0;
    const tick = () => {
      const now = Date.now();
      let saved: string | null = null;
      try {
        saved = localStorage.getItem(key);
      } catch {
        /* keep an in-memory deadline */
      }
      const end = noticeDeadline(
        saved ?? (fallback ? String(fallback) : null),
        now,
        duration,
        repeat,
      );
      fallback = end;
      if (String(end) !== saved)
        try {
          localStorage.setItem(key, String(end));
        } catch {
          /* private storage may be disabled */
        }
      const seconds = Math.max(0, Math.ceil((end - now) / 1000));
      setLeft(seconds);
      return seconds;
    };
    if (tick() === 0) return;
    const id = window.setInterval(() => {
      if (tick() === 0) window.clearInterval(id);
    }, 1000);
    return () => window.clearInterval(id);
  }, [storeId, minutes, campaign, active, preview, duration, repeat]);
  return left;
}
