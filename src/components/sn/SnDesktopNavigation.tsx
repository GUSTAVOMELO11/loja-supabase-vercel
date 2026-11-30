import type { StoreSettings } from "@/lib/product-types";
import { resolveHeaderMenuLinks } from "@/lib/header-navigation";
import { defaultDrawer } from "./SnMenuDrawer";
import { PolicyLink } from "@/components/store/PolicyLink";

export function SnDesktopNavigation({ store }: { store: StoreSettings }) {
  const drawer = defaultDrawer(store);
  const groups = [
    { label: drawer.tab1_label, links: resolveHeaderMenuLinks(drawer.tab1_links, store) },
    { label: drawer.tab2_label, links: resolveHeaderMenuLinks(drawer.tab2_links, store) },
  ].filter((group) => group.links.length);
  if (!groups.length) return null;
  return (
    <nav className="premium-desktop-nav" aria-label="Menu principal">
      {groups.map((group, index) => (
        <ul className="premium-desktop-nav-group" aria-label={group.label} key={index}>
          {group.links.map((link, i) => (
            <li key={i}>
              <PolicyLink
                store={store}
                pageId={link.page}
                href={link.href}
                target={/^https?:\/\//.test(link.href) ? "_blank" : undefined}
                rel={/^https?:\/\//.test(link.href) ? "noopener noreferrer" : undefined}
              >
                {link.label}
              </PolicyLink>
            </li>
          ))}
        </ul>
      ))}
    </nav>
  );
}
