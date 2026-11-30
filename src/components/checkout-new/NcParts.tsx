import { useId, useState, type CSSProperties, type ReactNode } from "react";
import { CheckCircle2 } from "lucide-react";
import { NC_TYPE_ROLES, ncTypography, ncAdvanced, ncFontStack, ncFontWeight, ncPaymentRadius, type NcResolved, type NcSectionKey } from "@/lib/new-checkout";

/** Variáveis CSS do checkout a partir da aparência configurada. */
export function ncVars(cfg: NcResolved): CSSProperties {
  const s = cfg.style;
  const p = cfg.payment;
  const shared = s.shared ?? {};
  const has = (key: keyof typeof shared) => shared[key] !== undefined;
  const generalPayment = (key: keyof typeof shared) => !p.custom_style && has(key);
  const typography = ncTypography(s);
  const typeVars = Object.fromEntries(NC_TYPE_ROLES.flatMap(role => {
    const rule = typography[role];
    return [[`--nc-type-${role}-font`, rule.font === 'arial' ? 'Arial, sans-serif' : ncFontStack(rule.font) ?? 'inherit'], [`--nc-type-${role}-size`, `${rule.size}px`], [`--nc-type-${role}-weight`, rule.weight], [`--nc-type-${role}-line`, rule.line_height]];
  }));
  return {
    ...typeVars,
    "--nc-primary": s.primary, "--nc-accent": s.accent, "--nc-page": s.page_bg, "--nc-card": s.card_bg, "--nc-border": s.border,
    "--nc-text": s.text, "--nc-muted": s.muted, "--nc-success": s.success, "--nc-error": s.error, "--nc-btn": s.button_bg, "--nc-btn-text": s.button_text,
    "--nc-field": s.field_bg, "--nc-field-border": s.field_border, "--nc-label": s.label_color,
    // Cinza do exemplo de preenchimento: texto diluído no fundo do campo (sem opacidade, que somaria com a do navegador).
    "--nc-placeholder": `color-mix(in srgb, ${s.text} 45%, ${s.field_bg})`,
    "--nc-radius": `${s.radius}px`, "--nc-btn-radius": `${s.button_radius}px`, "--nc-field-radius": `${s.field_radius}px`,
    "--nc-pad": `${s.card_padding}px`, "--nc-gap": `${s.section_gap}px`, "--nc-btn-h": `${s.button_height}px`,
    "--nc-title": `${s.title_size}px`, "--nc-text-size": `${s.text_size}px`,
    "--nc-heading-color": s.heading_color, "--nc-title-weight": s.title_weight, "--nc-text-weight": s.text_weight,
    "--nc-btn-weight": s.button_weight, "--nc-btn-size": `${s.button_size}px`, "--nc-fields-gap": `${s.field_gap}px`,
    "--nc-maxw": `${s.max_width}px`, "--nc-maxw-tablet": `${s.max_width_tablet}px`, "--nc-maxw-desktop": `${s.max_width_desktop}px`,
    "--nc-card-border-w": `${s.card_border_width}px`, "--nc-card-border-style": s.card_border_style,
    // Compatibility keeps the current reference layout until that shared control changes.
    "--nc-step-pad": has("card_padding") ? "var(--nc-pad)" : "20px 20px 20px 12px",
    "--nc-step-title": `${has("title_size") ? s.title_size : Math.max(18, s.title_size)}px`,
    "--nc-step-gap": has("section_gap") ? "var(--nc-gap)" : "24px",
    "--nc-input-size": `${has("text_size") ? s.text_size : 15}px`,
    "--nc-layout-gap": has("section_gap") ? "var(--nc-gap)" : "16px",
    "--nc-layout-gap-desktop": has("section_gap") ? "var(--nc-gap)" : "24px",
    "--nc-font-heading": ncFontStack(s.font_heading) ?? "inherit", "--nc-font-button": ncFontStack(s.font_button) ?? "inherit",
    "--nc-shadow": s.shadow ? "0 1px 2px rgba(17,24,39,.04), 0 6px 18px rgba(17,24,39,.06)" : "none",
    // Cards de pagamento: borda, fundo, sombra, cantos e espaços próprios (não mudam ao selecionar).
    "--nc-pay-border": (generalPayment("border") ? s.border : p.card_border_color), "--nc-pay-border-w": `${generalPayment("card_border_width") ? s.card_border_width : p.card_border_width}px`, "--nc-pay-border-style": generalPayment("card_border_style") ? s.card_border_style : p.card_border_style,
    "--nc-pay-radius": `${generalPayment("radius") ? s.radius : ncPaymentRadius(cfg)}px`, "--nc-pay-bg": generalPayment("card_bg") ? s.card_bg : p.card_bg,
    "--nc-pay-shadow": (generalPayment("shadow") ? s.shadow : p.card_shadow) ? "0 1px 2px rgba(17,24,39,.04), 0 6px 18px rgba(17,24,39,.06)" : "none",
    "--nc-pay-pad": `${generalPayment("card_padding") ? s.card_padding : p.card_padding}px`, "--nc-pay-gap": `${generalPayment("section_gap") ? s.section_gap : p.card_gap}px`,
    "--nc-radio-size": `${p.radio_size}px`, "--nc-radio-w": `${p.radio_border_width}px`,
    "--nc-radio-color": p.radio_color, "--nc-radio-fill": p.radio_fill, "--nc-radio-off": p.radio_unselected_color, "--nc-radio-gap": `${p.radio_gap}px`,
    fontFamily: ncFontStack(s.font_body),
    fontWeight: shared.text_weight ?? ncFontWeight(s.font_body),
    background: s.page_bg,
    color: s.text,
    fontSize: `${s.text_size}px`,
  } as CSSProperties;
}

/** Envolve uma seção com o identificador do editor e os ajustes da aba Avançado. */
export function NcSection({ cfg, k, className = "", style, children }: { cfg: NcResolved; k: NcSectionKey; className?: string; style?: CSSProperties; children: ReactNode }) {
  const a = ncAdvanced(cfg, k);
  const sharedSpacing = cfg.style.shared?.section_gap !== undefined && ["customer", "delivery", "payment"].includes(k);
  const typeRole = ["style", "summary", "header", "notice", "banner"].includes(k) ? undefined : k === "footer" ? "secondary" : "content";
  return <div data-nc={k} data-nc-type={typeRole} className={`${a.hide_mobile ? "max-lg:hidden" : ""} ${a.hide_desktop ? "lg:hidden" : ""} ${className}`} style={{ marginTop: sharedSpacing ? undefined : a.margin_top || undefined, marginBottom: sharedSpacing ? undefined : a.margin_bottom || undefined, ...style }}>{children}</div>;
}

export function NcCard({ children, className = "", style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  return <div className={`nc-card border ${className}`} style={{ background: "var(--nc-card)", borderColor: "var(--nc-border)", borderWidth: "var(--nc-card-border-w)", borderStyle: "var(--nc-card-border-style)", borderRadius: "var(--nc-radius)", padding: "var(--nc-pad)", boxShadow: "var(--nc-shadow)", ...style }}>{children}</div>;
}

export const ncHeading: CSSProperties = { fontFamily: "var(--nc-type-title-font)", fontSize: "var(--nc-type-title-size)", fontWeight: "var(--nc-type-title-weight)", lineHeight: "var(--nc-type-title-line)", color: "var(--nc-heading-color)" };

export function NcButton({ children, onClick, disabled, bg, className = "", label, type = "button", form }: { children: ReactNode; onClick?: (() => void) | undefined; disabled?: boolean; bg?: string; className?: string; label?: string; type?: "button" | "submit"; form?: string | undefined }) {
  return <button type={type} form={form} aria-label={label} onClick={onClick} disabled={disabled} data-nc-type="button" className={`nc-button flex w-full items-center justify-center gap-2 uppercase shadow-[0_6px_16px_-8px_rgba(0,0,0,0.45)] transition-all active:scale-[0.99] hover:opacity-95 disabled:opacity-60 ${className}`}
    style={{ background: bg ?? "var(--nc-btn)", color: "var(--nc-btn-text)", borderRadius: "var(--nc-btn-radius)", minHeight: "var(--nc-action-h, var(--nc-btn-h))", fontFamily: "var(--nc-type-button-font)" }}>{children}</button>;
}

export function NcField({ label, value, onChange, valid, error, placeholder, type = "text", inputMode, disabled, autoComplete, onBlur, name, maxLength }: {
  label: string; value: string; onChange: (v: string) => void; valid?: boolean; error?: string | null; placeholder?: string; type?: string; name?: string;
  inputMode?: "text" | "numeric" | "email" | "tel"; disabled?: boolean; autoComplete?: string; onBlur?: () => void; maxLength?: number;
}) {
  const [focus, setFocus] = useState(false);
  const id = useId();
  const border = error ? "var(--nc-error)" : focus ? "var(--nc-accent)" : "var(--nc-field-border)";
  return <div className="nc-field" data-nc-type="content">
    <label className="relative flex min-h-[68px] flex-col justify-center px-3.5 py-2 transition-colors" style={{ border: `1px solid ${border}`, borderRadius: "var(--nc-field-radius)", background: disabled ? "color-mix(in srgb, var(--nc-border) 45%, var(--nc-field))" : "var(--nc-field)" }}>
      <span data-nc-type="field_label" className="block uppercase" style={{ color: error ? "var(--nc-error)" : disabled ? "var(--nc-muted)" : "var(--nc-label)" }}>{label}</span>
      <input data-nc-type="field_input" id={id} aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined} name={name} type={type} inputMode={inputMode} value={value} placeholder={placeholder} disabled={disabled} autoComplete={autoComplete} maxLength={maxLength}
        onChange={e => onChange(e.target.value)} onFocus={() => setFocus(true)} onBlur={() => { setFocus(false); onBlur?.(); }}
        className="mt-0.5 block w-full bg-transparent pr-7 outline-none placeholder:text-[color:var(--nc-placeholder)] disabled:cursor-not-allowed" style={{ color: "var(--nc-text)" }} />
      {valid && !error && <CheckCircle2 size={18} className="absolute right-3 top-1/2 -translate-y-1/2" style={{ color: "var(--nc-success)" }} aria-hidden />}
    </label>
    {error && <p data-nc-type="secondary" id={`${id}-error`} role="alert" className="mt-1" style={{ color: "var(--nc-error)" }}>{error}</p>}
  </div>;
}

/** Uma etapa numerada com a linha vertical ligando à próxima. */
export function NcStep({ n, title, state, last, badge, children }: { n: number; title: string; state: "active" | "done" | "idle"; last?: boolean; badge?: ReactNode; children?: ReactNode }) {
  const on = state !== "idle";
  return <div data-nc-step={n} className={`nc-step nc-step--${state} ${last ? "nc-step--last" : ""}`} aria-current={state === "active" ? "step" : undefined}>
    {!last && <span aria-hidden className="nc-step-line" style={{ background: on ? "var(--nc-accent)" : "var(--nc-border)" }} />}
    <span className="nc-step-number" style={{ background: on ? "var(--nc-accent)" : "var(--nc-border)", color: on ? "#fff" : "var(--nc-muted)", boxShadow: "0 0 0 3px var(--nc-card)" }}>{n}</span>
    <div className="nc-step-content">
      <div className="nc-step-heading flex items-center gap-2">
        <h2 data-nc-type="title" className="" style={{ ...ncHeading, color: on ? "var(--nc-heading-color)" : "var(--nc-muted)" }}>{title}</h2>
        {badge}
      </div>
      {children && <div className="nc-step-body">{children}</div>}
    </div>
  </div>;
}

export function NcEdit({ onClick }: { onClick: () => void }) {
  return <button type="button" onClick={onClick} data-nc-type="secondary" className="shrink-0 self-center rounded px-1 py-1 uppercase underline-offset-2 hover:underline" style={{ color: "var(--nc-text)" }}>Editar</button>;
}

/** Selo "pagamento seguro": escudo com tique, desenhado para ficar nítido em 11px. */
export function NcShieldIcon({ size = 10 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden className="shrink-0">
    <path d="M12 2.6 19.4 5.6v5.3c0 4.8-3.1 8.9-7.4 10.5-4.3-1.6-7.4-5.7-7.4-10.5V5.6L12 2.6Z" fill="currentColor" opacity=".15" />
    <path d="M12 2.6 19.4 5.6v5.3c0 4.8-3.1 8.9-7.4 10.5-4.3-1.6-7.4-5.7-7.4-10.5V5.6L12 2.6Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
    <path d="M8.5 11.9l2.6 2.6 4.5-4.9" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
  </svg>;
}

/** Selo "conexão protegida": cadeado fechado com furo de chave, no mesmo traço do escudo. */
export function NcLockIcon({ size = 10 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden className="shrink-0">
    <rect x="4.6" y="10.2" width="14.8" height="10.4" rx="2.7" fill="currentColor" opacity=".15" />
    <rect x="4.6" y="10.2" width="14.8" height="10.4" rx="2.7" stroke="currentColor" strokeWidth="1.7" />
    <path d="M8 10.2V7.9a4 4 0 0 1 8 0v2.3" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    <path d="M12 13.6v2.6" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
  </svg>;
}

/** Card de forma de pagamento: a seleção aparece só no botão circular; borda, fundo e sombra não mudam ao selecionar. */
export function PayOption({ on, onClick, icon, label, badge, children, clean = false, topContent, subtitle, paymentMethod }: { on: boolean; onClick: () => void; icon: ReactNode; label: string; badge: string | null; children: ReactNode; clean?: boolean; topContent?: ReactNode; subtitle?: string | undefined; paymentMethod?: 'pix' | 'card' }) {
  return <div data-nc-payment-method={paymentMethod} className={`nc-pay-option overflow-hidden transition-colors${clean ? ' nc-pay-option--clean' : ''}`} style={{ border: clean && on ? "1px solid var(--nc-accent)" : "var(--nc-pay-border-w) var(--nc-pay-border-style) var(--nc-pay-border)", borderRadius: "var(--nc-pay-radius)", background: "var(--nc-pay-bg)", boxShadow: "var(--nc-pay-shadow)" }}>
    {on && topContent}
    <button type="button" onClick={onClick} aria-pressed={on} className="flex min-h-[58px] w-full flex-wrap items-center gap-y-1.5 text-left" style={{ padding: "var(--nc-pay-pad)", columnGap: "var(--nc-radio-gap)" }}>
      <span aria-hidden className="grid shrink-0 place-items-center rounded-full" style={{ width: "var(--nc-radio-size)", height: "var(--nc-radio-size)", border: `var(--nc-radio-w) solid ${on ? "var(--nc-radio-color)" : "var(--nc-radio-off)"}`, background: on ? "transparent" : "var(--nc-radio-off)" }}>
        {on && <span className="rounded-full" style={{ width: "56%", height: "56%", background: "var(--nc-radio-fill)" }} />}
      </span>
      <span className="grid size-6 shrink-0 place-items-center">{icon}</span>
      <span data-nc-type="product" className="min-w-0 flex-1 whitespace-nowrap">{label}{subtitle && <span data-nc-type="secondary" className="nc-card-subtitle">{subtitle}</span>}</span>
      {badge && <span data-nc-type="auxiliary" className="shrink-0 rounded-md px-2.5 py-1 text-center uppercase text-white" style={{ background: "var(--nc-success)" }}>{badge}</span>}
    </button>
    {on && <div style={{ borderTop: "1px solid color-mix(in srgb, var(--nc-pay-border) 65%, var(--nc-pay-bg))", padding: "12px var(--nc-pay-pad) var(--nc-pay-pad)" }}>{children}</div>}
  </div>;
}
