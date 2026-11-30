import { useLayoutEffect, type RefObject } from "react";

import { benefitTextScale } from "@/lib/product-purchase";

const GROUPS = [["t", "--bt-s"], ["d", "--bd-s"]] as const;

/**
 * Mantém cada título e cada descrição do Card de benefícios em uma única linha: mede os textos e aplica uma
 * escala única por grupo (variáveis CSS no card), sem estado React nem bibliotecas. Só lê o DOM do próprio card.
 */
export function useBenefitTextFit(ref: RefObject<HTMLElement | null>, deps: unknown[]) {
  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    let width = -1;
    const fit = () => {
      for (const [key, cssVar] of GROUPS) {
        const lines = Array.from(root.querySelectorAll<HTMLElement>(`[data-bl="${key}"]`));
        if (lines.length === 0) continue;
        const current = Number(root.style.getPropertyValue(cssVar)) || 1;
        for (const el of lines) el.style.whiteSpace = "nowrap";
        const base = parseFloat(getComputedStyle(lines[0]!).fontSize) / current;
        const { scale, wrap } = benefitTextScale(
          lines.map((el) => ({ natural: el.scrollWidth / current, avail: el.clientWidth })),
          base,
        );
        root.style.setProperty(cssVar, String(scale));
        for (const el of lines) el.style.whiteSpace = wrap ? "normal" : "nowrap";
      }
    };
    const ro = new ResizeObserver((entries) => {
      const w = Math.round(entries[0]?.contentRect.width ?? 0);
      if (w !== width) { width = w; fit(); }
    });
    ro.observe(root);
    fit();
    document.fonts?.ready.then(fit).catch(() => {});
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
