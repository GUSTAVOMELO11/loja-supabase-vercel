import type { StoreSettings } from "./product-types";
import { BUILTIN_PAGES, builtinPages, pageHref } from "./store-pages";

type PolicyStore = Pick<StoreSettings, "id" | "slug" | "pages" | "policies" | "home">;

export function policyPopupsEnabled(store: Pick<StoreSettings, "id" | "home">) {
  return (
    store.home?.policy_page?.open_in_popup ?? store.id === "eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8"
  );
}

/** Footer links may also open published custom content. Functional destinations
 * and links outside the current store keep their normal navigation. */
export function policyPopupPage(
  link: { page?: string | undefined; href: string; newTab?: boolean; includeCustomPages?: boolean },
  store: PolicyStore,
) {
  if (!policyPopupsEnabled(store) || link.newTab) return null;
  if (!/^\/(?!\/)/.test(link.href)) return null;
  const parsed = new URL(link.href, "https://store.invalid");
  if (parsed.origin !== "https://store.invalid") return null;
  if (parsed.searchParams.has("loja") && parsed.searchParams.get("loja") !== store.slug)
    return null;
  let id = link.page;
  if (!id) {
    id = BUILTIN_PAGES.find((p) => p.kind === "policy" && `/${p.slug}` === parsed.pathname)?.id;
    if (!id && link.includeCustomPages) id = store.pages?.find((p) => p.kind === "custom" && pageHref(p, store.slug) === parsed.pathname)?.id;
  }
  const published = store.pages?.find((p) => p.id === id);
  if (published) {
    if (new URL(pageHref(published, store.slug), "https://store.invalid").pathname !== parsed.pathname) return null;
    return published.kind === "policy" || (link.includeCustomPages && published.kind === "custom") ? published : null;
  }
  if (!BUILTIN_PAGES.some((p) => p.id === id && p.kind === "policy" && `/${p.slug}` === parsed.pathname)) return null;
  return builtinPages(store).find((p) => p.id === id) ?? null;
}
