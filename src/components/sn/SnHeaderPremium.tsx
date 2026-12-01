import { HeaderGradientLine } from "@/components/sn/HeaderGradientLine";
import { useState, type CSSProperties } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Menu, Search, ShoppingCart, Truck, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { listActiveProducts } from "@/lib/store.functions";
import { useCartCount } from "@/lib/checkout-store";
import { useMarkActiveStore } from "@/lib/pix-orders";
import { COLLECTION_ICONS } from "@/lib/collection-icons";
import { premiumHeaderConfig } from "@/lib/header-premium";
import { storePaletteVars } from "@/lib/store-palette";
import type { StoreSettings } from "@/lib/product-types";
import { StoreHomeLink } from "@/components/store/StoreBranding";
import { HeaderLogo } from "./HeaderLogo";
import { SnMenuDrawer } from "./SnMenuDrawer";
import { SnDesktopNavigation } from "./SnDesktopNavigation";
import "./premium-desktop-header.css";
import "./premium-glass-header.css";

export function SnHeaderPremium({
  store,
  onCart,
}: {
  store: StoreSettings;
  onCart?: (() => void) | undefined;
}) {
  useMarkActiveStore(store.id || null);
  const cart = useCartCount(store.id);
  const cfg = premiumHeaderConfig(store.header, store.id);
  const themedDialog = store.home?.palette_version === "florita-wine-cream-v1";
  const [menu, setMenu] = useState(false);
  const [account, setAccount] = useState(false);
  const [search, setSearch] = useState(false);
  const [query, setQuery] = useState("");
  const productsFn = useServerFn(listActiveProducts);
  const {
    data: products = [],
    isPending,
    isError,
  } = useQuery({
    queryKey: ["header-search", store.id],
    enabled: search && !!store.id,
    queryFn: () => productsFn({ data: { storeId: store.id } }),
  });
  const results = products.filter((p) =>
    `${p.title} ${p.name}`
      .toLocaleLowerCase("pt-BR")
      .includes(query.trim().toLocaleLowerCase("pt-BR")),
  );
  const LeadingIcon = COLLECTION_ICONS[cfg.search_leading_icon]?.Icon;
  const theme = {
    "--premium-bg": cfg.background,
    "--premium-background-image": cfg.background_image,
    backgroundImage: cfg.background_image,
    "--premium-ink": cfg.icon_color,
    "--premium-search-bg": cfg.search_bg,
    "--premium-search-button": cfg.search_button_bg,
    "--premium-search-icon": cfg.search_icon_color,
    "--premium-row-height": `${cfg.row_height}px`,
    "--premium-logo-filter": cfg.logo_filter,
  } as CSSProperties;

  return (
    <div
      data-store-id={store.id}
      data-store-palette={store.home?.palette_version}
      data-desktop-layout={cfg.desktop_layout}
      data-header-surface={cfg.surface}
      data-header-gradient={cfg.background_image ? 'true' : undefined}
      data-logo-glow={cfg.logo_glow ? 'true' : undefined}
      className="premium-header premium-glass-surface font-sn-body"
      style={theme}
    >
      {cfg.surface === "luminous" && <span className="premium-header-shine" aria-hidden="true" />}
      <header
        data-store-palette={store.home?.palette_version}
        className="premium-header-shell premium-glass-content mx-auto max-w-[1200px] px-[15px] pb-[10px]"
      >
        <div className="premium-header-row flex items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Menu"
            onClick={() => setMenu(true)}
            className="premium-header-control premium-menu"
          >
            <Menu size={22} strokeWidth={1.6} />
          </Button>
          <StoreHomeLink
            store={store}
            className={`premium-header-logo min-w-0 flex-1 ${cfg.logo_position === "center" ? "premium-logo-center" : ""}`}
          >
            <HeaderLogo store={store} height={store.header?.logo_size ?? 28} />
          </StoreHomeLink>
          <div className="premium-header-actions flex shrink-0 items-center">
            {cfg.desktop_layout === "reference" && cfg.show_search && (
              <Button
                variant="ghost"
                size="icon"
                aria-label="Buscar produtos"
                onClick={() => setSearch(true)}
                className="premium-header-control premium-soft premium-desktop-search"
              >
                <Search size={21} strokeWidth={1.9} />
              </Button>
            )}
            {cfg.show_tracking && (
              <Button
                asChild
                variant="ghost"
                size="icon"
                className="premium-header-control premium-soft"
              >
                <Link
                  to="/rastrear-pedido"
                  search={{ loja: store.slug || undefined }}
                  aria-label="Rastrear pedido"
                >
                  <Truck size={21} strokeWidth={1.9} />
                </Link>
              </Button>
            )}
            {cfg.show_account && (
              <Button
                variant="ghost"
                size="icon"
                aria-label="Minha conta"
                onClick={() => setAccount(true)}
                className="premium-header-control premium-soft"
              >
                <UserRound size={21} strokeWidth={1.9} />
              </Button>
            )}
            {cfg.show_cart && (
              <Button
                variant="ghost"
                aria-label="Carrinho"
                onClick={onCart}
                className="premium-header-control premium-soft premium-cart relative"
                style={{ "--premium-cart-ink": cfg.cart_color } as CSSProperties}
              >
                <ShoppingCart size={21} strokeWidth={1.9} />
                {cart > 0 && (
                  <span className="premium-cart-count absolute grid place-items-center rounded-full font-bold">
                    {cart}
                  </span>
                )}
              </Button>
            )}
          </div>
        </div>
        {cfg.show_search && (
          <form
            role="search"
            className="premium-search flex items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              setSearch(true);
            }}
          >
            {LeadingIcon && (
              <LeadingIcon
                size={18}
                className="premium-leading-icon ml-1 shrink-0"
                aria-hidden="true"
              />
            )}
            <input
              aria-label="Pesquisar produtos"
              type="search"
              autoComplete="off"
              name="store-product-search"
              placeholder={cfg.search_placeholder}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="min-w-0 flex-1 bg-transparent text-[12px] outline-none"
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Buscar produtos"
              onClick={() => setSearch(true)}
              className="premium-search-submit"
            >
              <Search size={20} strokeWidth={1.9} />
            </Button>
          </form>
        )}
        {cfg.desktop_layout === "reference" && <SnDesktopNavigation store={store} />}
      </header>
      <HeaderGradientLine header={store.header} storeId={store.id} />
      <Dialog open={search} onOpenChange={setSearch}>
        <DialogContent className="max-h-[80dvh] overflow-y-auto" data-store-typography={themedDialog ? "" : undefined} data-store-palette={themedDialog ? store.home?.palette_version : undefined} style={themedDialog ? storePaletteVars(store) : undefined}>
          <DialogTitle>Buscar produtos</DialogTitle>
          <DialogDescription className="sr-only">
            Resultados da pesquisa nesta loja
          </DialogDescription>
          <input
            autoFocus
            aria-label="Pesquisar nos resultados"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={cfg.search_placeholder}
            className="w-full rounded-md border border-input bg-background p-3 text-sm"
          />
          {isPending ? (
            <p className="text-sm">Carregando produtos…</p>
          ) : isError ? (
            <p className="text-sm">Não foi possível carregar os produtos.</p>
          ) : (
            <div className="divide-y divide-border">
              {results.map((p) => (
                <Link
                  key={p.id}
                  to="/produto/$slug"
                  params={{ slug: p.slug }}
                  onClick={() => setSearch(false)}
                  className="block py-4 text-sm"
                >
                  {p.title || p.name}
                </Link>
              ))}
              {!results.length && <p className="py-4 text-sm">Nenhum produto encontrado.</p>}
            </div>
          )}
        </DialogContent>
      </Dialog>
      <Dialog open={account} onOpenChange={setAccount}>
        <DialogContent data-store-typography={themedDialog ? "" : undefined} data-store-palette={themedDialog ? store.home?.palette_version : undefined} style={themedDialog ? storePaletteVars(store) : undefined}>
          <DialogTitle>Minha conta</DialogTitle>
          <DialogDescription>Acompanhe suas compras</DialogDescription>
          <Button asChild variant="outline">
            <Link to="/rastrear-pedido" search={{ loja: store.slug || undefined }}>
              Rastrear meus pedidos
            </Link>
          </Button>
        </DialogContent>
      </Dialog>
      <SnMenuDrawer store={store} open={menu} onClose={() => setMenu(false)} />
    </div>
  );
}
