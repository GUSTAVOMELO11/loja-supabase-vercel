import { useState } from "react";
import { expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { CollectionListAppearance } from "./CollectionListAppearance";
import { collectionListSchema } from "@/lib/collection-list";
import type { HomeSettings } from "@/lib/product-types";

it("edits the clean appearance in the normal draft and preserves its settings and classic layout when switching models", () => {
  let saved: HomeSettings = {};
  function Editor() {
    const [home, setHome] = useState<HomeSettings>({
      collection_cards_layout: "carousel",
      collection_card_box: 50,
      collections: [],
    });
    return (
      <CollectionListAppearance
        home={home}
        setHome={(patch) => setHome((old) => (saved = { ...old, ...patch }))}
      />
    );
  }
  render(<Editor />);
  fireEvent.click(screen.getByRole("button", { name: "Clean" }));
  fireEvent.change(screen.getByLabelText("Título da lista"), {
    target: { value: "Escolha sua categoria" },
  });
  fireEvent.change(screen.getAllByLabelText("Fundo dos círculos")[0]!, {
    target: { value: "#fedcba" },
  });
  fireEvent.click(screen.getByRole("switch", { name: "Exibir divisórias suaves" }));
  fireEvent.click(screen.getByRole("button", { name: "Clássico" }));
  expect(saved.collection_cards_layout).toBe("carousel");
  expect(saved.collection_card_box).toBe(50);
  fireEvent.click(screen.getByRole("button", { name: "Clean" }));
  expect(screen.getByLabelText("Título da lista")).toHaveValue("Escolha sua categoria");
  expect(collectionListSchema.parse(saved.collection_list)).toMatchObject({
    model: "clean",
    preset_version: 1,
    icon_background: "#fedcba",
    separators: false,
  });
});
