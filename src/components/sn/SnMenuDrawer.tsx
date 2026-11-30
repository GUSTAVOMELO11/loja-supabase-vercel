import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { listActiveProducts } from "@/lib/store.functions";
import { ArrowRight, FileText, Heart, House, LayoutGrid, Package, Phone, Search, ShoppingCart, Truck, User, X } from "lucide-react";
import { useEffect, useState } from "react";
import type { CSSProperties } from "react";

import type { MenuDrawerIcon, MenuDrawerLink, MenuDrawerSettings, StoreSettings } from "@/lib/product-types";
import { resolveHeaderMenuLinks } from "@/lib/header-navigation";
import { PolicyLink } from "@/components/store/PolicyLink";

export const DRAWER_ICONS: { value: MenuDrawerIcon; label: string }[] = [
  { value: "none", label: "Sem ícone" }, { value: "home", label: "Casa" }, { value: "heart", label: "Coração" },
  { value: "user", label: "Usuário" }, { value: "cart", label: "Carrinho" }, { value: "document", label: "Documento" },
  { value: "phone", label: "Telefone" }, { value: "arrow", label: "Seta" }, { value: "category", label: "Categoria" },
  { value: "truck", label: "Caminhão" }, { value: "package", label: "Pacote" },
];
const ICONS = { heart: Heart, user: User, home: House, cart: ShoppingCart, document: FileText, phone: Phone, arrow: ArrowRight, category: LayoutGrid, truck: Truck, package: Package } as const;

export function defaultDrawer(store: StoreSettings): Required<Omit<MenuDrawerSettings, "logo_url">> & { logo_url: string | null } {
  const q = store.slug ? `?loja=${encodeURIComponent(store.slug)}` : "";
  const d = store.header?.drawer ?? {};
  return {
    logo_url: d.logo_url ?? null,
    search_enabled: d.search_enabled !== false,
    search_placeholder: d.search_placeholder || "Pesquisar produtos...",
    search_icon: d.search_icon !== false,
    search_bg: d.search_bg || "#ffffff",
    search_border: d.search_border || "#e5e5e5",
    search_text: d.search_text || "#333333",
    tab1_label: d.tab1_label || "Coleções",
    tab2_label: d.tab2_label || "Políticas",
    default_tab: d.default_tab === 2 ? 2 : 1,
    tab1_links: d.tab1_links ?? [{ label: "Página inicial", href: "/", icon: "home" }],
    tab2_links: d.tab2_links ?? [
      { label: "Rastrear pedido", href: `/rastrear-pedido${q}`, icon: "truck" },
      { label: "Política de entrega", href: `/politica-de-entrega${q}`, icon: "document" },
      { label: "Trocas e devoluções", href: `/politica-de-reembolso${q}`, icon: "document" },
    ],
    icons_enabled: d.icons_enabled !== false,
    bg: d.bg || "#ffffff",
    text: d.text || "#222222",
    active: d.active || "#222222",
    divider: d.divider || "#e8e8e8",
    item_spacing: d.item_spacing ?? 16,
  };
}

function DrawerLink({ link, onClose, icons, store }: { link: MenuDrawerLink; onClose: () => void; icons: boolean; store: StoreSettings }) {
  const Icon = icons && link.icon && link.icon !== "none" ? ICONS[link.icon] : null;
  const inner = <>{Icon && <Icon size={17} strokeWidth={1.6} />}<span>{link.label}</span></>;
  const cls = "sn-drawer-link flex items-center gap-2.5 border-b text-[14px] uppercase tracking-wide";
  if (/^https?:\/\//.test(link.href)) return <a href={link.href} className={cls} target="_blank" rel="noopener noreferrer">{inner}</a>;
  return <PolicyLink store={store} pageId={link.page} href={link.href || "/"} onClick={onClose} className={cls}>{inner}</PolicyLink>;
}

/** Shopify-style mobile side menu shared by storefront headers. */
export function SnMenuDrawer({ store, open, onClose }: { store: StoreSettings; open: boolean; onClose: () => void }) {
  const cfg = defaultDrawer(store);
  const [tab, setTab] = useState<1 | 2>(cfg.default_tab);
  const [q, setQ] = useState("");
  const productsFn = useServerFn(listActiveProducts);
  const term = q.trim().toLocaleLowerCase("pt-BR");
  const { data: products = [] } = useQuery({ queryKey: ["header-search", store.id], enabled: open && term.length > 0, queryFn: () => productsFn({ data: store.id ? { storeId: store.id } : {} }) });
  const matches = term ? products.filter((p) => `${p.title} ${p.name}`.toLocaleLowerCase("pt-BR").includes(term)).slice(0, 8) : [];
  useEffect(() => { if (open) setTab(cfg.default_tab); }, [open, cfg.default_tab]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  const links = resolveHeaderMenuLinks(tab === 1 ? cfg.tab1_links : cfg.tab2_links, store);
  const style = { "--drawer-bg": cfg.bg, "--drawer-text": cfg.text, "--drawer-active": cfg.active, "--drawer-divider": cfg.divider, "--drawer-gap": `${cfg.item_spacing}px` } as CSSProperties;
  const submit = (e: React.FormEvent) => e.preventDefault();
  return (
    <div className="fixed inset-0 z-50 font-sn-body" role="dialog" aria-modal="true" aria-label="Menu">
      <button type="button" aria-label="Fechar menu" className="sn-drawer-backdrop absolute inset-0" onClick={onClose} />
      <aside className="sn-drawer absolute inset-y-0 left-0 flex w-[86%] max-w-[360px] flex-col overflow-y-auto px-5 pb-8 pt-5" style={style}>
        <div className="relative mb-5 flex items-center justify-center">
          <Link to="/" onClick={onClose}>
            {cfg.logo_url || store.logo_url ? <img src={(cfg.logo_url || store.logo_url)!} alt={store.name} className="block h-8 w-auto max-w-[200px] object-contain" /> : <span className="text-lg font-semibold">{store.name}</span>}
          </Link>
          <button type="button" aria-label="Fechar" onClick={onClose} className="absolute right-0 top-1/2 -translate-y-1/2"><X size={22} strokeWidth={1.6} /></button>
        </div>
        {cfg.search_enabled && (
          <form onSubmit={submit} className="mb-4 flex items-center border px-3" style={{ background: cfg.search_bg, borderColor: cfg.search_border, color: cfg.search_text }}>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={cfg.search_placeholder} aria-label="Pesquisar" className="h-11 min-w-0 flex-1 bg-transparent text-[14px] outline-none" style={{ color: cfg.search_text }} />
            {cfg.search_icon && <Search size={18} strokeWidth={1.6} />}
          </form>
        )}
        {term && <div className="mb-4 -mt-2 border border-t-0" style={{ borderColor: cfg.search_border }}>
          {matches.map((p) => <Link key={p.id} to="/produto/$slug" params={{ slug: p.slug }} onClick={onClose} className="block border-b px-3 py-2.5 text-[13px] last:border-b-0" style={{ borderColor: cfg.divider }}>{p.title || p.name}</Link>)}
          {matches.length === 0 && <p className="px-3 py-2.5 text-[13px] opacity-60">Nenhum produto encontrado.</p>}
        </div>}
        <div className="mb-1 grid grid-cols-2 border-b" style={{ borderColor: cfg.divider }} role="tablist">
          {([1, 2] as const).map((t) => (
            <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`sn-drawer-tab -mb-px border-b-2 py-2.5 text-[13px] uppercase tracking-wide ${tab === t ? "is-active font-semibold" : ""}`}>
              {t === 1 ? cfg.tab1_label : cfg.tab2_label}
            </button>
          ))}
        </div>
        <nav className="flex flex-col">
          {links.map((l, i) => <DrawerLink key={i} link={l} onClose={onClose} icons={cfg.icons_enabled} store={store} />)}
          {links.length === 0 && <p className="py-4 text-sm opacity-60">Nenhum item.</p>}
        </nav>
      </aside>
    </div>
  );
}
