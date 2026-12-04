import { canonicalStorefrontHref } from '@/lib/storefront-urls';
import { applyStorePalette, storePaletteVars } from '@/lib/store-palette';
import { prepareStoreInfoBadges } from '@/lib/info-badges';
import { prepareStoreAssistance } from '@/lib/service-assistance';
import type React from "react";
import { cartDrawerClean, openSideCart } from "@/lib/cart-drawer";
import { SideCartHost } from "./SideCartHost";
import { ChevronLeft, ChevronRight, ShieldCheck, Truck, BadgeCheck, Headphones } from "lucide-react";
import { useEffect, useState } from "react";

import { StoreFooter } from "@/components/store/StoreFooter";
import type { HomeBanner, HomeSettings, Product, StoreSettings } from "@/lib/product-types";
import { BANNER_FORMATS, bannerConnectionOrigin, bannersForDevice, resolveBannerImages } from "@/lib/banner-formats";
import { storefrontBanners } from '@/lib/storefront-banners';
import { Button } from "@/components/ui/button";
import { orderedHomeIds, homeSectionVisible, collectionPath, collectionCardMetrics } from "@/lib/home-sections";
import { HomeCollectionSection } from "./HomeCollectionSection";
import { CleanCollectionList } from './CleanCollectionList';
import { collectionIconName } from '@/lib/collection-list';
import { FeaturedProductsSection } from "./FeaturedProductsSection";
import { InfoBadgesSection } from "./InfoBadgesSection";
import { IconBenefitsSection } from "./IconBenefitsSection";
import { ServiceLocatorSection } from "./ServiceLocatorSection";
import { TestimonialsSection } from "./TestimonialsSection";
import { CompleteProductCard } from "./CompleteProductCard";
import { HomeMarquee } from "./HomeMarquee";
import { homeAfterBanner, resolveBannerLayout } from '@/lib/home-banner-layout';
import { SnHeader } from "./SnHeader";
import { StoreTypography } from "./StoreTypography";
import { COLLECTION_ICONS, DEFAULT_COLLECTION_ICON, DEFAULT_COLLECTION_ICON_COLOR } from "@/lib/collection-icons";

export type HomeProduct = {
  id: string;
  slug: string;
  title: string;
  price: number;
  previous_price: number;
  created_at?: string | null;
  subtitle?: string | null;
  media: Product["media"];
  shipping?: Product["shipping"];
  /** Usados só pelo Modelo 4 (avaliações e desconto Pix do próprio produto). */
  rating?: number | string | null;
  reviews_count?: number | null;
  display?: Product["display"] | null;
  sections?: Product["sections"] | null;
};

export const DEFAULT_HOME: Required<Pick<HomeSettings, "marquee_enabled" | "marquee_items" | "marquee_bg" | "marquee_text" | "collection_enabled" | "collection_title" | "benefits_enabled" | "benefits">> = {
  marquee_enabled: true,
  marquee_items: ["Frete grátis para todo o Brasil", "Compra 100% segura", "5% de desconto no Pix"],
  marquee_bg: "#111111",
  marquee_text: "#ffffff",
  collection_enabled: true,
  collection_title: "Mais vendidos",
  benefits_enabled: true,
  benefits: [
    { title: "Frete grátis", text: "Entrega para todo o Brasil" },
    { title: "Compra segura", text: "Seus dados protegidos" },
    { title: "Garantia", text: "Produtos com qualidade garantida" },
    { title: "Atendimento", text: "Suporte rápido e humano" },
  ],
};

/** Collections saved in the editor; without any saved list, keeps the legacy single grid with every active product. */
export function resolveCollections(home: HomeSettings, products: HomeProduct[]) {
  if (!home.collections) return home.collection_enabled === false ? [] : [{ id: "legacy", title: home.collection_title ?? "Mais vendidos", items: products }];
  const byId = new Map(products.map((p) => [p.id, p]));
  return home.collections.filter((c) => c.enabled).map((c) => ({ id: c.id, title: c.title, items: c.product_ids.map((id) => byId.get(id)).filter((p): p is HomeProduct => !!p) }));
}

const BENEFIT_ICONS = [Truck, ShieldCheck, BadgeCheck, Headphones];

export function SnHome({ store: inputStore, products, bannerDevice, preview = false }: { store: StoreSettings; products: HomeProduct[]; bannerDevice?: "mobile" | "desktop" | undefined; preview?: boolean }) {
  const store = prepareStoreAssistance(prepareStoreInfoBadges(applyStorePalette(inputStore)));
  const home = { ...DEFAULT_HOME, ...(store.home ?? {}) };
  const cleanCart = cartDrawerClean(store.home?.cart_drawer) && !preview;
  const bannerLayout = resolveBannerLayout(home);
  const sectionIds = orderedHomeIds(home).filter(id => homeSectionVisible(home, id));
  const bannerSpacingStyle = {
    '--hb-sides-m': `${bannerLayout.mobile.sides}px`, '--hb-sides-d': home.banner_layout?.desktop?.sides === undefined ? undefined : `${bannerLayout.desktop.sides}px`,
    '--hb-top-m': `${bannerLayout.mobile.top}px`, '--hb-top-d': `${bannerLayout.desktop.top}px`,
    '--hb-bottom-m': `${home.banner_layout?.mobile?.bottom ?? 0}px`, '--hb-bottom-d': `${home.banner_layout?.desktop?.bottom ?? 0}px`,
  } as React.CSSProperties;
  const savedBanners = (home.banners ?? (store.banner_url ? [{ image: store.banner_url, link: store.banner_link ?? undefined }] : [])).filter(b => { const i = resolveBannerImages(b); return i.desktop || i.mobile; });
  const bannerOrigin = !preview && sectionIds[0] === 'home-banner' ? bannerConnectionOrigin(savedBanners) : undefined;
  const banners = storefrontBanners(savedBanners, store.id, preview);

  return (
    <div className="min-h-screen bg-background font-sn-body text-sn-ink" data-store-typography="" data-store-palette={store.home?.palette_version} style={storePaletteVars(store)}>
      {bannerOrigin && <link rel="preconnect" href={bannerOrigin} />}
      <StoreTypography typography={home.typography} checkout={home.new_checkout} />
      <SnHeader store={store} {...(cleanCart ? { onCart: openSideCart } : {})} />
      {cleanCart && <SideCartHost store={store} config={store.home?.cart_drawer} />}
      <main>{sectionIds.map((sectionId, sectionIndex) => {
        if (!homeSectionVisible(home, sectionId)) return null;
        const custom=home.sections?.find(s=>s.id===sectionId);
        if(custom?.type==='featured-products')return <FeaturedProductsSection key={custom.id} section={custom} products={products} preview={preview}/>;
        if(custom?.type==='info-badges')return <InfoBadgesSection key={custom.id} section={custom} device={bannerDevice} preview={preview}/>;
        if(custom?.type==='icon-benefits')return <IconBenefitsSection key={custom.id} section={custom} device={bannerDevice}/>;
        if(custom?.type==='service-locator')return <ServiceLocatorSection key={custom.id} section={custom} storeId={store.id} preview={preview}/>;
        if(custom?.type==='testimonials')return <TestimonialsSection key={custom.id} section={custom} storeId={store.id} products={products} device={bannerDevice} preview={preview}/>;
        if(custom)return <HomeCollectionSection key={custom.id} section={custom} store={store} products={products} device={bannerDevice} preview={preview}/>;
        return <div key={sectionId}>
        {sectionId === "home-banner" && <>
        <section data-editor-section="home-banner" className="home-banner-section" style={bannerSpacingStyle} data-ticker-next={sectionIds[sectionIndex + 1] === 'home-marquee' && home.marquee_enabled ? 'true' : 'false'}>
          <BannerCarousel banners={banners} storeName={store.name} device={bannerDevice} critical={sectionIndex === 0 && !preview} />
        </section>

        </>}
        {sectionId === "home-marquee" && home.marquee_enabled && <HomeMarquee home={sectionIds[sectionIndex - 1] === 'home-banner' ? homeAfterBanner(home) : home} bg={home.marquee_bg} text={home.marquee_text} />}

        {sectionId === "home-collection" && <>
        {home.collection_cards_enabled !== false && home.collections && home.collections.some((c) => c.enabled) && (
          home.collection_list?.model === 'clean' ? <CleanCollectionList home={home} storeSlug={store.slug} device={bannerDevice} /> :
          <section data-editor-section="home-collection" className="mx-auto max-w-6xl px-4 pt-8 md:px-6">
            <div className={home.collection_cards_layout === "carousel" ? "-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] md:mx-0 md:px-0 [&>a]:w-[42%] [&>a]:shrink-0 [&>a]:snap-start md:[&>a]:w-[23%]" : "grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-5"}>
              {home.collections.filter((c) => c.enabled).map((c) => {
                const color = home.collection_icon_color || DEFAULT_COLLECTION_ICON_COLOR;
                const Icon = (COLLECTION_ICONS[c.icon ?? ""] ?? COLLECTION_ICONS[DEFAULT_COLLECTION_ICON])?.Icon;
                const target = home.collections?.find((t) => t.id === c.link_collection_id);
                const href = target && store.slug ? collectionPath(store.slug, target) : `#colecao-${c.id}`;
                const box = home.collection_card_box ?? 100;
                const size = home.collection_card_size ?? 100;
                const m = collectionCardMetrics(size, box);
                return (
                  <a key={c.id} href={href} style={{ borderRadius: home.collection_card_radius ?? 16, borderWidth: home.collection_card_border ?? 1, padding: `${m.paddingY}px ${m.paddingX}px`, minHeight: m.minHeight, gap: m.gap }} className="flex flex-col items-center justify-center border-sn-line bg-card text-center shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md">
                    <span className="grid place-items-center rounded-full text-primary-foreground" style={{ width: m.iconCircle, height: m.iconCircle, background: `linear-gradient(135deg, ${color}, ${color}cc)`, boxShadow: `0 6px 16px -6px ${color}99` }}>{Icon && <Icon size={m.iconGlyph} strokeWidth={2} />}</span>
                    <span className="font-bold leading-tight" style={{ fontSize: m.fontSize }}>{collectionIconName(c)}</span>
                  </a>
                );
              })}
            </div>
          </section>
        )}

        {!home.collections && resolveCollections(home, products).map((c, idx) => (
          <section key={c.id} id={`colecao-${c.id}`} data-editor-section="home-collection" className="mx-auto max-w-6xl px-4 py-8 md:px-6">
            <h2 className="font-sn-display text-xl font-bold md:text-2xl">{c.title}</h2>
            <div className="mt-1 h-1 w-16 rounded-full bg-sn-ink" />
            {c.items.length ? (
              <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-5">
                {c.items.map((p) => <CompleteProductCard key={p.id} product={p} store={store} preview={preview} />)}
              </div>
            ) : (
              <p className="mt-5 text-sm text-muted-foreground">{idx === 0 && !products.length ? "Nenhum produto ativo nesta loja." : "Nenhum produto nesta coleção."}</p>
            )}
          </section>
        ))}

        </>}
        {sectionId === "home-benefits" && home.benefits_enabled && home.benefits.length > 0 && (
          <section data-editor-section="home-benefits" className="border-t border-sn-line bg-sn-panel">
            <div className="mx-auto grid max-w-6xl grid-cols-2 gap-4 px-4 py-8 md:grid-cols-4 md:px-6">
              {home.benefits.map((b, i) => {
                const Icon = BENEFIT_ICONS[i % BENEFIT_ICONS.length] ?? Truck;
                return (
                  <div key={i} className="flex items-start gap-3">
                    <Icon size={22} className="mt-0.5 shrink-0" />
                    <div>
                      <p className="text-[13.5px] font-bold">{b.title}</p>
                      <p className="text-[12px] text-muted-foreground">{b.text}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}
        </div>;
      })}</main>
      <StoreFooter store={store} />
    </div>
  );
}

function BannerCarousel({ banners, storeName, device, critical = false }: { banners: HomeBanner[]; storeName: string; device?: "mobile" | "desktop" | undefined; critical?: boolean }) {
  if (!banners.length) return <BannerDeviceCarousel banners={banners} storeName={storeName} device={device} />;
  if (device) return <BannerDeviceCarousel banners={bannersForDevice(banners, device)} storeName={storeName} device={device} emptyHidden critical={critical} />;
  return <><div className="md:hidden"><BannerDeviceCarousel banners={bannersForDevice(banners, 'mobile')} storeName={storeName} device="mobile" responsive emptyHidden critical={critical} /></div><div className="hidden md:block"><BannerDeviceCarousel banners={bannersForDevice(banners, 'desktop')} storeName={storeName} device="desktop" responsive emptyHidden critical={critical} /></div></>;
}

function BannerDeviceCarousel({ banners, storeName, device, emptyHidden=false, responsive=false, critical=false }: { banners: HomeBanner[]; storeName: string; device?: "mobile" | "desktop" | undefined; emptyHidden?: boolean; responsive?: boolean; critical?: boolean }) {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (banners.length < 2) return;
    const t = setInterval(() => setIndex((i) => (i + 1) % banners.length), 5000);
    return () => clearInterval(t);
  }, [banners.length]);
  if (!banners.length) {
    if (emptyHidden) return null;
    return (
      <div className="grid aspect-[16/7] place-items-center rounded-2xl bg-sn-panel text-center">
        <div>
          <p className="font-sn-display text-2xl font-bold md:text-4xl">{storeName}</p>
          <p className="mt-1 text-sm text-muted-foreground">Adicione um banner no Editor Visual</p>
        </div>
      </div>
    );
  }
  const current = banners[Math.min(index, banners.length - 1)];
  if (!current) return null;
  const images = resolveBannerImages(current);
  // Each device shows only its own image at its natural proportion (no reserved height, no cross-fill).
  const showDesktop = !!images.desktop && device !== "mobile";
  const showMobile = !!images.mobile && device !== "desktop";
  if (!showDesktop && !showMobile) return null;
  const initialImages = resolveBannerImages(banners[0]!);
  const priority = critical && index === 0 ? { loading: 'eager' as const, fetchPriority: 'high' as const } : {};
  const img = <>
    {critical && initialImages.desktop && device !== 'mobile' && <link rel="preload" as="image" href={initialImages.desktop} media={responsive ? '(min-width: 768px)' : undefined} fetchPriority="high" />}
    {critical && initialImages.mobile && device !== 'desktop' && <link rel="preload" as="image" href={initialImages.mobile} media={responsive ? '(max-width: 767px)' : undefined} fetchPriority="high" />}
    {showDesktop && <picture><source media={responsive ? "(min-width: 768px)" : undefined} srcSet={images.desktop} /><img {...priority} src={responsive ? "data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=" : images.desktop} alt={storeName} decoding="async" className={`${device ? "block" : "hidden md:block"} h-auto w-full rounded-lg`} /></picture>}
    {showMobile && <picture><source media={responsive ? "(max-width: 767px)" : undefined} srcSet={images.mobile} /><img {...priority} src={responsive ? "data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=" : images.mobile} alt={storeName} decoding="async" className={`${device ? "block" : "block md:hidden"} h-auto w-full rounded-lg`} /></picture>}
  </>;
  if (!device && (!images.desktop || !images.mobile)) {
    // Hide the whole slider on the device that has no specific image.
    return <div className={images.desktop ? "hidden md:block" : "md:hidden"}>{renderShell(img)}</div>;
  }
  return renderShell(img);
  function renderShell(img: React.ReactNode) {
    const link = current?.link;
    return (
    <div className="relative">
      {link ? <a href={canonicalStorefrontHref(link)}>{img}</a> : img}
      {banners.length > 1 && (
        <>
          <Button variant="ghost" size="icon" type="button" aria-label="Banner anterior" onClick={() => setIndex((i) => (i - 1 + banners.length) % banners.length)} className="absolute left-2 top-1/2 size-9 -translate-y-1/2 rounded-full bg-background/80 shadow"><ChevronLeft size={18} /></Button>
          <Button variant="ghost" size="icon" type="button" aria-label="Próximo banner" onClick={() => setIndex((i) => (i + 1) % banners.length)} className="absolute right-2 top-1/2 size-9 -translate-y-1/2 rounded-full bg-background/80 shadow"><ChevronRight size={18} /></Button>
          <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5">
             {banners.map((_, i) => <span key={i} className={`h-1.5 rounded-full bg-background transition-all ${i === Math.min(index, banners.length - 1) ? "w-5" : "w-1.5 opacity-60"}`} />)}
          </div>
        </>
      )}
    </div>
  );
  }
}
