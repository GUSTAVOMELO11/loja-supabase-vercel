import { describe, expect, it } from "vitest";
import { resolveHeaderMenuLinks } from "./header-navigation";
import type { MenuDrawerLink } from "./product-types";

const store = {
  slug: "nova-loja",
  home: {
    collections: [
      {
        id: "kitchen",
        title: "Utensílios de Cozinha",
        enabled: true,
        product_ids: [],
        slug: "utensilios-de-cozinha",
      },
    ],
  },
};

describe("shared header navigation", () => {
  it('updates saved legacy home/collection links without changing copy, order or stored configuration', () => {
    const links = [{ label: 'Início', href: '/loja/nova-loja' }, { label: 'Ofertas', href: '/loja/nova-loja/colecao/ofertas?utm_source=x' }];
    expect(resolveHeaderMenuLinks(links, store).map(link => link.href)).toEqual(['/', '/colecao/ofertas?utm_source=x']);
    expect(links[0]?.href).toBe('/loja/nova-loja');
  });
  it("preserves merchant order, copy and destinations without mutating hidden items", () => {
    const links: MenuDrawerLink[] = [
      { label: "Página inicial", href: "/" },
      { label: "Fornecedor", href: "https://example.com" },
      { label: "Oculto", href: "/hidden", hidden: true },
      { label: " ", href: "/empty-label" },
      { label: "Sem destino", href: "" },
    ];
    const original = structuredClone(links);
    expect(resolveHeaderMenuLinks(links, store)).toEqual(links.slice(0, 2));
    expect(links).toEqual(original);
  });

  it("uses current-store pages and collections and omits removed destinations", () => {
    const links: MenuDrawerLink[] = [
      { label: "Utensílios", href: "/stale", page: "collection:kitchen" },
      { label: "Política de entrega", href: "/stale", page: "shipping" },
      { label: "Coleção removida", href: "/stale", page: "collection:missing" },
      { label: "Página removida", href: "/stale", page: "missing-page" },
    ];
    expect(resolveHeaderMenuLinks(links, store).map((link) => [link.label, link.href])).toEqual([
      ["Utensílios", "/colecao/utensilios-de-cozinha"],
      ["Política de entrega", "/politica-de-entrega?loja=nova-loja"],
    ]);
    expect(links[0]?.href).toBe("/stale");
  });
});
