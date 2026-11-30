import { describe, expect, it } from "vitest";
import { builtinPages, storePageSchema } from "./store-pages";
import { policyPopupPage, policyPopupsEnabled } from "./policy-links";
import type { StoreSettings } from "./product-types";
import { POLICY_PAGE_DEFAULTS } from "./policy-page";

const policies = {
  privacy: "Privacidade publicada",
  refund: "Reembolso publicado",
  shipping: "Entrega publicada",
  terms: "Termos publicados",
};
const store: Pick<StoreSettings, "id" | "slug" | "pages" | "policies" | "home"> = {
  id: "eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8",
  slug: "nova-loja",
  policies,
  pages: builtinPages({ policies }),
  home: {},
};

describe("published policy popups", () => {
  it("uses the current store's published page and preserves an explicit opt-out", () => {
    const page = store.pages?.find((page) => page.id === "refund");
    expect(
      policyPopupPage({ page: "refund", href: "/politica-de-reembolso?loja=nova-loja" }, store),
    ).toBe(page);
    expect(policyPopupPage({ href: "/politica-de-reembolso?loja=nova-loja" }, store)).toBe(page);
    expect(policyPopupsEnabled({ ...store, id: "other-store" })).toBe(false);
    expect(
      policyPopupsEnabled({
        ...store,
        home: { policy_page: { ...POLICY_PAGE_DEFAULTS, open_in_popup: false } },
      }),
    ).toBe(false);
  });
  it("leaves collection, tracking, external and new-tab destinations as ordinary links", () => {
    for (const link of [
      { page: "collection:c1", href: "/loja/nova-loja/colecao/cozinha" },
      { page: "tracking", href: "/rastrear-pedido?loja=nova-loja" },
      { href: "https://other.example/politica-de-reembolso" },
      { href: "/politica-de-reembolso?loja=another-store" },
      { page: "refund", href: "/politica-de-reembolso", newTab: true },
    ])
      expect(policyPopupPage(link, store)).toBeNull();
  });
  it("opens this store's published institutional content when opted in by the footer", () => {
    const page = storePageSchema.parse({ id: "about", name: "Sobre a Vivellar", title: "Sobre a Vivellar", slug: "sobre-a-vivellar", kind: "custom", blocks: [], style: {} });
    const withPage = { ...store, pages: [...store.pages!, page] };
    const href = "/loja/nova-loja/pagina/sobre-a-vivellar";
    expect(policyPopupPage({ page: page.id, href }, withPage)).toBeNull();
    expect(policyPopupPage({ page: page.id, href, includeCustomPages: true }, withPage)).toBe(page);
    expect(policyPopupPage({ href, includeCustomPages: true }, withPage)).toBe(page);
    for (const link of [
      { page: page.id, href: "/loja/outra/pagina/sobre-a-vivellar" },
      { page: page.id, href: "https://other.example/loja/nova-loja/pagina/sobre-a-vivellar" },
      { page: "unpublished", href },
      { page: "tracking", href: "/rastrear-pedido?loja=nova-loja" },
      { page: page.id, href, newTab: true },
    ]) expect(policyPopupPage({ ...link, includeCustomPages: true }, withPage)).toBeNull();
    expect(policyPopupPage({ page: page.id, href, includeCustomPages: true }, { ...withPage, home: { policy_page: { ...POLICY_PAGE_DEFAULTS, open_in_popup: false } } })).toBeNull();
  });
});
