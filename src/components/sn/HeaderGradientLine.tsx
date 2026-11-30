import type { HeaderSettings } from "@/lib/product-types";
import type { CSSProperties } from "react";
import { prepareHeaderGradientLine, type HeaderGradientSettings } from "@/lib/header-gradient";
import "./header-gradient-line.css";

/** Optional decorative gradient line under the header, shared by every header model. */
export function HeaderGradientLine({ header, config, storeId, still = false }: { header?: HeaderSettings | undefined; config?: HeaderGradientSettings | undefined; storeId?: string | undefined; still?: boolean }) {
  const g = prepareHeaderGradientLine(config ?? header?.gradient_line, storeId);
  if (!g?.enabled) return null;
  const colors = [g.color1 ?? "#8815b2", g.color2 ?? "#e0218a", g.color3].filter(Boolean);
  const dir = g.direction === "rtl" ? "to left" : "to right";
  return <div aria-hidden="true" className="header-gradient-line" data-animated={g.animated && !still ? "true" : undefined} data-direction={g.direction ?? "ltr"} style={{ height: g.thickness ?? 2, background: `linear-gradient(${dir}, ${colors.join(", ")})`, "--header-line-speed": `${g.speed ?? 4}s` } as CSSProperties} />;
}
