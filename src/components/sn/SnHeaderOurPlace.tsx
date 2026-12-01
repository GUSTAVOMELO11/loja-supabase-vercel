import { HeaderGradientLine } from "@/components/sn/HeaderGradientLine";
import { Link } from "@tanstack/react-router";
import { StoreHomeLink } from '@/components/store/StoreBranding';
import { ChevronLeft, ChevronRight, Menu, Search, ShoppingBag, X } from "lucide-react";
import { useEffect, useState } from "react";
import type { CSSProperties } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { listActiveProducts } from "@/lib/store.functions";

import { useCartCount } from "@/lib/checkout-store";
import { useMarkActiveStore } from "@/lib/pix-orders";
import { useStoreFavicon } from "@/lib/store-favicon";
import { useUtmifyScripts } from "@/lib/utm-tracking";
import type { HeaderSettings, StoreSettings } from "@/lib/product-types";
import { HeaderLogo } from "./HeaderLogo";
import { SnMenuDrawer } from "./SnMenuDrawer";

const DEFAULT_ANNOUNCEMENTS = ["Frete grátis para todo o Brasil"];

function headerConfig(store: StoreSettings): Required<Pick<HeaderSettings, "topbar_bg" | "topbar_text_color" | "topbar_height" | "header_bg" | "icon_color" | "logo_size" | "header_height" | "show_search" | "show_cart" | "show_menu">> & { announcements: string[]; announcement_enabled: boolean } {
  const h = store.header ?? {};
  const announcements = (h.announcements ?? []).map((m) => m.trim()).filter(Boolean);
  return {
    announcement_enabled: h.announcement_enabled !== false,
    announcements: announcements.length ? announcements : DEFAULT_ANNOUNCEMENTS,
    topbar_bg: h.topbar_bg || "var(--ourplace-announcement)",
    topbar_text_color: h.topbar_text_color || "var(--ourplace-announcement-text)",
    topbar_height: h.topbar_height ?? 36,
    header_bg: h.header_bg || "var(--ourplace-surface)",
    icon_color: h.icon_color || "var(--ourplace-ink)",
    logo_size: h.logo_size ?? 28,
    header_height: h.header_height ?? 56,
    show_search: h.show_search !== false,
    show_cart: h.show_cart !== false,
    show_menu: h.show_menu !== false,
  };
}

function ReferenceIcon({ kind }: { kind: "menu" | "search" | "bag" }) {
  return <svg className="ourplace-reference-icon" width="26" height="28" viewBox="0 0 26 28" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="butt" strokeLinejoin="round" aria-hidden="true">
    {kind === "menu" ? <path d="M1 7h24M1 14h24M1 21h24" /> : kind === "search" ? <><circle cx="10.5" cy="11" r="7.5" /><path d="m16 16.5 8 8" /></> : <><path d="M3.5 7.5h19v20h-19z" transform="translate(0 -2)" /><path d="M9 11V5a4 4 0 0 1 8 0v6" /></>}
  </svg>;
}

/** Cabeçalho "Our Place": barra de anúncio escura com setas + cabeçalho claro com logo central. */
export function SnHeaderOurPlace({ store, onCart }: { store: StoreSettings; onCart?: (() => void) | undefined }) {
  useMarkActiveStore(store.id || null);
  useStoreFavicon(store.favicon_url);
  useUtmifyScripts(store.id || null);
  const cart = useCartCount(store.id);
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState(false);
  const [query, setQuery] = useState("");
  const productsFn = useServerFn(listActiveProducts);
  const { data: products = [], isPending, isError } = useQuery({ queryKey: ["header-search", store.id], enabled: search, queryFn: () => productsFn({ data: store.id ? { storeId: store.id } : {} }) });
  const [messageIndex, setMessageIndex] = useState(0);
  const cfg = headerConfig(store);
  const total = cfg.announcements.length;

  useEffect(() => {
    if (!cfg.announcement_enabled || total < 2) return;
    const timer = setInterval(() => setMessageIndex((i) => (i + 1) % total), 5000);
    return () => clearInterval(timer);
  }, [cfg.announcement_enabled, total]);

  const index = total ? messageIndex % total : 0;
  const prev = () => setMessageIndex((i) => (i - 1 + total) % total);
  const next = () => setMessageIndex((i) => (i + 1) % total);
  const theme = {
    "--ourplace-bar-bg": cfg.topbar_bg,
    "--ourplace-bar-text": cfg.topbar_text_color,
    "--ourplace-header-bg": cfg.header_bg,
    "--ourplace-header-ink": cfg.icon_color,
    "--ourplace-bar-height": store.header?.topbar_height === undefined ? undefined : `${cfg.topbar_height}px`,
    "--ourplace-header-height": store.header?.header_height === undefined ? undefined : `${cfg.header_height}px`,
  } as CSSProperties;

  return (
    <div className="ourplace-header" style={theme}>
      {cfg.announcement_enabled && total > 0 && (
        <div
          className="ourplace-announcement flex items-center justify-between font-sn-body font-medium"
        >
          <Button variant="ghost" size="icon" type="button" aria-label="Mensagem anterior" onClick={prev} className="ourplace-arrow">
            <ChevronLeft strokeWidth={1.6} />
          </Button>
          <p className="min-w-0 flex-1 text-center leading-tight">{cfg.announcements[index]}</p>
          <Button variant="ghost" size="icon" type="button" aria-label="Próxima mensagem" onClick={next} className="ourplace-arrow">
            <ChevronRight strokeWidth={1.6} />
          </Button>
        </div>
      )}

      <header data-store-palette={store.home?.palette_version} className="ourplace-main sticky top-0 z-30 font-sn-body">
        <div className="ourplace-main-row relative mx-auto flex max-w-[1200px] items-center justify-between">
          <div className="ourplace-spacer flex shrink-0 items-center justify-start">
            {cfg.show_menu && (
              <Button variant="ghost" size="icon" type="button" aria-label="Menu" onClick={() => setMenu(true)} className="ourplace-control ourplace-menu">
                <ReferenceIcon kind="menu" /><Menu className="ourplace-desktop-icon" size={22} strokeWidth={1.6} />
              </Button>
            )}
          </div>

          <StoreHomeLink store={store} aria-label={`Página inicial — ${store.name}`} className="ourplace-logo absolute left-1/2 max-w-[calc(100%-192px)] -translate-x-1/2">
            <HeaderLogo store={store} height={cfg.logo_size} centered />
          </StoreHomeLink>

          <div className="ourplace-actions flex shrink-0 items-center justify-end">
            {cfg.show_search && (
              <Button variant="ghost" size="icon" type="button" aria-label="Buscar" onClick={() => setSearch(true)} className="ourplace-control">
                <ReferenceIcon kind="search" /><Search className="ourplace-desktop-icon" size={20} strokeWidth={1.6} />
              </Button>
            )}
            {cfg.show_cart && (
              <Button variant="ghost" size="icon" type="button" aria-label="Sacola" onClick={onCart} className="ourplace-control relative">
                <ReferenceIcon kind="bag" /><ShoppingBag className="ourplace-desktop-icon" size={20} strokeWidth={1.6} />
                {cart > 0 && (
                  <span
                    className="ourplace-cart-count absolute right-0 top-0 grid size-4 place-items-center rounded-full text-[10px] font-bold"
                  >
                    {cart}
                  </span>
                )}
              </Button>
            )}
          </div>
        </div>
        <HeaderGradientLine header={store.header} storeId={store.id} />
      </header>

      {search && <div role="dialog" aria-modal="true" aria-label="Buscar produtos" className="ourplace-search fixed inset-0 z-50 overflow-y-auto p-5 font-sn-body">
        <div className="mx-auto max-w-xl">
          <div className="mb-5 flex items-center justify-between"><h2 className="text-lg font-semibold">Buscar produtos</h2><Button variant="ghost" size="icon" aria-label="Fechar busca" onClick={() => setSearch(false)}><X /></Button></div>
          <Input autoFocus aria-label="Pesquisar produtos" placeholder="Pesquisar produtos..." value={query} onChange={e => setQuery(e.target.value)} />
          {isPending ? <p className="py-5 text-sm">Carregando produtos…</p> : isError ? <p className="py-5 text-sm">Não foi possível carregar os produtos.</p> : <div className="mt-4 divide-y divide-border">
            {products.filter(p => `${p.title} ${p.name}`.toLocaleLowerCase("pt-BR").includes(query.toLocaleLowerCase("pt-BR"))).map(p => <Link key={p.id} to="/produto/$slug" params={{ slug: p.slug }} onClick={() => setSearch(false)} className="block py-4 text-sm">{p.title || p.name}</Link>)}
            {!products.some(p => `${p.title} ${p.name}`.toLocaleLowerCase("pt-BR").includes(query.toLocaleLowerCase("pt-BR"))) && <p className="py-5 text-sm">Nenhum produto encontrado.</p>}
          </div>}
        </div>
      </div>}

      <SnMenuDrawer store={store} open={menu} onClose={() => setMenu(false)} />
    </div>
  );
}
