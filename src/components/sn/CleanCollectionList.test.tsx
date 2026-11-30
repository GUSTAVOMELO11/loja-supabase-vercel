import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { CleanCollectionList } from "./CleanCollectionList";
import { applyCollectionListModel } from "@/lib/collection-list";
import type { HomeSettings } from "@/lib/product-types";

vi.mock("embla-carousel-react", () => ({ default: () => [null, null] }));
const home = applyCollectionListModel(
  {
    collections: [
      { id: "camera", title: "Câmeras de Segurança", enabled: true, product_ids: [] },
      { id: "best", title: "Mais Vendidos", enabled: true, product_ids: [] },
      { id: "furniture", title: "Móveis e Decoração", enabled: true, product_ids: [] },
      { id: "hidden", title: "Coleção oculta", enabled: false, product_ids: [] },
    ],
  },
  "clean",
);

describe("Clean collection list", () => {
  it("uses custom icon names and falls back for blank names while retaining collection destinations and catalog titles", () => {
    const collections = home.collections!.map(collection => collection.id === 'camera' ? { ...collection, icon_label: '  Proteja sua casa  ', link_collection_id: 'best' } : { ...collection, icon_label: '   ' });
    render(<CleanCollectionList home={{ ...home, collections }} storeSlug="nova-loja" device="mobile" />);
    expect(screen.getByRole('link', { name: 'Proteja sua casa' })).toHaveAttribute('href', '/colecao/best');
    expect(screen.getByRole('link', { name: 'Mais Vendidos' })).toBeInTheDocument();
    expect(collections[0]?.title).toBe('Câmeras de Segurança');
    expect(collections[0]?.product_ids).toEqual(home.collections?.[0]?.product_ids);
  });
  it("renders the real names and destinations with category-specific SVGs and no image requests", () => {
    const { container } = render(
      <CleanCollectionList home={home} storeSlug="praxis" device="mobile" />,
    );
    expect(screen.getByRole("heading", { name: "Explore por categoria" })).toBeInTheDocument();
    expect(screen.getAllByRole("link")).toHaveLength(3);
    expect(screen.getByRole("link", { name: "Câmeras de Segurança" })).toHaveAttribute(
      "href",
      "#colecao-camera",
    );
    expect(screen.getByRole("link", { name: "Mais Vendidos" })).toHaveAttribute(
      "href",
      "#colecao-best",
    );
    expect(screen.queryByRole("link", { name: "Coleção oculta" })).toBeNull();
    expect(
      [...container.querySelectorAll("[data-collection-icon]")].map((el) =>
        el.getAttribute("data-collection-icon"),
      ),
    ).toEqual(["cctv", "flame", "armchair"]);
    expect(container.querySelector("img")).toBeNull();
  });
  it("respects title, separator and color preferences without changing collection labels", () => {
    const custom: HomeSettings = {
      ...home,
      collection_list: {
        ...home.collection_list,
        show_title: false,
        separators: false,
        background: "#123456",
      },
    };
    const { container } = render(
      <CleanCollectionList home={custom} storeSlug="praxis" device="mobile" />,
    );
    expect(screen.queryByRole("heading")).toBeNull();
    expect(container.querySelector("section")).toHaveAttribute("data-separators", "false");
    expect(container.querySelector("section")).toHaveStyle({ background: "#123456" });
    expect(screen.getByRole("link", { name: "Móveis e Decoração" })).toBeInTheDocument();
  });
  it("does not restore a disabled or empty collection navigation", () => {
    const disabled = render(
      <CleanCollectionList
        home={{ ...home, collection_cards_enabled: false }}
        storeSlug="praxis"
      />,
    );
    expect(disabled.container).toBeEmptyDOMElement();
    disabled.unmount();
    const empty = render(
      <CleanCollectionList home={{ ...home, collections: [] }} storeSlug="praxis" />,
    );
    expect(empty.container).toBeEmptyDOMElement();
  });
});
