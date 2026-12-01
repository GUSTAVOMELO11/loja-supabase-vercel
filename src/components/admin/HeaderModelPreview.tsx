import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Menu, Monitor, Search, ShoppingCart, Smartphone, Truck, UserRound } from "lucide-react";
import { COLLECTION_ICONS } from "@/lib/collection-icons";
import { premiumHeaderConfig } from "@/lib/header-premium";
import { headerLogoWidths } from "@/lib/header-logo";
import type { HeaderSettings } from "@/lib/product-types";
import "@/components/sn/premium-glass-header.css";
import { HeaderGradientLine } from "@/components/sn/HeaderGradientLine";

type Device = "mobile" | "desktop";
type StoreLike = { id?: string; name: string; logo_url?: string | null; header?: HeaderSettings | undefined; checkout?: { primary_color?: string | null } | undefined };

/** Static preview of the single storefront header; no cart, search or tracking effects. */
export function HeaderModelPreview({ store }: { store: StoreLike }) {
  const [device, setDevice] = useState<Device>("mobile");
  return <section className="space-y-3 rounded-lg border border-border bg-card p-3" aria-label="Cabeçalho Moderno">
    <div className="flex items-center justify-between gap-2">
      <div><h3 className="text-[13px] font-bold">Cabeçalho Moderno</h3><p className="text-[11px] text-muted-foreground">Modelo padrão da loja</p></div>
      <div className="flex shrink-0 rounded-md border border-border p-0.5" role="group" aria-label="Formato da pré-visualização">
        {([["mobile", Smartphone, "Celular"], ["desktop", Monitor, "Computador"]] as const).map(([key, Icon, label]) => <button key={key} type="button" aria-label={label} aria-pressed={device === key} onClick={() => setDevice(key)} className="grid size-7 place-items-center rounded hover:bg-muted"><Icon size={14} /></button>)}
      </div>
    </div>
    <div className="overflow-hidden rounded-md border border-border bg-muted"><Scaled base={device === "mobile" ? 390 : 1280}><HeaderMock store={store} device={device} /></Scaled></div>
    <p className="text-[10px] leading-snug text-muted-foreground">Busca, menu e carrinho funcionam na loja publicada.</p>
  </section>;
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

function HeaderMock({ store, device }: { store: StoreLike; device: Device }) {
  const h = store.header ?? {};
  const desktop = device === "desktop";
  const wrap = desktop ? "mx-auto max-w-[1200px]" : "";
    const cfg = premiumHeaderConfig(h, store.id);
    const referenceDesktop = desktop && cfg.desktop_layout === "reference";
    const glass = cfg.surface !== "classic";
    const Leading = COLLECTION_ICONS[cfg.search_leading_icon]?.Icon;
    const soft = { background: `color-mix(in srgb, ${cfg.icon_color} ${glass ? 10 : 9}%, transparent)`, boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${cfg.icon_color} ${glass ? 24 : 14}%, transparent)`, width: glass ? 44 : 38, height: glass ? 44 : 38, borderRadius: glass ? 14 : 11 };
    return (
      <div className="premium-header-preview premium-glass-surface font-sn-body" data-store-id={store.id} data-header-surface={cfg.surface} data-header-gradient={cfg.background_image ? 'true' : undefined} data-logo-glow={cfg.logo_glow ? 'true' : undefined} style={{ "--premium-bg": cfg.background, "--premium-background-image": cfg.background_image, "--premium-logo-filter": cfg.logo_filter, background: glass ? undefined : cfg.background, backgroundImage: cfg.background_image, color: cfg.icon_color } as CSSProperties}>
        {cfg.surface === 'luminous' && <span className="premium-header-shine" aria-hidden="true" />}
        <div className={`premium-glass-content ${wrap} px-[15px] ${glass ? referenceDesktop ? 'pt-2' : 'pb-4 pt-2' : 'pb-[10px]'}`}>
          <div className={referenceDesktop ? "grid grid-cols-[1fr_auto_1fr] items-center gap-6" : "flex items-center gap-3"} style={{ height: cfg.row_height + (referenceDesktop ? 48 : 0) }}>
            {!referenceDesktop && <Menu size={22} strokeWidth={1.6} className="shrink-0" />}
            <div data-header-logo className={`flex min-w-0 flex-1 ${referenceDesktop ? "col-start-2 justify-center" : cfg.logo_position === "center" ? "justify-center" : ""}`} style={{ filter: cfg.surface === 'luminous' && cfg.tint_logo && !cfg.logo_glow ? cfg.logo_filter : undefined }}><MockLogo store={store} height={h.logo_size ?? 28} device={device} center={referenceDesktop || cfg.logo_position === "center"} /></div>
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
