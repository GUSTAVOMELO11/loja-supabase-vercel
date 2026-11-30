import type { CSSProperties } from "react";
import { Info, LockKeyhole, ShieldCheck } from "lucide-react";
import { PixIcon } from "@/components/store/VerifiedBadge";
import { boldParts, type NcResolved } from "@/lib/new-checkout";

/** Merchant-supplied information, separate from the gateway's payment data. */
export function NcPixDetails({ config: p }: { config: NcResolved["pix"] }) {
  const notice = p.show_notice && p.notice.trim();
  const payment =
    p.payment_seal_visible && (p.payment_seal_title.trim() || p.payment_seal_subtitle.trim());
  const brand =
    p.brand_seal_visible &&
    (p.brand_seal_logo || p.brand_seal_title.trim() || p.brand_seal_subtitle.trim());
  const connection =
    p.connection_seal_visible &&
    (p.connection_seal_title.trim() || p.connection_seal_subtitle.trim());
  const seals = p.show_seals && (payment || brand || connection);
  if (!notice && !seals) return null;

  return (
    <div
      className="nc-pix-details"
      style={
        {
          background: p.notice_bg,
          borderColor: p.notice_border,
          "--nc-pix-detail-border": p.notice_border,
          "--nc-pix-seal": p.seal_color,
        } as CSSProperties
      }
    >
      {notice && (
        <p
          role="note"
          aria-label="Aviso do pagamento Pix"
          className={`nc-pix-notice${p.notice_icon ? " nc-pix-notice--icon" : ""}`}
          style={{ color: p.notice_color }}
        >
          {p.notice_icon && <Info size={17} aria-hidden="true" />}
          <span>
            {boldParts(p.notice).map((part, i) =>
              part.bold ? <strong key={i}>{part.text}</strong> : <span key={i}>{part.text}</span>,
            )}
          </span>
        </p>
      )}
      {seals && (
        <div role="list" aria-label="Selos do pagamento Pix" className="nc-pix-seals">
          {payment && (
            <div role="listitem" className="nc-pix-seal">
              <ShieldCheck aria-hidden="true" strokeWidth={1.7} />
              <span>
                <strong>{p.payment_seal_title}</strong>
                <span>{p.payment_seal_subtitle}</span>
              </span>
            </div>
          )}
          {brand && (
            <div role="listitem" className="nc-pix-seal nc-pix-seal-brand">
              {p.brand_seal_logo ? (
                <img
                  src={p.brand_seal_logo}
                  alt={p.brand_seal_title || "Logo do pagamento"}
                  decoding="async"
                />
              ) : (
                <>
                  <PixIcon size={18} />
                  <strong>{p.brand_seal_title}</strong>
                </>
              )}
              {p.brand_seal_subtitle && <span>{p.brand_seal_subtitle}</span>}
            </div>
          )}
          {connection && (
            <div role="listitem" className="nc-pix-seal">
              <LockKeyhole aria-hidden="true" strokeWidth={1.7} />
              <span>
                <strong>{p.connection_seal_title}</strong>
                <span>{p.connection_seal_subtitle}</span>
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
