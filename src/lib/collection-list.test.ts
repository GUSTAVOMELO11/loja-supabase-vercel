import { describe, expect, it } from "vitest";
import {
  applyCollectionListModel,
  collectionListSchema,
  prepareStoreCollectionList,
  resolveCollectionList,
} from "./collection-list";
import { applyStorePalette } from "./store-palette";
import { mergeVisualSnapshot } from "./theme-editor-draft";
import type { HomeSettings } from "./product-types";

const id = "eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8";
const home: HomeSettings = {
  palette_version: "black-red-v1",
  collection_cards_layout: "carousel",
  collection_card_box: 50,
  collection_card_size: 85,
  collection_card_border: 1,
  collection_card_radius: 9,
  collections: [
    {
      id: "camera",
      title: "Câmeras de Segurança",
      enabled: true,
      product_ids: ["a"],
      link_collection_id: "furniture",
    },
    { id: "best", title: "Mais Vendidos", enabled: true, product_ids: ["b"], icon: "shopping-bag" },
    { id: "furniture", title: "Móveis e Decoração", enabled: true, product_ids: [] },
    { id: "manual", title: "Minha seleção", enabled: false, product_ids: ["c"], icon: "heart" },
  ],
};
describe("approved clean collection navigation", () => {
  it("upgrades only the approved store once while retaining catalog data, links, visibility and classic geometry", () => {
    const store = { id, home };
    const before = structuredClone(store);
    const result = prepareStoreCollectionList(store);
    expect(result.home.collection_list).toMatchObject({
      model: "clean",
      preset_version: 1,
      layout: "grid",
    });
    expect(result.home.collections?.map((c) => c.icon)).toEqual([
      "cctv",
      "flame",
      "armchair",
      "heart",
    ]);
    expect(result.home.collections?.map(({ icon: _icon, ...collection }) => collection)).toEqual(
      home.collections?.map(({ icon: _icon, ...collection }) => collection),
    );
    expect(result.home.collection_cards_layout).toBe("carousel");
    expect(result.home.collection_card_box).toBe(50);
    expect(result.home.collection_card_size).toBe(85);
    expect(store).toEqual(before);
    expect(prepareStoreCollectionList(result)).toBe(result);
    const other = { ...store, id: "other-store" };
    expect(prepareStoreCollectionList(other)).toBe(other);
    const empty = { id, home: {} };
    expect(prepareStoreCollectionList(empty)).toBe(empty);
  });

  it("prepares restored browser drafts through the existing palette pipeline and retains later manual choices", () => {
    const published = { id, home, header: {}, checkout: {} };
    const prepared = applyStorePalette(mergeVisualSnapshot(published, { home }));
    expect(prepared.home.collection_list?.model).toBe("clean");
    const edited: HomeSettings = {
      ...prepared.home,
      collection_list: collectionListSchema.parse({
        ...prepared.home.collection_list,
        title: "Nossas categorias",
        icon_background: "#f1f2f3",
        separators: false,
        size: 75,
        layout: "carousel",
      }),
    };
    const restored = prepareStoreCollectionList({
      id,
      home: JSON.parse(JSON.stringify(edited)) as HomeSettings,
    });
    expect(restored.home.collection_list).toEqual(edited.collection_list);
    const classic = prepareStoreCollectionList({
      id,
      home: applyCollectionListModel(edited, "classic"),
    });
    expect(classic.home.collection_list?.model).toBe("classic");
    expect(classic.home.collection_card_box).toBe(50);
    expect(classic.home.collection_cards_layout).toBe("carousel");
    const manual = {
      ...edited,
      collections: edited.collections!.map((collection) => ({
        ...collection,
        icon: "shopping-bag",
      })),
    };
    expect(
      applyCollectionListModel(
        applyCollectionListModel(manual, "classic"),
        "clean",
      ).collections?.every((collection) => collection.icon === "shopping-bag"),
    ).toBe(true);
  });

  it("validates independent appearance settings and leaves untouched stores on the existing presentation", () => {
    expect(resolveCollectionList(undefined).model).toBe("classic");
    expect(resolveCollectionList({ title: undefined, size: undefined }).size).toBe(100);
    expect(collectionListSchema.safeParse({ icon_background: "red" }).success).toBe(false);
    expect(collectionListSchema.safeParse({ size: 25 }).success).toBe(false);
    expect(collectionListSchema.safeParse({ title: "x".repeat(81) }).success).toBe(false);
  });
});
