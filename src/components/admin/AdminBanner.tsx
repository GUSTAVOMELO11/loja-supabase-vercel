import './admin-theme.css';

/** Shared platform artwork: every store uses the same banner without copying
 * assets into store settings or affecting storefront branding. */
export function AdminBanner() {
  return (
    <section className="admin-hero" aria-label="Banner do painel">
      <img
        className="admin-hero-art"
        src="/admin/guardian-banner-metallic.webp"
        width={2172}
        height={395}
        alt="NO RISK, NO GLORY"
        fetchPriority="high"
        decoding="async"
      />
    </section>
  );
}

export function AdminMark() {
  return <span className="admin-platform-mark" aria-hidden="true"><img src="/admin/spider-mark.webp" width={36} height={32} alt="" decoding="async" /></span>;
}
