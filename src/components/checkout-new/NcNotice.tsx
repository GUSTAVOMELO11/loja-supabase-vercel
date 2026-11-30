import type { CSSProperties } from "react";
import type { NcResolved } from "@/lib/new-checkout";
import { useNoticeCountdown } from "@/lib/checkout-notice";
import { NcSection } from "./NcParts";
export function NcNotice({
  cfg,
  storeId,
  preview = false,
}: {
  cfg: NcResolved;
  storeId: string;
  preview?: boolean;
}) {
  const n = cfg.notice;
  const left = useNoticeCountdown(
    storeId,
    n.timer_minutes,
    n.timer_id,
    n.visible && n.timer_enabled,
    preview,
    n.timer_repeat,
  );
  if (!n.visible) return null;
  const expired = n.timer_enabled && !n.timer_repeat && !preview && left === 0;
  const text = expired ? n.expired_text : n.text;
  const showTimer = n.timer_enabled && !expired;
  return (
    <NcSection
      cfg={cfg}
      k="notice"
      className="nc-notice"
      style={{ background: n.bg, color: n.text_color }}
    >
      <div
        className={`nc-notice-inner${showTimer ? " nc-notice-with-timer" : ""}${n.full_width ? " nc-notice-full" : ""}`}
        style={
          {
            minHeight: n.height,
            fontSize: n.font_size,
            fontWeight: n.font_weight,
            textAlign: showTimer ? "left" : n.align,
            "--nc-timer-color": n.timer_color,
            "--nc-timer-border": n.timer_border_color,
            "--nc-timer-size": `${n.timer_size}px`,
            "--nc-timer-radius": `${n.timer_radius}px`,
          } as CSSProperties
        }
      >
        <p className="nc-notice-copy">{text}</p>
        {showTimer && (
          <div
            className="nc-notice-timer"
            role="timer"
            aria-live="off"
            aria-label={`Tempo restante: ${Math.floor(left / 60)} minutos e ${left % 60} segundos`}
          >
            <span>{String(Math.floor(left / 60)).padStart(2, "0")}</span>
            <b aria-hidden>:</b>
            <span>{String(left % 60).padStart(2, "0")}</span>
          </div>
        )}
      </div>
    </NcSection>
  );
}
