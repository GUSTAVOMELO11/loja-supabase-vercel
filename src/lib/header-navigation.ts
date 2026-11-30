import type { HomeCollection, MenuDrawerLink, StoreSettings } from "./product-types";
import { footerLinkHref } from "./store-footer";
import { canonicalStorefrontHref } from './storefront-urls';

/** Desktop and mobile resolve the same merchant-owned menu, including linked pages. */
export function resolveHeaderMenuLinks(
  links: MenuDrawerLink[],
  store: Pick<StoreSettings, "slug" | "pages"> & { home?: { collections?: HomeCollection[] } },
) {
  return links
    .map((link) =>
      link.page
        ? {
            ...link,
            href:
              footerLinkHref(
                {
                  id: link.page,
                  label: link.label,
                  target: "page",
                  page: link.page,
                  new_tab: false,
                  enabled: true,
                },
                store,
                store.home?.collections,
              ) ?? "",
          }
        : { ...link, href: canonicalStorefrontHref(link.href) },
    )
    .filter((link) => !link.hidden && link.label.trim() && link.href);
}
