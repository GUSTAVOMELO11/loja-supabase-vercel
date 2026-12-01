import type { CSSProperties } from "react";
import {
  COLLECTION_ICONS,
  DEFAULT_COLLECTION_ICON,
  DEFAULT_COLLECTION_ICON_COLOR,
} from "@/lib/collection-icons";
import { collectionIconName, resolveCollectionList } from "@/lib/collection-list";
import { collectionPath, type SectionLayout } from "@/lib/home-sections";
import type { HomeSettings, StoreSettings } from "@/lib/product-types";
import { CollectionLayout } from "./HomeCollectionSection";
import { LuminousHomeIcon } from './LuminousHomeIcon';
import './home-luminous-finish.css';

/** Lightweight category navigation: the existing catalog and destinations,
 * rendered as SVG circles. Product sections and their cards are independent. */
export function CleanCollectionList({
  home,
  storeSlug,
  device,
}: {
  home: HomeSettings;
  storeSlug: StoreSettings["slug"];
  device?: "mobile" | "desktop" | undefined;
}) {
  const collections = (home.collections ?? []).filter((collection) => collection.enabled);
  if (!collections.length || home.collection_cards_enabled === false) return null;
  const look = resolveCollectionList(home.collection_list);
  const iconColor = look.icon_color || home.collection_icon_color || DEFAULT_COLLECTION_ICON_COLOR;
  const scale = look.size / 100;
  const box = look.spacing / 100;
  const style = {
    background: look.background,
    color: look.text_color,
    boxShadow: `0 0 0 100vmax ${look.background}`,
    clipPath: "inset(0 -100vmax)",
    "--cl-accent": home.collection_icon_color || DEFAULT_COLLECTION_ICON_COLOR,
    "--cl-icon-bg": look.icon_background,
    "--cl-icon-color": iconColor,
    "--cl-separator": look.separator_color,
    "--cl-circle": `${68 * scale}px`,
    "--cl-glyph": `${32 * scale}px`,
    "--cl-label": `max(11px, calc(var(--collection-label-base, 12px) * ${scale}))`,
    "--cl-padding": `${12 * box}px`,
  } as CSSProperties;
  const layout = (desktop: boolean): SectionLayout => ({
    mode: look.layout,
    columns: Math.min(collections.length, desktop ? 6 : 3),
    rows: 1,
    gap: 0,
    arrows: false,
    dots: false,
    touch: true,
    autoplay: false,
    speed: 400,
    interval: 5000,
  });
  return (
    <section
      data-editor-section="home-collection"
      data-collection-list="clean"
      data-home-finish={look.finish==='luminous'?'luminous':undefined}
      data-separators={look.separators ? "true" : "false"}
      className="collection-list-clean mx-auto max-w-6xl px-4 py-8 md:px-6"
      style={style}
    >
      {look.show_title && look.title.trim() && (
        <h2
          className="collection-list-clean-title font-sn-display"
          style={{ fontSize: look.title_size }}
        >
          {look.title}
        </h2>
      )}
      {(device ? [device] : (["mobile", "desktop"] as const)).map((current) => (
        <div
          key={current}
          className={
            device
              ? "collection-list-clean-layout"
              : `collection-list-clean-layout ${current === "mobile" ? "md:hidden" : "hidden md:block"}`
          }
        >
          <CollectionLayout config={layout(current === "desktop")}>
            {collections.map((collection,index) => {
              const icon = collection.icon || DEFAULT_COLLECTION_ICON;
              const Icon = (COLLECTION_ICONS[icon] ?? COLLECTION_ICONS[DEFAULT_COLLECTION_ICON])!
                .Icon;
              const target = home.collections?.find(
                (item) => item.id === collection.link_collection_id,
              );
              const href =
                target && storeSlug
                  ? collectionPath(storeSlug, target)
                  : `#colecao-${collection.id}`;
              return (
                <a
                  key={collection.id}
                  href={href}
                  className="collection-list-clean-item"
                  data-collection-id={collection.id}
                  style={{'--home-shine-delay':`${index*0.55}s`} as CSSProperties}
                >
                  <span className="collection-list-clean-circle">
                    {look.finish==='luminous'?<LuminousHomeIcon Icon={Icon} color={iconColor} iconId={icon}/>:<Icon aria-hidden="true" data-collection-icon={icon} strokeWidth={1.7} />}
                  </span>
                  <span className="collection-list-clean-label">{collectionIconName(collection)}</span>
                </a>
              );
            })}
          </CollectionLayout>
        </div>
      ))}
    </section>
  );
}
