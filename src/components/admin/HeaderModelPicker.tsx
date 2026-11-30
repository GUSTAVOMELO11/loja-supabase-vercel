import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Check, ChevronLeft, ChevronRight, Heart, Menu, Monitor, Search, ShoppingBag, ShoppingCart, Smartphone, Truck, UserRound } from "lucide-react";
import { COLLECTION_ICONS } from "@/lib/collection-icons";
import { premiumHeaderConfig } from "@/lib/header-premium";
import { headerLogoWidths } from "@/lib/header-logo";
import type { HeaderSettings } from "@/lib/product-types";
import "@/components/sn/premium-glass-header.css";
import { HeaderGradientLine } from "@/components/sn/HeaderGradientLine";

type Model = NonNullable<HeaderSettings["model"]>;
type Device = "mobile" | "desktop";
type StoreLike = { id?: string; name: string; logo_url?: string | null; header?: HeaderSettings | undefined; checkout?: { primary_color?: string | null } | undefined };

/** Display-only names; the saved keys (default/ourplace/premium) never change. */
export const HEADER_MODEL_OPTIONS: { key: Model; label: string; hint: string }[] = [
  { key: "default", label: "Cabeçalho Clássico", hint: "Aviso no topo e logo à esquerda." },
  { key: "ourplace", label: "Cabeçalho Essencial", hint: "Anúncios rotativos e logo centralizada." },
  { key: "premium", label: "Cabeçalho Moderno", hint: "Fundo marcante e busca em destaque." },
];

const HEX = /^#[0-9a-f]{6}$/i;

/** Seleção visual dos modelos de cabeçalho no Editor Visual. Miniaturas são estáticas (sem busca, carrinho ou scripts). */
export function HeaderModelPicker({ store, onSelect }: { store: StoreLike; onSelect: (model: Model) => void }) {
  const current: Model = store.header?.model ?? "default";
  const [device, setDevice] = useState<Device>("mobile");
  const brand = [store.header?.header_bg, store.header?.premium?.background, store.checkout?.primary_color].find((c): c is string => !!c && HEX.test(c)) ?? "var(--primary)";
  const accent = { "--model-accent": brand } as CSSProperties;
  const selected = HEADER_MODEL_OPTIONS.find((o) => o.key === current) ?? HEADER_MODEL_OPTIONS[0]!;

  return (
    <section className="space-y-3" style={accent} aria-labelledby="header-models-title">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 id="header-models-title" className="text-[13px] font-bold leading-tight">Modelos de Cabeçalho</h3>
          <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">Escolha o estilo visual do cabeçalho da sua loja</p>
        </div>
        <span className="shrink-0 rounded-full border border-border px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">3 modelos</span>
      </div>

      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Modelos de cabeçalho">
        {HEADER_MODEL_OPTIONS.map((option) => {
          const active = option.key === current;
          return (
            <button
              key={option.key}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onSelect(option.key)}
              className={`header-model-card group relative flex min-w-0 flex-col rounded-lg border p-1.5 text-left outline-none transition-[border-color,background-color,box-shadow] duration-200 focus-visible:ring-2 focus-visible:ring-ring ${active ? "header-model-card-active" : "border-border bg-card hover:border-foreground/25"}`}
            >
              <div className="overflow-hidden rounded-md border border-border/70 bg-muted">
                <Scaled base={390}><HeaderMock model={option.key} store={store} device="mobile" /></Scaled>
              </div>
              <div className="flex items-start gap-1.5 px-1 pb-0.5 pt-2">
                <div className="min-w-0 flex-1">
                  <span className="block text-[11.5px] font-bold leading-tight">{option.label}</span>
                  <span className="mt-0.5 line-clamp-3 text-[10px] leading-snug text-muted-foreground">{option.hint}</span>
                </div>
                <span aria-hidden="true" className={`header-model-check grid size-4 shrink-0 place-items-center rounded-full transition-opacity duration-200 ${active ? "opacity-100" : "opacity-0"}`}><Check size={10} strokeWidth={3} /></span>
              </div>
            </button>
          );
        })}
      </div>

      <div className="space-y-2 rounded-lg border border-border bg-card p-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-muted-foreground">Pré-visualização</p>
            <p className="truncate text-[12px] font-bold">{selected.label}</p>
          </div>
          <div className="flex shrink-0 rounded-md border border-border p-0.5" role="group" aria-label="Formato da pré-visualização">
            {([["mobile", Smartphone, "Celular"], ["desktop", Monitor, "Computador"]] as const).map(([key, Icon, label]) => (
              <button key={key} type="button" aria-label={label} title={label} aria-pressed={device === key} onClick={() => setDevice(key)}
                className={`grid size-7 place-items-center rounded transition-colors ${device === key ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground"}`}>
                <Icon size={14} />
              </button>
            ))}
          </div>
        </div>
        <div className="overflow-hidden rounded-md border border-border bg-muted">
          <Scaled base={device === "mobile" ? 390 : 1280}><HeaderMock model={current} store={store} device={device} /></Scaled>
        </div>
        <p className="text-[10px] leading-snug text-muted-foreground">Representação com as configurações atuais. Busca, menu e carrinho funcionam somente na loja.</p>
      </div>
    </section>
  );
}

/** Renders children at a fixed design width and scales them down to the available width. */
function Scaled({ base, children }: { base: number; children: ReactNode }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const o = outer.current, i = inner.current;
    if (!o || !i) return;
    const update = () => setSize({ w: o.clientWidth, h: i.offsetHeight });
    update();
    const ro = new ResizeObserver(update);
    ro.observe(o); ro.observe(i);
    return () => ro.disconnect();
  }, [base]);
  const scale = size.w ? size.w / base : 0;
  return (
    <div ref={outer} className="relative w-full overflow-hidden" style={{ height: size.h * scale || undefined, minHeight: scale ? undefined : 24 }}>
      <div ref={inner} aria-hidden="true" className="pointer-events-none absolute left-0 top-0 select-none" style={{ width: base, transform: `scale(${scale})`, transformOrigin: "top left", visibility: scale ? "visible" : "hidden" }}>
        {children}
      </div>
    </div>
  );
}

function MockLogo({ store, height, device, center = false }: { store: StoreLike; height: number; device: Device; center?: boolean }) {
  const widths = headerLogoWidths(store.header);
  const width = device === "mobile" ? widths.mobile : widths.desktop;
  if (!store.logo_url) return <span className="block truncate text-[18px] font-semibold leading-8">{store.name}</span>;
  return <img src={store.logo_url} alt="" draggable={false} className={`block object-contain ${center ? "object-center" : "object-left"}`} style={{ height: width ? "auto" : height, width: width ?? "auto", maxWidth: device === "mobile" ? 170 : 300, maxHeight: Math.max(height, 40) }} />;
}

/** Static miniature mirroring the layout and saved colors of each storefront header model. */
function HeaderMock({ model, store, device }: { model: Model; store: StoreLike; device: Device }) {
  const h = store.header ?? {};
  const desktop = device === "desktop";
  const wrap = desktop ? "mx-auto max-w-[1200px]" : "";

  if (model === "premium") {
    const cfg = premiumHeaderConfig(h, store.id);
    const referenceDesktop = desktop && cfg.desktop_layout === "reference";
    const glass = cfg.surface !== "classic";
    const Leading = COLLECTION_ICONS[cfg.search_leading_icon]?.Icon;
    const soft = { background: `color-mix(in srgb, ${cfg.icon_color} ${glass ? 10 : 9}%, transparent)`, boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${cfg.icon_color} ${glass ? 24 : 14}%, transparent)`, width: glass ? 44 : 38, height: glass ? 44 : 38, borderRadius: glass ? 14 : 11 };
    return (
      <div className="premium-header-preview premium-glass-surface font-sn-body" data-store-id={store.id} data-header-surface={cfg.surface} style={{ "--premium-bg": cfg.background, background: glass ? undefined : cfg.background, color: cfg.icon_color } as CSSProperties}>
        {cfg.surface === 'luminous' && <span className="premium-header-shine" aria-hidden="true" />}
        <div className={`premium-glass-content ${wrap} px-[15px] ${glass ? referenceDesktop ? 'pt-2' : 'pb-4 pt-2' : 'pb-[10px]'}`}>
          <div className={referenceDesktop ? "grid grid-cols-[1fr_auto_1fr] items-center gap-6" : "flex items-center gap-3"} style={{ height: cfg.row_height + (referenceDesktop ? 48 : 0) }}>
            {!referenceDesktop && <Menu size={22} strokeWidth={1.6} className="shrink-0" />}
            <div className={`flex min-w-0 flex-1 ${referenceDesktop ? "col-start-2 justify-center" : cfg.logo_position === "center" ? "justify-center" : ""}`} style={{ filter: cfg.surface === 'luminous' && cfg.tint_logo ? 'brightness(.36) sepia(1) saturate(2)' : undefined }}><MockLogo store={store} height={h.logo_size ?? 28} device={device} center={referenceDesktop || cfg.logo_position === "center"} /></div>
            <div className={`flex shrink-0 items-center gap-1.5 ${referenceDesktop ? "col-start-3 justify-self-end" : ""}`}>
              {referenceDesktop && cfg.show_search && <Search size={21} strokeWidth={1.9} />}
              {cfg.show_tracking && <span className="grid h-[38px] w-[38px] place-items-center rounded-[11px]" style={soft}><Truck size={21} strokeWidth={1.9} /></span>}
              {cfg.show_account && <span className="grid h-[38px] w-[38px] place-items-center rounded-[11px]" style={soft}><UserRound size={21} strokeWidth={1.9} /></span>}
              {cfg.show_cart && <span className="grid h-[38px] w-[38px] place-items-center rounded-[11px]" style={{ ...soft, color: cfg.cart_color }}><ShoppingCart size={21} strokeWidth={1.9} /></span>}
            </div>
          </div>
          {cfg.show_search && !referenceDesktop && (
            <div className="flex items-center gap-2.5 py-1 pl-2.5 pr-1" style={{ height: glass ? 38 : 46, marginTop: glass ? 11 : undefined, marginBottom: glass ? 3 : undefined, borderRadius: glass ? 999 : 12, background: cfg.search_bg, color: "var(--header-premium-search-text)", boxShadow: glass ? "inset 0 0 0 1px #ffffffaa" : "inset 0 0 0 1px color-mix(in srgb, var(--header-premium-search-text) 8%, transparent), 0 8px 20px -12px color-mix(in srgb, #000000 55%, transparent)" }}>
              {Leading && <Leading size={glass ? 16 : 18} strokeWidth={glass ? 1.6 : 2} className="ml-1 shrink-0" style={{ color: cfg.search_button_bg }} />}
              <span className="min-w-0 flex-1 truncate opacity-60" style={{ fontSize: glass ? 13 : 13.5 }}>{cfg.search_placeholder}</span>
              <span className="grid shrink-0 place-items-center" style={{ width: glass ? 70 : 38, height: glass ? 30 : 38, borderRadius: glass ? 999 : 9, background: cfg.search_button_bg, color: cfg.search_icon_color, boxShadow: "inset 0 0 0 1px color-mix(in srgb, #000000 6%, transparent), inset 0 1px 0 color-mix(in srgb, #ffffff 30%, transparent)" }}><Search size={glass ? 17 : 20} strokeWidth={glass ? 1.6 : 1.9} /></span>
            </div>
          )}
          {referenceDesktop && <div className="flex flex-wrap justify-center gap-6 border-t py-3 text-[14px]" style={{ borderColor: `color-mix(in srgb, ${cfg.icon_color} 24%, transparent)` }}>{[...(h.drawer?.tab1_links ?? []), ...(h.drawer?.tab2_links ?? [])].filter(link => !link.hidden && link.label.trim()).map((link, i) => <span key={i}>{link.label}</span>)}</div>}
        </div>
        <HeaderGradientLine header={h} storeId={store.id} still />
      </div>
    );
  }

  if (model === "ourplace") {
    const messages = (h.announcements ?? []).map((m) => m.trim()).filter(Boolean);
    const barBg = h.topbar_bg || "var(--ourplace-announcement)";
    const barText = h.topbar_text_color || "var(--ourplace-announcement-text)";
    return (
      <div className="font-sn-body">
        {h.announcement_enabled !== false && (
          <div className="flex items-center justify-between px-2 font-medium" style={{ background: barBg, color: barText, minHeight: h.topbar_height ?? (desktop ? 36 : 40), fontSize: desktop ? 12 : 14 }}>
            <ChevronLeft size={20} strokeWidth={1.6} />
            <p className="min-w-0 flex-1 truncate text-center leading-tight">{messages[0] ?? "Frete grátis para todo o Brasil"}</p>
            <ChevronRight size={20} strokeWidth={1.6} />
          </div>
        )}
        <div style={{ background: h.header_bg || "var(--ourplace-surface)", color: h.icon_color || "var(--ourplace-ink)" }}>
          <div className={`${wrap} relative flex items-center justify-between px-4`} style={{ height: h.header_height ?? (desktop ? 56 : 54) }}>
            <div className="flex w-16 items-center">{h.show_menu !== false && <Menu size={22} strokeWidth={1.6} />}</div>
            <div className="absolute left-1/2 flex max-w-[calc(100%-192px)] -translate-x-1/2 justify-center"><MockLogo store={store} height={h.logo_size ?? 28} device={device} center /></div>
            <div className="flex min-w-16 items-center justify-end gap-3">
              {h.show_search !== false && <Search size={20} strokeWidth={1.6} />}
              {h.show_cart !== false && <ShoppingBag size={20} strokeWidth={1.6} />}
            </div>
          </div>
          <HeaderGradientLine header={h} storeId={store.id} still />
        </div>
      </div>
    );
  }

  return (
    <div className="font-sn-body">
      <div className="bg-sn-topbar py-1.5 text-center text-[12px] text-sn-ink">Frete grátis para todo o Brasil</div>
      <div className="bg-card shadow-[0_2px_6px_-2px_var(--sn-line)]">
        <div className={`${wrap} flex h-[60px] items-center justify-between px-4`}>
          <div className="flex min-w-0 items-center gap-3 text-sn-ink"><Menu size={22} strokeWidth={1.8} className="shrink-0" /><MockLogo store={store} height={28} device={device} /></div>
          <div className="flex shrink-0 items-center gap-4 text-sn-ink"><Search size={20} strokeWidth={1.8} /><Heart size={20} strokeWidth={1.8} /><ShoppingCart size={20} strokeWidth={1.8} /></div>
        </div>
        <HeaderGradientLine header={h} storeId={store.id} still />
      </div>
    </div>
  );
}
