import { useState } from "react";
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { HeaderMenuDestination } from "./HeaderMenuDestination";
import type { MenuDrawerLink } from "@/lib/product-types";
import { resolveHeaderMenuLinks } from "@/lib/header-navigation";

const collections = ["Câmeras", "Mais Vendidos", "Móveis e Decoração", "Utensílios de Cozinha"].map(
  (title, index) => ({
    id: `c${index}`,
    title,
    slug: `colecao-${index}`,
    enabled: true,
    product_ids: [],
  }),
);
function Harness({ label = "Novo item" }: { label?: string }) {
  const [link, setLink] = useState<MenuDrawerLink>({ label, href: "/" });
  return (
    <>
      <HeaderMenuDestination
        link={link}
        collections={collections}
        onChange={(patch) => setLink((previous) => ({ ...previous, ...patch }))}
      />
      <output data-testid="link">{JSON.stringify(link)}</output>
    </>
  );
}

describe("header collection selection", () => {
  it("lists all four existing collections and saves their stable destination with the matching label", () => {
    render(<Harness />);
    fireEvent.change(screen.getByLabelText("Tipo de destino"), { target: { value: "collection" } });
    const select = screen.getByLabelText("Coleção do menu") as HTMLSelectElement;
    expect([...select.options].map((option) => option.text)).toEqual(
      collections.map((c) => c.title),
    );
    fireEvent.change(select, { target: { value: "collection:c3" } });
    const link = JSON.parse(screen.getByTestId("link").textContent ?? "null") as MenuDrawerLink;
    expect(link).toMatchObject({ page: "collection:c3", label: "Utensílios de Cozinha" });
    expect(resolveHeaderMenuLinks([link], { slug: "nova-loja", home: { collections } })[0]?.href).toBe(
      "/colecao/colecao-3",
    );
  });
  it("retains the merchant's custom label when choosing a collection", () => {
    render(<Harness label="Para sua casa" />);
    fireEvent.change(screen.getByLabelText("Tipo de destino"), { target: { value: "collection" } });
    fireEvent.change(screen.getByLabelText("Coleção do menu"), {
      target: { value: "collection:c2" },
    });
    expect(JSON.parse(screen.getByTestId("link").textContent ?? "null")).toMatchObject({
      page: "collection:c2",
      label: "Para sua casa",
    });
  });
});
