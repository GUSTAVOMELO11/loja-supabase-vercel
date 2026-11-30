import type { CSSProperties } from "react";
import { LockKeyhole, ShieldCheck } from "lucide-react";
import type { NcResolved } from "@/lib/new-checkout";
import { NcSection, ncHeading } from "./NcParts";
import "./checkout-header-finish.css";
import { HeaderGradientLine } from "@/components/sn/HeaderGradientLine";
export function NcHeader({
  cfg,
  logo,
  name,
  storeId,
}: {
  cfg: NcResolved;
  logo: string | null | undefined;
  name: string;
  storeId?: string;
}) {
  const h = cfg.header;
  const luminous = h.visual_finish === "luminous";
  const textColor = luminous ? h.luminous_security_text_color : h.security_text_color;
  const iconColor = luminous ? h.luminous_security_icon_color : h.security_icon_color;
  const lock = h.security_icon === "lock";
  const SealIcon = lock ? LockKeyhole : ShieldCheck;
  const [sealTitle, ...sealLines] = (h.security_text.trim() || (lock ? "Pagamento\n100% seguro" : "Compra segura")).split(/\r?\n/);
  if (!h.visible) return null;
  return (
    <NcSection cfg={cfg} k="header">
      <header
        className={`nc-header premium-glass-surface${lock ? " nc-header-lock" : ""}`}
        data-store-id={storeId}
        data-header-surface={h.visual_finish === 'glass' ? 'glass' : luminous ? "luminous" : "classic"}
        style={{ background: h.visual_finish === 'standard' ? h.bg : undefined, minHeight: h.height, "--premium-bg": h.bg, "--nc-header-logo-filter": h.luminous_tint_logo ? "brightness(.36) sepia(1) saturate(2)" : "none" } as CSSProperties}
      >
        {luminous && <span className="premium-header-shine" aria-hidden="true" />}
        <div className={`nc-header-inner premium-glass-content${h.security_visible && h.align === 'center' ? " nc-header-centered" : ""}`} style={{'--nc-logo-m':`${h.logo_width_mobile}px`,'--nc-logo-d':`${h.logo_width_desktop}px`} as CSSProperties}>
          <div
            className="nc-header-brand"
            style={
              {
                justifyContent: h.align === "left" ? "flex-start" : "center",
              } as CSSProperties
            }
          >
            {logo ? (
              <img src={logo} alt={name} />
            ) : (
              <span style={{ ...ncHeading, color: textColor }}>{name}</span>
            )}
          </div>
          {h.security_visible && (
            <div
              className={`nc-header-seal${lock ? " nc-header-seal-lock" : ""}`}
              style={{ color: textColor, fontSize: h.security_text_size }}
            >
              <SealIcon
                size={h.security_icon_size}
                strokeWidth={lock ? 1.9 : 1.6}
                style={{ color: iconColor }}
                aria-hidden
              />
              {lock ? <span className="nc-header-seal-copy"><strong>{sealTitle}</strong>{sealLines.length > 0 && <> <span>{sealLines.join("\n")}</span></>}</span> : <span>{h.security_text.trim() || "Compra segura"}</span>}
            </div>
          )}
        </div>
      </header>
      <HeaderGradientLine config={h.gradient_line} />
    </NcSection>
  );
}
